import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, test, vi } from 'vitest';
import { TooltipProvider } from '../../../components/ui/tooltip';
import { createQueryClient } from '../../../lib/react-query';
import { patchMockServerProfile } from '../../../testing/mocks/db';
import { server } from '../../../testing/mocks/server';
import type { PartialUpdate } from '../../../types/profile';
import { DRAFT_STORAGE_KEY } from '../model/sync-state';
import { ProfileEditor } from '../index';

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
  test('debounces text edits for 500ms and saves a Partial Update', async () => {
    const patches: PartialUpdate[] = [];
    server.use(
      http.patch('/api/profile', async ({ request }) => {
        const body = (await request.json()) as PartialUpdate;
        patches.push(body);
        return HttpResponse.json(patchMockServerProfile(body));
      }),
    );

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
    const patches: PartialUpdate[] = [];
    server.use(
      http.patch('/api/profile', async ({ request }) => {
        const body = (await request.json()) as PartialUpdate;
        patches.push(body);
        return HttpResponse.json(patchMockServerProfile(body));
      }),
    );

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
    const patches: PartialUpdate[] = [];
    server.use(
      http.patch('/api/profile', async ({ request }) => {
        const body = (await request.json()) as PartialUpdate;
        patches.push(body);
        return HttpResponse.json(patchMockServerProfile(body));
      }),
    );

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

  test('settles the status when only invalid edits are queued during an in-flight save', async () => {
    let releaseFirstRequest: (() => void) | null = null;
    server.use(
      http.patch('/api/profile', async ({ request }) => {
        const body = (await request.json()) as PartialUpdate;
        await new Promise<void>((resolve) => {
          releaseFirstRequest = resolve;
        });
        return HttpResponse.json(patchMockServerProfile(body));
      }),
    );

    renderProfileEditor();
    const fullNameInput = await screen.findByLabelText(/full name/i);
    const emailInput = screen.getByLabelText(/email/i);

    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    fireEvent.change(fullNameInput, { target: { value: 'Ada Lovelace' } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    vi.useRealTimers();

    await waitFor(() => {
      expect(releaseFirstRequest).not.toBeNull();
    });
    expect(screen.getByRole('status')).toHaveTextContent(/saving/i);

    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    fireEvent.change(emailInput, { target: { value: 'ada' } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    vi.useRealTimers();

    act(() => {
      releaseFirstRequest?.();
    });

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(/saved/i);
    });
    expect(emailInput).toHaveValue('ada');
  });

  test('retries failed saves 3 times with backoff and recovers via Retry now without losing edits', async () => {
    let attempts = 0;
    server.use(
      http.patch('/api/profile', async ({ request }) => {
        attempts += 1;
        const body = (await request.json()) as PartialUpdate;
        if (attempts <= 4) {
          return HttpResponse.json({ message: 'Server error' }, { status: 500 });
        }
        return HttpResponse.json(patchMockServerProfile(body));
      }),
    );

    renderProfileEditor();
    const fullNameInput = await screen.findByLabelText(/full name/i);

    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });

    fireEvent.change(fullNameInput, { target: { value: 'Ada Lovelace' } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(4000);
    });

    vi.useRealTimers();

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(/error saving/i);
    });
    expect(attempts).toBe(4);
    expect(fullNameInput).toHaveValue('Ada Lovelace');

    const retryButton = screen.getByRole('button', { name: /retry now/i });
    fireEvent.focus(retryButton);
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Retry saving pending changes');
    fireEvent.click(retryButton);

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(/saved/i);
    });
    expect(attempts).toBe(5);
    expect(screen.queryByRole('button', { name: /retry now/i })).not.toBeInTheDocument();
  });

  test('adds, reorders with keyboard buttons, removes skills, and syncs the full ordered skills array with stable IDs', async () => {
    const patches: PartialUpdate[] = [];
    server.use(
      http.patch('/api/profile', async ({ request }) => {
        const body = (await request.json()) as PartialUpdate;
        patches.push(body);
        return HttpResponse.json(patchMockServerProfile(body));
      }),
    );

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
  });

  test('shows validation errors for every invalid restored Draft field after reload without marking valid Draft fields touched', async () => {
    window.localStorage.setItem(
      DRAFT_STORAGE_KEY,
      JSON.stringify({
        fullName: 'Grace Hopper',
        email: 'bad-email',
        phone: '123',
        country: '',
        dateOfBirth: '2020-01-01',
        bio: 'a'.repeat(501),
      }),
    );

    renderProfileEditor();

    const fullNameInput = await screen.findByLabelText(/full name/i);
    const emailInput = screen.getByLabelText(/email/i);
    const phoneInput = screen.getByLabelText(/phone/i);
    const countryInput = screen.getByLabelText(/country/i);
    const dobInput = screen.getByLabelText(/date of birth/i);
    const bioInput = screen.getByLabelText(/bio/i);

    expect(fullNameInput).toHaveValue('Grace Hopper');
    expect(emailInput).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText(/enter a valid email address/i)).toBeInTheDocument();
    expect(phoneInput).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText(/enter a valid phone number/i)).toBeInTheDocument();
    expect(countryInput).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText(/country is required/i)).toBeInTheDocument();
    expect(dobInput).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText(/you must be at least 18 years old/i)).toBeInTheDocument();
    expect(bioInput).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText(/bio must be 500 characters or fewer/i)).toBeInTheDocument();

    fireEvent.change(fullNameInput, { target: { value: '' } });
    expect(screen.queryByText(/full name is required/i)).not.toBeInTheDocument();
  });

  test('shows a validation error immediately when changing date of birth to an underage date without blurring', async () => {
    const patches: PartialUpdate[] = [];
    server.use(
      http.patch('/api/profile', async ({ request }) => {
        const body = (await request.json()) as PartialUpdate;
        patches.push(body);
        return HttpResponse.json(patchMockServerProfile(body));
      }),
    );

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

  test('starts with a collapsed Network Simulator bar that clears server and draft storage', async () => {
    patchMockServerProfile({ fullName: 'Ada Lovelace' });
    renderProfileEditor();
    await screen.findByLabelText(/full name/i);

    const toggleButton = screen.getByRole('button', { name: /network simulator/i });
    expect(toggleButton).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('button', { name: /reset server and draft/i })).not.toBeInTheDocument();

    fireEvent.click(toggleButton);
    expect(toggleButton).toHaveAttribute('aria-expanded', 'true');

    const fullNameInput = screen.getByLabelText(/full name/i);
    fireEvent.change(fullNameInput, { target: { value: 'Alan Turing' } });
    expect(window.localStorage.getItem(DRAFT_STORAGE_KEY)).toContain('Alan Turing');

    fireEvent.click(screen.getByRole('button', { name: /reset server and draft/i }));

    expect(window.localStorage.getItem(DRAFT_STORAGE_KEY)).toBeNull();
    expect(window.localStorage.getItem('scytalys:mock-server:profile')).toBeNull();
  });

  test('selects a country with keyboard navigation and auto-saves it', async () => {
    const patches: PartialUpdate[] = [];
    server.use(
      http.patch('/api/profile', async ({ request }) => {
        const body = (await request.json()) as PartialUpdate;
        patches.push(body);
        return HttpResponse.json(patchMockServerProfile(body));
      }),
    );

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
    const patches: PartialUpdate[] = [];
    server.use(
      http.patch('/api/profile', async ({ request }) => {
        const body = (await request.json()) as PartialUpdate;
        patches.push(body);
        return HttpResponse.json(patchMockServerProfile(body));
      }),
    );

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

  test('clears the error status when the user reverts a failed edit to the saved value', async () => {
    patchMockServerProfile({ fullName: 'Ada' });
    server.use(
      http.patch('/api/profile', () =>
        HttpResponse.json({ message: 'Server error' }, { status: 500 }),
      ),
    );

    renderProfileEditor();
    const fullNameInput = await screen.findByLabelText(/full name/i);
    expect(fullNameInput).toHaveValue('Ada');

    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    fireEvent.change(fullNameInput, { target: { value: 'Ada Lovelace' } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(4000);
    });
    vi.useRealTimers();

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(/error saving/i);
    });
    expect(screen.getByRole('button', { name: /retry now/i })).toBeInTheDocument();

    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    fireEvent.change(fullNameInput, { target: { value: 'Ada' } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    vi.useRealTimers();

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(/all changes saved/i);
    });
    expect(screen.queryByRole('button', { name: /retry now/i })).not.toBeInTheDocument();
  });

  test('preserves a revert made while a save is in flight and syncs the reverted value', async () => {
    patchMockServerProfile({ bio: 'Hello' });
    const patches: PartialUpdate[] = [];
    let releaseFirstPatch: (() => void) | null = null;

    server.use(
      http.patch('/api/profile', async ({ request }) => {
        const body = (await request.json()) as PartialUpdate;
        patches.push(body);
        if (patches.length === 1) {
          await new Promise<void>((resolve) => {
            releaseFirstPatch = resolve;
          });
        }
        return HttpResponse.json(patchMockServerProfile(body));
      }),
    );

    renderProfileEditor();
    const bioInput = await screen.findByLabelText(/bio/i);
    expect(bioInput).toHaveValue('Hello');

    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    fireEvent.change(bioInput, { target: { value: 'Hello world' } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    vi.useRealTimers();

    await waitFor(() => {
      expect(patches).toEqual([{ bio: 'Hello world' }]);
    });

    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    fireEvent.change(bioInput, { target: { value: 'Hello' } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    vi.useRealTimers();

    act(() => {
      releaseFirstPatch?.();
    });

    await waitFor(() => {
      expect(patches).toEqual([{ bio: 'Hello world' }, { bio: 'Hello' }]);
    });
    expect(bioInput).toHaveValue('Hello');
    expect(screen.getByRole('status')).toHaveTextContent(/saved/i);
  });

  test('clears a restored Draft from localStorage when its values already match the server', async () => {
    patchMockServerProfile({ fullName: 'Ada Lovelace' });
    window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify({ fullName: 'Ada Lovelace' }));

    const patches: PartialUpdate[] = [];
    server.use(
      http.patch('/api/profile', async ({ request }) => {
        const body = (await request.json()) as PartialUpdate;
        patches.push(body);
        return HttpResponse.json(patchMockServerProfile(body));
      }),
    );

    renderProfileEditor();

    const fullNameInput = await screen.findByLabelText(/full name/i);
    expect(fullNameInput).toHaveValue('Ada Lovelace');
    expect(patches).toHaveLength(0);
    expect(window.localStorage.getItem(DRAFT_STORAGE_KEY)).toBeNull();
  });

  test('reorders skills via drag-and-drop, sets transfer data, and prevents default drop navigation', async () => {
    patchMockServerProfile({
      skills: [
        { id: 's1', label: 'React' },
        { id: 's2', label: 'TypeScript' },
      ],
    });
    const patches: PartialUpdate[] = [];
    server.use(
      http.patch('/api/profile', async ({ request }) => {
        const body = (await request.json()) as PartialUpdate;
        patches.push(body);
        return HttpResponse.json(patchMockServerProfile(body));
      }),
    );

    renderProfileEditor();
    const reactItem = (await screen.findByText('React')).closest('li');
    const tsItem = screen.getByText('TypeScript').closest('li');
    expect(reactItem).not.toBeNull();
    expect(tsItem).not.toBeNull();

    const dataTransfer = { setData: vi.fn() };
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });

    fireEvent.dragStart(reactItem as HTMLLIElement, { dataTransfer });
    expect(dataTransfer.setData).toHaveBeenCalledWith('text/plain', '0');

    fireEvent.dragOver(tsItem as HTMLLIElement);
    const dropNotCancelled = fireEvent.drop(tsItem as HTMLLIElement);
    expect(dropNotCancelled).toBe(false);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(150);
    });
    vi.useRealTimers();

    await waitFor(() => {
      expect(patches).toEqual([
        {
          skills: [
            { id: 's2', label: 'TypeScript' },
            { id: 's1', label: 'React' },
          ],
        },
      ]);
    });
  });

  test('shows accessible tooltips on skill icon-buttons without native title attributes', async () => {
    patchMockServerProfile({
      skills: [
        { id: 's1', label: 'React' },
        { id: 's2', label: 'TypeScript' },
      ],
    });

    renderProfileEditor();
    const moveUpButton = await screen.findByRole('button', { name: /move typescript up/i });
    const moveDownButton = screen.getByRole('button', { name: /move react down/i });
    const removeButton = screen.getByRole('button', { name: /remove react/i });

    expect(moveUpButton).not.toHaveAttribute('title');
    expect(moveDownButton).not.toHaveAttribute('title');
    expect(removeButton).not.toHaveAttribute('title');

    fireEvent.focus(moveUpButton);
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Move up');

    fireEvent.blur(moveUpButton);
    fireEvent.focus(removeButton);
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Remove');
  });

  test('shows tooltips on action buttons including Network Simulator controls', async () => {
    renderProfileEditor();
    const addSkillButton = await screen.findByRole('button', { name: /^add skill$/i });

    fireEvent.focus(addSkillButton);
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Add this skill to your list');
    fireEvent.blur(addSkillButton);

    const simulatorToggle = screen.getByRole('button', { name: /network simulator/i });
    fireEvent.focus(simulatorToggle);
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Show network simulator controls');

    fireEvent.click(simulatorToggle);
    const resetButton = screen.getByRole('button', { name: /reset server and draft/i });
    fireEvent.focus(resetButton);
    expect(await screen.findByRole('tooltip')).toHaveTextContent(
      'Clear mock server data and local draft, then reload',
    );
  });

  test('shows Unsaved while a field edit is pending, switches to Not saved on failure, and clears after retry succeeds', async () => {
    let attempts = 0;
    server.use(
      http.patch('/api/profile', async ({ request }) => {
        attempts += 1;
        const body = (await request.json()) as PartialUpdate;
        if (attempts <= 4) {
          return HttpResponse.json({ message: 'Server error' }, { status: 500 });
        }
        return HttpResponse.json(patchMockServerProfile(body));
      }),
    );

    renderProfileEditor();
    const fullNameInput = await screen.findByLabelText(/full name/i);
    expect(screen.queryByText(/^unsaved$/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/^not saved$/i)).not.toBeInTheDocument();

    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });

    fireEvent.change(fullNameInput, { target: { value: 'Ada Lovelace' } });
    expect(screen.getByText(/^unsaved$/i)).toBeInTheDocument();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(4000);
    });

    vi.useRealTimers();

    await waitFor(() => {
      expect(screen.getByText(/^not saved$/i)).toBeInTheDocument();
    });
    expect(screen.queryByText(/^unsaved$/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /retry now/i }));

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(/saved/i);
    });
    expect(screen.queryByRole('button', { name: /retry now/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/^not saved$/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/^unsaved$/i)).not.toBeInTheDocument();
  });

  test('shows Unsaved and Not saved indicators on Skill List when reordering fails, then clears on retry', async () => {
    patchMockServerProfile({
      skills: [
        { id: 's1', label: 'React' },
        { id: 's2', label: 'TypeScript' },
      ],
    });

    let attempts = 0;
    server.use(
      http.patch('/api/profile', async ({ request }) => {
        attempts += 1;
        const body = (await request.json()) as PartialUpdate;
        if (attempts <= 4) {
          return HttpResponse.json({ message: 'Server error' }, { status: 500 });
        }
        return HttpResponse.json(patchMockServerProfile(body));
      }),
    );

    renderProfileEditor();
    const moveUpButton = await screen.findByRole('button', { name: /move typescript up/i });
    const skillsList = screen.getByRole('list');

    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    fireEvent.click(moveUpButton);

    expect(screen.getByText(/^unsaved$/i)).toBeInTheDocument();
    expect(skillsList.className).toContain('border-amber-300');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(150);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(4000);
    });
    vi.useRealTimers();

    await waitFor(() => {
      expect(screen.getByText(/^not saved$/i)).toBeInTheDocument();
    });
    expect(skillsList.className).toContain('border-red-300');

    fireEvent.click(screen.getByRole('button', { name: /retry now/i }));

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(/saved/i);
    });
    expect(screen.queryByText(/^not saved$/i)).not.toBeInTheDocument();
    expect(skillsList.className).toContain('border-border');
  });

  test('does not show a save badge on invalid fields and clears the badge when an edit is reverted', async () => {
    patchMockServerProfile({ fullName: 'Ada' });
    renderProfileEditor();

    const fullNameInput = await screen.findByLabelText(/full name/i);
    const emailInput = screen.getByLabelText(/email/i);

    fireEvent.change(emailInput, { target: { value: 'not-an-email' } });
    expect(screen.queryByText(/^unsaved$/i)).not.toBeInTheDocument();

    fireEvent.blur(emailInput);
    expect(screen.getByText(/enter a valid email address/i)).toBeInTheDocument();
    expect(screen.queryByText(/^unsaved$/i)).not.toBeInTheDocument();

    fireEvent.change(fullNameInput, { target: { value: 'Ada Lovelace' } });
    expect(screen.getByText(/^unsaved$/i)).toBeInTheDocument();

    fireEvent.change(fullNameInput, { target: { value: 'Ada' } });
    expect(screen.queryByText(/^unsaved$/i)).not.toBeInTheDocument();
  });
});
