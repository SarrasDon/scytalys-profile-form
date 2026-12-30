import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { TooltipProvider } from '../../../components/ui/tooltip';
import { createQueryClient } from '../../../lib/react-query';
import { patchMockServerProfile, setNetworkSimulatorConfig } from '../../../mocks/db';
import { server } from '../../../testing/mocks/server';
import type { PartialUpdate } from '../../../types/profile';
import { DRAFT_STORAGE_KEY } from '../model/profile-sync';
import { ProfileEditor } from '../index';

const activeListeners: Array<() => void> = [];

afterEach(() => {
  while (activeListeners.length > 0) {
    activeListeners.pop()?.();
  }
});

function observeProfilePatches() {
  const patches: PartialUpdate[] = [];
  let count = 0;

  const listener = ({ request }: { request: Request }) => {
    if (request.method === 'PATCH' && new URL(request.url).pathname === '/api/profile') {
      count += 1;
      void request
        .clone()
        .json()
        .then((body) => {
          patches.push(body as PartialUpdate);
        });
    }
  };

  server.events.on('request:start', listener);
  activeListeners.push(() => {
    server.events.removeListener('request:start', listener);
  });

  return {
    patches,
    getCount: () => count,
  };
}

function renderProfileEditor() {
  const queryClient = createQueryClient();
  return render(
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <ProfileEditor />
      </TooltipProvider>
    </QueryClientProvider>,
  );
}

