import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import type { ReactNode } from 'react';
import { describe, expect, test, vi } from 'vitest';
import { createQueryClient } from '../../../lib/react-query';
import { server } from '../../../testing/mocks/server';
import { EMPTY_PROFILE, type Profile } from '../../../types/profile';
import { profileKeys } from '../api/profile-api';
import { DRAFT_STORAGE_KEY } from '../model/profile-sync';
import { useProfileAutoSave } from './use-profile-auto-save';

function createWrapper(queryClient: ReturnType<typeof createQueryClient>) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

describe('useProfileAutoSave mount lifecycle guard', () => {
  test('skips the disposed StrictMode mount pass during Draft restore and completes on the active mount', async () => {
    window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify({ fullName: 'Grace Hopper' }));

    const queryClient = createQueryClient();
    queryClient.setQueryData<Profile>(profileKeys.detail(), { ...EMPTY_PROFILE });

    let patchRequests = 0;
    const resolvers: Array<(profile: Profile) => void> = [];
    server.use(
      http.patch('/api/profile', async () => {
        patchRequests += 1;
        const responseProfile = await new Promise<Profile>((resolve) => {
          resolvers.push(resolve);
        });
        return HttpResponse.json(responseProfile);
      }),
    );

    const { result } = renderHook(() => useProfileAutoSave(), {
      wrapper: createWrapper(queryClient),
      reactStrictMode: true,
    });

    await waitFor(() => {
      expect(resolvers).toHaveLength(1);
    });
    expect(patchRequests).toBe(1);
    expect(result.current.isRestoringDraft).toBe(true);

    const savedProfile: Profile = { ...EMPTY_PROFILE, fullName: 'Grace Hopper' };
    act(() => {
      resolvers[0]?.(savedProfile);
    });

    await waitFor(() => {
      expect(result.current.isRestoringDraft).toBe(false);
    });
    expect(result.current.saveState).toEqual({ status: 'saved' });
    expect(queryClient.getQueryData<Profile>(profileKeys.detail())).toEqual(savedProfile);
  });

  test('ignores a late onSuccess response after unmount so stale data cannot overwrite the query cache', async () => {
    const queryClient = createQueryClient();
    queryClient.setQueryData<Profile>(profileKeys.detail(), { ...EMPTY_PROFILE });

    let resolvePatch: ((profile: Profile) => void) | null = null;
    server.use(
      http.patch('/api/profile', async () => {
        const responseProfile = await new Promise<Profile>((resolve) => {
          resolvePatch = resolve;
        });
        return HttpResponse.json(responseProfile);
      }),
    );

    const { result, unmount } = renderHook(() => useProfileAutoSave(), {
      wrapper: createWrapper(queryClient),
    });

    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    act(() => {
      result.current.updateField('fullName', 'Grace Hopper');
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    vi.useRealTimers();

    await waitFor(() => {
      expect(resolvePatch).not.toBeNull();
    });

    unmount();

    const newerProfile: Profile = { ...EMPTY_PROFILE, fullName: 'Grace M. Hopper' };
    queryClient.setQueryData<Profile>(profileKeys.detail(), newerProfile);

    const staleProfile: Profile = { ...EMPTY_PROFILE, fullName: 'Grace Hopper' };
    act(() => {
      resolvePatch?.(staleProfile);
    });
    await act(async () => {
      await Promise.resolve();
    });

    expect(queryClient.getQueryData<Profile>(profileKeys.detail())).toEqual(newerProfile);
  });

  test('stops retrying an in-flight save that fails after unmount', async () => {
    const queryClient = createQueryClient();
    queryClient.setQueryData<Profile>(profileKeys.detail(), { ...EMPTY_PROFILE });

    let patchRequests = 0;
    let failFirstRequest: (() => void) | null = null;
    server.use(
      http.patch('/api/profile', async () => {
        patchRequests += 1;
        if (patchRequests === 1) {
          await new Promise<void>((resolve) => {
            failFirstRequest = resolve;
          });
        }
        return HttpResponse.json({ message: 'Server error' }, { status: 500 });
      }),
    );

    const { result, unmount } = renderHook(() => useProfileAutoSave(), {
      wrapper: createWrapper(queryClient),
    });

    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    act(() => {
      result.current.updateField('fullName', 'Grace Hopper');
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });

    expect(patchRequests).toBe(1);
    expect(failFirstRequest).not.toBeNull();

    unmount();

    await act(async () => {
      failFirstRequest?.();
      await vi.advanceTimersByTimeAsync(10000);
    });

    expect(patchRequests).toBe(1);
  });
});