describe('ProfileEditor debounced auto-save and validation', () => {
  test('shows loading and error screens when the initial profile fetch fails', async () => {
    server.use(
      http.get('/api/profile', () =>
        HttpResponse.json({ message: 'Server unavailable' }, { status: 500 }),
      ),
    );

    renderProfileEditor();
    expect(screen.getByRole('status')).toHaveTextContent(/loading profile/i);
    expect(await screen.findByRole('alert')).toHaveTextContent(/could not load your profile/i);
  });

  test('debounces text edits for 500ms and saves a Partial Update', async () => {
    const { patches } = observeProfilePatches();

    renderProfileEditor();
    const fullNameInput = await screen.findByLabelText(/full name/i);

    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });

    fireEvent.change(fullNameInput, { target: { value: 'Ada' } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    expect(patches).toHaveLength(0);

    fireEvent.change(fullNameInput, { target: { value: 'Ada Lovelace' } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(499);
    });
    expect(patches).toHaveLength(0);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });

    vi.useRealTimers();
    await waitFor(() => {
      expect(patches).toEqual([{ fullName: 'Ada Lovelace' }]);
    });
    expect(screen.getByRole('status')).toHaveTextContent(/saved/i);
  });

  test('batches discrete control changes within 150ms into one Partial Update', async () => {
    const { patches } = observeProfilePatches();

    renderProfileEditor();
    const countrySelect = await screen.findByLabelText(/country/i);
    const newsletterCheckbox = screen.getByLabelText(/newsletter opt-in/i);

    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });

    fireEvent.click(screen.getByRole('button', { name: /toggle options/i }));
    fireEvent.mouseDown(screen.getByRole('option', { name: 'Greece' }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(80);
    });
    fireEvent.click(newsletterCheckbox);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(149);
    });
    expect(patches).toHaveLength(0);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });

    vi.useRealTimers();
    await waitFor(() => {
      expect(patches).toEqual([{ country: 'GR', newsletterOptIn: true }]);
    });
    expect(countrySelect).toHaveValue('Greece');
  });

  test('shows blur-then-live inline errors and never sends invalid fields while saving valid ones', async () => {
    const { patches } = observeProfilePatches();

    renderProfileEditor();
    const emailInput = await screen.findByLabelText(/email/i);
    const fullNameInput = screen.getByLabelText(/full name/i);

    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });

    fireEvent.change(emailInput, { target: { value: 'not-an-email' } });
    expect(screen.queryByText(/enter a valid email address/i)).not.toBeInTheDocument();

    fireEvent.blur(emailInput);
    expect(screen.getByText(/enter a valid email address/i)).toBeInTheDocument();
    expect(emailInput).toHaveAttribute('aria-invalid', 'true');

    fireEvent.change(fullNameInput, { target: { value: 'Ada' } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });

    vi.useRealTimers();
    await waitFor(() => {
      expect(patches).toEqual([{ fullName: 'Ada' }]);
    });

    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    fireEvent.change(emailInput, { target: { value: 'ada@example.com' } });
    expect(screen.queryByText(/enter a valid email address/i)).not.toBeInTheDocument();
    expect(emailInput).toHaveAttribute('aria-invalid', 'false');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });

    vi.useRealTimers();
    await waitFor(() => {
      expect(patches).toEqual([{ fullName: 'Ada' }, { email: 'ada@example.com' }]);
    });
  });

  test('keeps typing unblocked during an in-flight save and sends newer edits in the next single-flight request', async () => {
    const patches: PartialUpdate[] = [];
    let releaseFirstRequest: (() => void) | null = null;

    server.use(
      http.patch('/api/profile', async ({ request }) => {
        const body = (await request.json()) as PartialUpdate;
        patches.push(body);
        if (patches.length === 1) {
          await new Promise<void>((resolve) => {
            releaseFirstRequest = resolve;
          });
        }
        return HttpResponse.json(patchMockServerProfile(body));
      }),
    );

    renderProfileEditor();
    const fullNameInput = await screen.findByLabelText(/full name/i);

    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });

    fireEvent.change(fullNameInput, { target: { value: 'Ada' } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });

    vi.useRealTimers();
    await waitFor(() => {
      expect(patches).toHaveLength(1);
    });
    expect(screen.getByRole('status')).toHaveTextContent(/saving/i);

    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    fireEvent.change(fullNameInput, { target: { value: 'Ada Lovelace' } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });

    expect(fullNameInput).toHaveValue('Ada Lovelace');
    expect(patches).toHaveLength(1);

    vi.useRealTimers();
    act(() => {
      releaseFirstRequest?.();
    });

    await waitFor(() => {
      expect(patches).toEqual([{ fullName: 'Ada' }, { fullName: 'Ada Lovelace' }]);
    });
    expect(fullNameInput).toHaveValue('Ada Lovelace');
    expect(screen.getByRole('status')).toHaveTextContent(/saved/i);
  });

  test('retries failed saves 3 times with backoff, updates badges and Skill List borders, and recovers via Retry now', async () => {
    patchMockServerProfile({
      skills: [
        { id: 's1', label: 'React' },
        { id: 's2', label: 'TypeScript' },
      ],
    });
    setNetworkSimulatorConfig({ forceFailure: true });
    const { getCount } = observeProfilePatches();

    renderProfileEditor();
    const fullNameInput = await screen.findByLabelText(/full name/i);
    const moveUpButton = screen.getByRole('button', { name: /move typescript up/i });
    const skillsList = screen.getByRole('list');

    expect(screen.queryByText(/^unsaved$/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/^not saved$/i)).not.toBeInTheDocument();

    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });

    fireEvent.change(fullNameInput, { target: { value: 'Ada Lovelace' } });
    fireEvent.click(moveUpButton);

    expect(screen.getAllByText(/^unsaved$/i)).toHaveLength(2);
    expect(skillsList.className).toContain('border-amber-300');

    // Discrete skill reorder resets debounce to 150ms and sends both fields together.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(150);
    });
    expect(screen.getByRole('status')).toHaveTextContent('Retrying save (1/3)...');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(screen.getByRole('status')).toHaveTextContent('Retrying save (2/3)...');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });
    expect(screen.getByRole('status')).toHaveTextContent('Retrying save (3/3)...');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(4000);
    });

    vi.useRealTimers();

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(/error saving/i);
    });
    expect(getCount()).toBe(4);
    expect(fullNameInput).toHaveValue('Ada Lovelace');
    expect(screen.getAllByText(/^not saved$/i)).toHaveLength(2);
    expect(screen.queryByText(/^unsaved$/i)).not.toBeInTheDocument();
    expect(skillsList.className).toContain('border-red-300');

    const retryButton = screen.getByRole('button', { name: /retry now/i });
    fireEvent.focus(retryButton);
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Retry saving pending changes');

    setNetworkSimulatorConfig({ forceFailure: false });
    fireEvent.click(retryButton);

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(/saved/i);
    });
    expect(getCount()).toBe(5);
    expect(screen.queryByRole('button', { name: /retry now/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/^not saved$/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/^unsaved$/i)).not.toBeInTheDocument();
    expect(skillsList.className).toContain('border-border');
  });

  test('recovers automatically during backoff when a retry succeeds without clicking Retry now', async () => {
    setNetworkSimulatorConfig({ forceFailure: true });
    const { getCount } = observeProfilePatches();

    renderProfileEditor();
    const fullNameInput = await screen.findByLabelText(/full name/i);

    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });

    fireEvent.change(fullNameInput, { target: { value: 'Ada Lovelace' } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    expect(screen.getByRole('status')).toHaveTextContent('Retrying save (1/3)...');

    setNetworkSimulatorConfig({ forceFailure: false });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });

    vi.useRealTimers();

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(/saved/i);
    });
    expect(getCount()).toBe(2);
    expect(screen.queryByRole('button', { name: /retry now/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/^unsaved$/i)).not.toBeInTheDocument();
  });

  test('adds, reorders with keyboard buttons, removes skills, and syncs the full ordered skills array with stable IDs', async () => {
    const { patches } = observeProfilePatches();

    renderProfileEditor();
    const skillInput = await screen.findByLabelText(/add a skill/i);
    const addButton = screen.getByRole('button', { name: /^add skill$/i });

    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });

    fireEvent.change(skillInput, { target: { value: 'React' } });
    fireEvent.click(addButton);
    fireEvent.change(skillInput, { target: { value: 'TypeScript' } });
    fireEvent.click(addButton);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(150);
    });

    vi.useRealTimers();
    await waitFor(() => {
      expect(patches).toHaveLength(1);
    });

    const firstSkills = patches[0]?.skills ?? [];
    expect(firstSkills.map((skill) => skill.label)).toEqual(['React', 'TypeScript']);
    const reactId = firstSkills[0]?.id;
    const tsId = firstSkills[1]?.id;
    expect(reactId).toBeTruthy();
    expect(tsId).toBeTruthy();

    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    fireEvent.click(screen.getByRole('button', { name: /move typescript up/i }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(150);
    });

    vi.useRealTimers();
    await waitFor(() => {
      expect(patches).toHaveLength(2);
    });
    expect(patches[1]?.skills).toEqual([
      { id: tsId, label: 'TypeScript' },
      { id: reactId, label: 'React' },
    ]);

    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    fireEvent.click(screen.getByRole('button', { name: /remove react/i }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(150);
    });

    vi.useRealTimers();
    await waitFor(() => {
      expect(patches).toHaveLength(3);
    });
    expect(patches[2]?.skills).toEqual([{ id: tsId, label: 'TypeScript' }]);
  });

  test('shows restoring screen on reload with a saved Draft and syncs valid draft fields to the server', async () => {
    window.localStorage.setItem(
      DRAFT_STORAGE_KEY,
      JSON.stringify({ fullName: 'Grace Hopper', email: 'bad-email' }),
    );

    const patches: PartialUpdate[] = [];
    let releaseRestore: (() => void) | null = null;
    server.use(
      http.patch('/api/profile', async ({ request }) => {
        const body = (await request.json()) as PartialUpdate;
        patches.push(body);
        await new Promise<void>((resolve) => {
          releaseRestore = resolve;
        });
        return HttpResponse.json(patchMockServerProfile(body));
      }),
    );

    renderProfileEditor();

    expect(await screen.findByText(/restoring your unsaved changes/i)).toBeInTheDocument();

    await waitFor(() => {
      expect(patches).toEqual([{ fullName: 'Grace Hopper' }]);
    });

    act(() => {
      releaseRestore?.();
    });

    const fullNameInput = await screen.findByLabelText(/full name/i);
    expect(fullNameInput).toHaveValue('Grace Hopper');
    expect(screen.getByLabelText(/email/i)).toHaveValue('bad-email');
    expect(screen.getByText(/enter a valid email address/i)).toBeInTheDocument();
  });

  test('shows a validation error immediately when changing date of birth to an underage date without blurring', async () => {
    const { patches } = observeProfilePatches();

    renderProfileEditor();
    const dobInput = await screen.findByLabelText(/date of birth/i);

    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });

    fireEvent.change(dobInput, { target: { value: '2020-01-01' } });
    expect(dobInput).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText(/you must be at least 18 years old/i)).toBeInTheDocument();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(150);
    });
    expect(patches).toHaveLength(0);

    fireEvent.change(dobInput, { target: { value: '1990-01-01' } });
    expect(dobInput).toHaveAttribute('aria-invalid', 'false');
    expect(screen.queryByText(/you must be at least 18 years old/i)).not.toBeInTheDocument();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(150);
    });

    vi.useRealTimers();
    await waitFor(() => {
      expect(patches).toEqual([{ dateOfBirth: '1990-01-01' }]);
    });
  });

  test('selects a country with keyboard navigation and auto-saves it', async () => {
    const { patches } = observeProfilePatches();

    renderProfileEditor();
    const countrySelect = await screen.findByLabelText(/country/i);

    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });

    fireEvent.keyDown(countrySelect, { key: 'ArrowDown' });
    fireEvent.keyDown(countrySelect, { key: 'ArrowDown' });
    fireEvent.keyDown(countrySelect, { key: 'Enter' });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(150);
    });

    vi.useRealTimers();
    await waitFor(() => {
      expect(patches).toEqual([{ country: 'CA' }]);
    });
    expect(countrySelect).toHaveValue('Canada');
  });

  test('filters countries while typing without auto-saving until an option is selected', async () => {
    const { patches } = observeProfilePatches();

    renderProfileEditor();
    const countryInput = await screen.findByLabelText(/country/i);

    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });

    fireEvent.change(countryInput, { target: { value: 'gre' } });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(600);
    });
    expect(patches).toHaveLength(0);
    expect(screen.getByRole('option', { name: 'Greece' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Canada' })).not.toBeInTheDocument();

    fireEvent.mouseDown(screen.getByRole('option', { name: 'Greece' }));

    await act(async () => {
      await vi.advanceTimersByTimeAsync(150);
    });

    vi.useRealTimers();
    await waitFor(() => {
      expect(patches).toEqual([{ country: 'GR' }]);
    });
    expect(countryInput).toHaveValue('Greece');
  });
});
