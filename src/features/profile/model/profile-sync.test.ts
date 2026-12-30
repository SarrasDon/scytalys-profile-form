import { describe, expect, test, vi } from 'vitest';
import { EMPTY_PROFILE, type PartialUpdate, type Profile } from '../../../types/profile';
import {
  DRAFT_STORAGE_KEY,
  createLocalStorageDraftStorage,
  createProfileSync,
  type DraftStorage,
} from './profile-sync';

function createMemoryDraftStorage(initial: PartialUpdate = {}): DraftStorage & {
  readCurrent(): PartialUpdate | null;
} {
  let stored: PartialUpdate | null = Object.keys(initial).length > 0 ? { ...initial } : null;
  return {
    load() {
      return stored ? { ...stored } : {};
    },
    save(draft) {
      stored = { ...draft };
    },
    clear() {
      stored = null;
    },
    readCurrent() {
      return stored ? { ...stored } : null;
    },
  };
}

function createDeferred() {
  let resolve!: () => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const FIXED_DATE = new Date(2026, 0, 15);

describe('createLocalStorageDraftStorage', () => {
  test('saves, loads, and clears valid Draft fields under DRAFT_STORAGE_KEY', () => {
    const storage = createLocalStorageDraftStorage();

    expect(storage.load()).toEqual({});

    const draft = {
      fullName: 'Ada Lovelace',
      newsletterOptIn: true,
      skills: [{ id: 's1', label: 'TypeScript' }],
    };
    storage.save(draft);

    expect(window.localStorage.getItem(DRAFT_STORAGE_KEY)).toBe(JSON.stringify(draft));
    expect(storage.load()).toEqual(draft);

    storage.clear();
    expect(window.localStorage.getItem(DRAFT_STORAGE_KEY)).toBeNull();
    expect(storage.load()).toEqual({});
  });

  test('ignores malformed JSON, non-object values, unknown keys, wrong field types, and invalid skills', () => {
    const storage = createLocalStorageDraftStorage();

    window.localStorage.setItem(DRAFT_STORAGE_KEY, '{not valid json');
    expect(storage.load()).toEqual({});

    for (const raw of ['null', '[]', '"hello"', '42', 'true']) {
      window.localStorage.setItem(DRAFT_STORAGE_KEY, raw);
      expect(storage.load()).toEqual({});
    }

    window.localStorage.setItem(
      DRAFT_STORAGE_KEY,
      JSON.stringify({
        fullName: 'Grace Hopper',
        email: 123,
        phone: null,
        country: ['GR'],
        bio: false,
        dateOfBirth: { year: 1990 },
        newsletterOptIn: 'yes',
        skills: [
          { id: 's1', label: 'COBOL' },
          { id: 2, label: 'Invalid' },
        ],
        unknownKey: 'drop-me',
      }),
    );

    expect(storage.load()).toEqual({
      fullName: 'Grace Hopper',
    });

    window.localStorage.setItem(
      DRAFT_STORAGE_KEY,
      JSON.stringify({
        email: 'grace@example.com',
        skills: [{ id: 's1', label: 'COBOL' }],
      }),
    );

    expect(storage.load()).toEqual({
      email: 'grace@example.com',
      skills: [{ id: 's1', label: 'COBOL' }],
    });
  });
});

describe('createProfileSync', () => {
  test('tracks a monotonic version for external store subscriptions and exposes only UI fields in getSnapshot', () => {
    let serverProfile: Profile = { ...EMPTY_PROFILE, fullName: 'Ada' };
    const sync = createProfileSync({
      storage: createMemoryDraftStorage(),
      getServerProfile: () => serverProfile,
      getReferenceDate: () => FIXED_DATE,
      savePatch: async () => serverProfile,
    });

    const initialVersion = sync.getVersion();
    expect(sync.getVersion()).toBe(initialVersion);

    const first = sync.getSnapshot();
    expect(Object.keys(first).sort()).toEqual([
      'fieldErrors',
      'fieldSaveStatus',
      'isRestoringDraft',
      'profile',
      'saveState',
    ]);

    serverProfile = { ...serverProfile, bio: 'Mathematician' };
    expect(sync.getSnapshot().profile.bio).toBe('Mathematician');
    expect(sync.getVersion()).toBe(initialVersion);

    sync.editField('fullName', 'Ada Lovelace');
    expect(sync.getVersion()).toBeGreaterThan(initialVersion);
    expect(sync.getSnapshot().profile.fullName).toBe('Ada Lovelace');

    sync.dispose();
  });

  test('debounces text edits for 500ms, discrete edits for 150ms, cancels the other timer, and saves only valid changed fields', async () => {
    vi.useFakeTimers();
    let serverProfile: Profile = { ...EMPTY_PROFILE };
    const storage = createMemoryDraftStorage();
    const patches: PartialUpdate[] = [];
    const listener = vi.fn();

    const sync = createProfileSync({
      storage,
      getServerProfile: () => serverProfile,
      getReferenceDate: () => FIXED_DATE,
      savePatch: async (patch) => {
        patches.push(patch);
        serverProfile = { ...serverProfile, ...patch };
        return serverProfile;
      },
    });
    const unsubscribe = sync.subscribe(listener);

    sync.editField('fullName', 'Ada Lovelace');
    sync.editField('email', 'not-an-email');

    const pendingSnapshot = sync.getSnapshot();
    expect(pendingSnapshot.profile.fullName).toBe('Ada Lovelace');
    expect(pendingSnapshot.profile.email).toBe('not-an-email');
    expect(pendingSnapshot.fieldSaveStatus).toEqual({ fullName: 'unsaved' });
    expect(storage.readCurrent()).toEqual({
      fullName: 'Ada Lovelace',
      email: 'not-an-email',
    });

    await vi.advanceTimersByTimeAsync(499);
    expect(patches).toHaveLength(0);

    await vi.advanceTimersByTimeAsync(1);
    expect(patches).toEqual([{ fullName: 'Ada Lovelace' }]);
    expect(sync.getSnapshot().saveState).toEqual({ status: 'saved' });
    expect(storage.readCurrent()).toEqual({ email: 'not-an-email' });

    // Discrete edit cancels a pending text timer and flushes both after 150ms.
    sync.editField('bio', 'Mathematician');
    await vi.advanceTimersByTimeAsync(100);
    sync.editField('newsletterOptIn', true);

    await vi.advanceTimersByTimeAsync(149);
    expect(patches).toHaveLength(1);

    await vi.advanceTimersByTimeAsync(1);
    expect(patches).toEqual([
      { fullName: 'Ada Lovelace' },
      { bio: 'Mathematician', newsletterOptIn: true },
    ]);

    // Text edit cancels a pending discrete timer and flushes both after 500ms.
    const reorderedSkills = [
      { id: 's2', label: 'TypeScript' },
      { id: 's1', label: 'React' },
    ];
    sync.editField('skills', reorderedSkills);
    await vi.advanceTimersByTimeAsync(100);
    sync.editField('phone', '+30 210 123 4567');

    await vi.advanceTimersByTimeAsync(100);
    expect(patches).toHaveLength(2);

    await vi.advanceTimersByTimeAsync(400);
    expect(patches).toEqual([
      { fullName: 'Ada Lovelace' },
      { bio: 'Mathematician', newsletterOptIn: true },
      { phone: '+30 210 123 4567', skills: reorderedSkills },
    ]);

    expect(listener).toHaveBeenCalled();
    unsubscribe();
    sync.dispose();
  });

  test('applies blur-then-live validation for text fields and immediate touch on change for dateOfBirth', () => {
    const serverProfile: Profile = { ...EMPTY_PROFILE };
    const sync = createProfileSync({
      storage: createMemoryDraftStorage(),
      getServerProfile: () => serverProfile,
      getReferenceDate: () => FIXED_DATE,
      savePatch: async () => serverProfile,
    });

    sync.editField('email', 'bad-email');
    expect(sync.getSnapshot().fieldErrors).toEqual({});

    sync.blurField('email');
    expect(sync.getSnapshot().fieldErrors).toEqual({
      email: 'Enter a valid email address.',
    });

    sync.editField('email', 'ada@example.com');
    expect(sync.getSnapshot().fieldErrors).toEqual({});

    sync.editField('dateOfBirth', '2020-01-01');
    expect(sync.getSnapshot().fieldErrors).toEqual({
      dateOfBirth: 'You must be at least 18 years old.',
    });

    sync.editField('dateOfBirth', '2000-01-01');
    expect(sync.getSnapshot().fieldErrors).toEqual({});

    sync.dispose();
  });

  test('marks invalid restored Draft fields touched on load while keeping valid restored Draft fields untouched', () => {
    const serverProfile: Profile = { ...EMPTY_PROFILE };
    const storage = createMemoryDraftStorage({
      fullName: 'Grace Hopper',
      email: 'bad-email',
      dateOfBirth: '2020-01-01',
    });
    const sync = createProfileSync({
      storage,
      getServerProfile: () => serverProfile,
      getReferenceDate: () => FIXED_DATE,
      savePatch: async () => serverProfile,
    });

    expect(sync.getSnapshot().fieldErrors).toEqual({
      email: 'Enter a valid email address.',
      dateOfBirth: 'You must be at least 18 years old.',
    });

    // Valid restored Draft field was not marked touched, so clearing it before blur stays silent.
    sync.editField('fullName', '');
    expect(sync.getSnapshot().fieldErrors.fullName).toBeUndefined();

    sync.blurField('fullName');
    expect(sync.getSnapshot().fieldErrors.fullName).toBe('Full name is required.');

    sync.dispose();
  });

  test('serializes saves through a single-flight queue and preserves newer edits and in-flight reverts via Field Revisions', async () => {
    vi.useFakeTimers();
    let serverProfile: Profile = { ...EMPTY_PROFILE, bio: 'Hello' };
    const storage = createMemoryDraftStorage();
    const patches: PartialUpdate[] = [];
    const resolvers: Array<() => void> = [];

    const sync = createProfileSync({
      storage,
      getServerProfile: () => serverProfile,
      getReferenceDate: () => FIXED_DATE,
      savePatch: async (patch) => {
        patches.push(patch);
        await new Promise<void>((resolve) => {
          resolvers.push(resolve);
        });
        serverProfile = { ...serverProfile, ...patch };
        return serverProfile;
      },
    });

    sync.editField('fullName', 'Ada');
    sync.editField('bio', 'Hello world');
    await vi.advanceTimersByTimeAsync(500);

    expect(patches).toEqual([{ fullName: 'Ada', bio: 'Hello world' }]);
    expect(sync.getSnapshot().saveState).toEqual({ status: 'saving' });

    // Edit fullName further and revert bio back to the original server value while in flight.
    sync.editField('fullName', 'Ada Lovelace');
    sync.editField('bio', 'Hello');
    await vi.advanceTimersByTimeAsync(500);

    // Single-flight queue holds the second request until the first finishes.
    expect(patches).toHaveLength(1);
    expect(sync.getSnapshot().profile).toMatchObject({
      fullName: 'Ada Lovelace',
      bio: 'Hello',
    });

    const saveStates: string[] = [];
    sync.subscribe(() => {
      saveStates.push(sync.getSnapshot().saveState.status);
    });

    resolvers.shift()?.();
    await vi.advanceTimersByTimeAsync(0);

    expect(patches).toEqual([
      { fullName: 'Ada', bio: 'Hello world' },
      { fullName: 'Ada Lovelace', bio: 'Hello' },
    ]);
    // Should not flash 'saved' between chained single-flight requests.
    expect(saveStates).not.toContain('saved');

    resolvers.shift()?.();
    await vi.advanceTimersByTimeAsync(0);

    expect(sync.getSnapshot().saveState).toEqual({ status: 'saved' });
    expect(storage.readCurrent()).toBeNull();
    expect(sync.getSnapshot().fieldSaveStatus).toEqual({});

    sync.dispose();
  });

  test('retains the last confirmed Profile across chained flushes and manual retries when getServerProfile is stale', async () => {
    vi.useFakeTimers();
    const staleServerProfile: Profile = { ...EMPTY_PROFILE, bio: 'Hello' };
    const storage = createMemoryDraftStorage();
    const patches: PartialUpdate[] = [];
    const firstRequest = createDeferred();
    const secondRequest = createDeferred();
    const thirdRequest = createDeferred();
    let latestServerProfile: Profile = staleServerProfile;

    const sync = createProfileSync({
      storage,
      getServerProfile: () => staleServerProfile,
      getReferenceDate: () => FIXED_DATE,
      savePatch: async (patch) => {
        patches.push(patch);
        if (patches.length === 1) {
          await firstRequest.promise;
        } else if (patches.length === 2) {
          await secondRequest.promise;
        } else {
          await thirdRequest.promise;
        }
        latestServerProfile = { ...latestServerProfile, ...patch };
        return latestServerProfile;
      },
    });

    sync.editField('bio', 'Hello world');
    await vi.advanceTimersByTimeAsync(500);
    expect(patches).toEqual([{ bio: 'Hello world' }]);

    // Revert bio to 'Hello' while Request 1 is still saving 'Hello world'.
    sync.editField('bio', 'Hello');
    await vi.advanceTimersByTimeAsync(500);

    firstRequest.resolve();
    await vi.advanceTimersByTimeAsync(0);

    expect(patches).toEqual([{ bio: 'Hello world' }, { bio: 'Hello' }]);

    // Request 2 fails while getServerProfile still returns the stale pre-Request-1 object ('Hello').
    secondRequest.reject(new Error('Server error'));
    await vi.advanceTimersByTimeAsync(0);

    expect(sync.getSnapshot().saveState).toEqual({ status: 'error' });
    expect(sync.getSnapshot().fieldSaveStatus).toEqual({ bio: 'error' });
    expect(storage.readCurrent()).toEqual({ bio: 'Hello' });

    // Manual retry must still compare against 'Hello world' and resend { bio: 'Hello' }.
    sync.retryNow();
    expect(patches).toEqual([{ bio: 'Hello world' }, { bio: 'Hello' }, { bio: 'Hello' }]);

    thirdRequest.resolve();
    await vi.advanceTimersByTimeAsync(0);

    expect(sync.getSnapshot().saveState).toEqual({ status: 'saved' });
    expect(sync.getSnapshot().profile.bio).toBe('Hello');
    expect(storage.readCurrent()).toBeNull();
    sync.dispose();
  });

  test('keeps Request 1 saved and marks only Request 2 fields as error when a chained follow-up save fails', async () => {
    vi.useFakeTimers();
    let serverProfile: Profile = { ...EMPTY_PROFILE };
    const storage = createMemoryDraftStorage();
    const patches: PartialUpdate[] = [];
    const firstRequest = createDeferred();
    const secondRequest = createDeferred();

    const sync = createProfileSync({
      storage,
      getServerProfile: () => serverProfile,
      getReferenceDate: () => FIXED_DATE,
      savePatch: async (patch) => {
        patches.push(patch);
        if (patches.length === 1) {
          await firstRequest.promise;
          serverProfile = { ...serverProfile, ...patch };
          return serverProfile;
        }
        if (patches.length === 2) {
          await secondRequest.promise;
        }
        serverProfile = { ...serverProfile, ...patch };
        return serverProfile;
      },
    });

    sync.editField('fullName', 'Ada Lovelace');
    await vi.advanceTimersByTimeAsync(500);
    expect(patches).toEqual([{ fullName: 'Ada Lovelace' }]);

    sync.editField('bio', 'Mathematician');
    await vi.advanceTimersByTimeAsync(500);
    expect(patches).toHaveLength(1);

    firstRequest.resolve();
    await vi.advanceTimersByTimeAsync(0);
    expect(patches).toEqual([{ fullName: 'Ada Lovelace' }, { bio: 'Mathematician' }]);

    secondRequest.reject(new Error('Server error'));
    await vi.advanceTimersByTimeAsync(0);

    expect(sync.getSnapshot().saveState).toEqual({ status: 'error' });
    expect(sync.getSnapshot().profile).toMatchObject({
      fullName: 'Ada Lovelace',
      bio: 'Mathematician',
    });
    expect(sync.getSnapshot().fieldSaveStatus).toEqual({ bio: 'error' });
    expect(storage.readCurrent()).toEqual({ bio: 'Mathematician' });

    sync.retryNow();
    await vi.advanceTimersByTimeAsync(0);

    expect(patches).toEqual([
      { fullName: 'Ada Lovelace' },
      { bio: 'Mathematician' },
      { bio: 'Mathematician' },
    ]);
    expect(sync.getSnapshot().saveState).toEqual({ status: 'saved' });
    expect(sync.getSnapshot().fieldSaveStatus).toEqual({});
    expect(storage.readCurrent()).toBeNull();

    sync.dispose();
  });

  test('chains fast edits made mid-retry on eventual success and preserves them across full retry exhaustion', async () => {
    vi.useFakeTimers();
    let serverProfile: Profile = { ...EMPTY_PROFILE };
    const storage = createMemoryDraftStorage();
    const patches: PartialUpdate[] = [];
    const retryCallbacks: Array<(attempt: number) => void> = [];
    const request1 = createDeferred();
    const request2 = createDeferred();
    const request3 = createDeferred();
    let call = 0;

    const sync = createProfileSync({
      storage,
      getServerProfile: () => serverProfile,
      getReferenceDate: () => FIXED_DATE,
      savePatch: async (patch, { onRetry }) => {
        call += 1;
        patches.push(patch);
        retryCallbacks.push(onRetry);
        if (call === 1) {
          await request1.promise;
          serverProfile = { ...serverProfile, ...patch };
          return serverProfile;
        }
        if (call === 2) {
          await request2.promise;
          serverProfile = { ...serverProfile, ...patch };
          return serverProfile;
        }
        await request3.promise;
        serverProfile = { ...serverProfile, ...patch };
        return serverProfile;
      },
    });

    // Case 1: fast edit during mid-retry chains automatically once the retry succeeds.
    sync.editField('fullName', 'Ada');
    await vi.advanceTimersByTimeAsync(500);
    retryCallbacks[0]?.(1);
    expect(sync.getSnapshot().saveState).toEqual({ status: 'retrying', retryAttempt: 1 });

    sync.editField('fullName', 'Ada Lovelace');
    await vi.advanceTimersByTimeAsync(500);
    expect(patches).toEqual([{ fullName: 'Ada' }]);

    request1.resolve();
    await vi.advanceTimersByTimeAsync(0);
    expect(patches).toEqual([{ fullName: 'Ada' }, { fullName: 'Ada Lovelace' }]);

    // Case 2: fast edit during mid-retry stays in Draft if all retries fail, then ships on retryNow.
    retryCallbacks[1]?.(1);
    sync.editField('bio', 'Pioneer');
    await vi.advanceTimersByTimeAsync(500);
    expect(patches).toHaveLength(2);

    request2.reject(new Error('Server down'));
    await vi.advanceTimersByTimeAsync(0);

    expect(sync.getSnapshot().saveState).toEqual({ status: 'error' });
    expect(sync.getSnapshot().fieldSaveStatus).toEqual({
      fullName: 'error',
      bio: 'unsaved',
    });
    expect(storage.readCurrent()).toEqual({
      fullName: 'Ada Lovelace',
      bio: 'Pioneer',
    });

    sync.retryNow();
    await vi.advanceTimersByTimeAsync(0);
    expect(patches).toEqual([
      { fullName: 'Ada' },
      { fullName: 'Ada Lovelace' },
      { fullName: 'Ada Lovelace', bio: 'Pioneer' },
    ]);

    request3.resolve();
    await vi.advanceTimersByTimeAsync(0);
    expect(sync.getSnapshot().saveState).toEqual({ status: 'saved' });
    expect(storage.readCurrent()).toBeNull();

    sync.dispose();
  });

  test('ignores repeated retryNow calls while a save or retry is already in flight', async () => {
    vi.useFakeTimers();
    let serverProfile: Profile = { ...EMPTY_PROFILE };
    const patches: PartialUpdate[] = [];
    const inFlightRequest = createDeferred();
    const retryCallbacks: Array<(attempt: number) => void> = [];

    const sync = createProfileSync({
      storage: createMemoryDraftStorage(),
      getServerProfile: () => serverProfile,
      getReferenceDate: () => FIXED_DATE,
      savePatch: async (patch, { onRetry }) => {
        patches.push(patch);
        retryCallbacks.push(onRetry);
        await inFlightRequest.promise;
        serverProfile = { ...serverProfile, ...patch };
        return serverProfile;
      },
    });

    sync.editField('fullName', 'Ada Lovelace');
    await vi.advanceTimersByTimeAsync(500);
    expect(patches).toHaveLength(1);

    sync.retryNow();
    retryCallbacks[0]?.(1);
    sync.retryNow();
    sync.retryNow();
    expect(patches).toHaveLength(1);

    inFlightRequest.resolve();
    await vi.advanceTimersByTimeAsync(0);
    expect(sync.getSnapshot().saveState).toEqual({ status: 'saved' });

    sync.dispose();
  });

  test('settles saveState to saved when only an invalid edit was queued during an in-flight save', async () => {
    vi.useFakeTimers();
    let serverProfile: Profile = { ...EMPTY_PROFILE };
    const storage = createMemoryDraftStorage();
    const patches: PartialUpdate[] = [];
    const firstRequest = createDeferred();

    const sync = createProfileSync({
      storage,
      getServerProfile: () => serverProfile,
      getReferenceDate: () => FIXED_DATE,
      savePatch: async (patch) => {
        patches.push(patch);
        await firstRequest.promise;
        serverProfile = { ...serverProfile, ...patch };
        return serverProfile;
      },
    });

    sync.editField('fullName', 'Ada Lovelace');
    await vi.advanceTimersByTimeAsync(500);
    expect(sync.getSnapshot().saveState).toEqual({ status: 'saving' });

    sync.editField('email', 'ada');
    await vi.advanceTimersByTimeAsync(500);

    firstRequest.resolve();
    await vi.advanceTimersByTimeAsync(0);

    expect(patches).toEqual([{ fullName: 'Ada Lovelace' }]);
    expect(sync.getSnapshot().saveState).toEqual({ status: 'saved' });
    expect(storage.readCurrent()).toEqual({ email: 'ada' });

    sync.dispose();
  });

  test('tracks failed Field Revisions per field, supports onRetry and retryNow, and clears error when reverting the last failed field with an invalid Draft present', async () => {
    vi.useFakeTimers();
    let serverProfile: Profile = { ...EMPTY_PROFILE, fullName: 'Ada' };
    const storage = createMemoryDraftStorage();
    let shouldFail = true;
    const patches: PartialUpdate[] = [];
    const seenStates: Array<ReturnType<typeof sync.getSnapshot>['saveState']> = [];

    const sync = createProfileSync({
      storage,
      getServerProfile: () => serverProfile,
      getReferenceDate: () => FIXED_DATE,
      savePatch: async (patch, { onRetry }) => {
        patches.push(patch);
        if (shouldFail) {
          onRetry(1);
          onRetry(2);
          throw new Error('Server error');
        }
        serverProfile = { ...serverProfile, ...patch };
        return serverProfile;
      },
    });
    sync.subscribe(() => {
      seenStates.push(sync.getSnapshot().saveState);
    });

    // Keep an invalid Draft alongside a valid edit.
    sync.editField('email', 'not-an-email');
    sync.editField('fullName', 'Ada Lovelace');
    await vi.advanceTimersByTimeAsync(500);

    expect(seenStates).toContainEqual({ status: 'retrying', retryAttempt: 1 });
    expect(seenStates).toContainEqual({ status: 'retrying', retryAttempt: 2 });
    expect(sync.getSnapshot().saveState).toEqual({ status: 'error' });
    expect(sync.getSnapshot().fieldSaveStatus).toEqual({ fullName: 'error' });

    // Editing a new valid field shows Unsaved while the failed field stays Not saved.
    sync.editField('bio', 'Mathematician');
    expect(sync.getSnapshot().fieldSaveStatus).toEqual({
      fullName: 'error',
      bio: 'unsaved',
    });

    // Re-editing the failed field switches it back to Unsaved until its new save attempt fails.
    sync.editField('fullName', 'Ada Byron');
    expect(sync.getSnapshot().fieldSaveStatus).toEqual({
      fullName: 'unsaved',
      bio: 'unsaved',
    });

    // retryNow cancels the pending debounce timer and flushes immediately.
    sync.retryNow();
    await vi.advanceTimersByTimeAsync(0);
    expect(patches).toHaveLength(2);
    expect(sync.getSnapshot().saveState).toEqual({ status: 'error' });
    expect(sync.getSnapshot().fieldSaveStatus).toEqual({
      fullName: 'error',
      bio: 'error',
    });

    // Reverting one failed field leaves error active until the last failed field is reverted.
    sync.editField('bio', '');
    expect(sync.getSnapshot().saveState).toEqual({ status: 'error' });
    expect(sync.getSnapshot().fieldSaveStatus).toEqual({ fullName: 'error' });

    // Reverting the last failed field clears global error even though email still holds an invalid Draft.
    sync.editField('fullName', 'Ada');
    await vi.advanceTimersByTimeAsync(500);
    expect(sync.getSnapshot().saveState).toEqual({ status: 'idle' });
    expect(sync.getSnapshot().fieldSaveStatus).toEqual({});
    expect(storage.readCurrent()).toEqual({ email: 'not-an-email' });

    // retryNow recovers once the server succeeds again.
    sync.editField('fullName', 'Ada Lovelace');
    await vi.advanceTimersByTimeAsync(500);
    expect(sync.getSnapshot().saveState).toEqual({ status: 'error' });

    shouldFail = false;
    sync.retryNow();
    await vi.advanceTimersByTimeAsync(0);
    expect(sync.getSnapshot().saveState).toEqual({ status: 'saved' });
    expect(sync.getSnapshot().fieldSaveStatus).toEqual({});

    sync.dispose();
  });

  test('prunes a field reverted during an in-flight save that fails and clears error state even with an invalid Draft present', async () => {
    vi.useFakeTimers();
    const serverProfile: Profile = { ...EMPTY_PROFILE, fullName: 'Ada' };
    const storage = createMemoryDraftStorage();
    const failingRequest = createDeferred();

    const sync = createProfileSync({
      storage,
      getServerProfile: () => serverProfile,
      getReferenceDate: () => FIXED_DATE,
      savePatch: async () => {
        await failingRequest.promise;
        return serverProfile;
      },
    });

    sync.editField('email', 'not-an-email');
    sync.editField('fullName', 'Ada L');
    await vi.advanceTimersByTimeAsync(500);
    expect(sync.getSnapshot().saveState).toEqual({ status: 'saving' });

    // Revert fullName back to the server value while the save is still in flight.
    sync.editField('fullName', 'Ada');
    await vi.advanceTimersByTimeAsync(500);

    failingRequest.reject(new Error('Server error'));
    await vi.advanceTimersByTimeAsync(0);

    expect(sync.getSnapshot().saveState).toEqual({ status: 'idle' });
    expect(sync.getSnapshot().fieldSaveStatus).toEqual({});
    expect(storage.readCurrent()).toEqual({ email: 'not-an-email' });

    sync.dispose();
  });

  test('restores a saved Draft once, prunes overrides matching the server, and clears isRestoringDraft', async () => {
    let serverProfile: Profile = {
      ...EMPTY_PROFILE,
      country: 'GR',
    };
    const storage = createMemoryDraftStorage({
      fullName: 'Grace Hopper',
      country: 'GR',
      email: 'bad-email',
    });
    const patches: PartialUpdate[] = [];
    const restoreRequest = createDeferred();

    const sync = createProfileSync({
      storage,
      getServerProfile: () => serverProfile,
      getReferenceDate: () => FIXED_DATE,
      savePatch: async (patch) => {
        patches.push(patch);
        await restoreRequest.promise;
        serverProfile = { ...serverProfile, ...patch };
        return serverProfile;
      },
    });

    expect(sync.getSnapshot().isRestoringDraft).toBe(true);

    sync.restoreDraft();
    sync.restoreDraft();
    expect(patches).toEqual([{ fullName: 'Grace Hopper' }]);

    restoreRequest.resolve();
    await vi.waitFor(() => {
      expect(sync.getSnapshot().isRestoringDraft).toBe(false);
    });
    expect(storage.readCurrent()).toEqual({ email: 'bad-email' });

    // A later restoreDraft() call is a no-op once restore completed.
    sync.restoreDraft();
    expect(patches).toHaveLength(1);

    sync.dispose();
  });

  test('clears a restored Draft from storage when every field already matches the server', async () => {
    const serverProfile: Profile = { ...EMPTY_PROFILE, fullName: 'Ada Lovelace' };
    const storage = createMemoryDraftStorage({ fullName: 'Ada Lovelace' });
    const savePatch = vi.fn(async () => serverProfile);

    const sync = createProfileSync({
      storage,
      getServerProfile: () => serverProfile,
      getReferenceDate: () => FIXED_DATE,
      savePatch,
    });

    expect(sync.getSnapshot().isRestoringDraft).toBe(true);

    sync.restoreDraft();
    await Promise.resolve();

    expect(savePatch).not.toHaveBeenCalled();
    expect(sync.getSnapshot().isRestoringDraft).toBe(false);
    expect(storage.readCurrent()).toBeNull();

    sync.dispose();
  });

  test('dispose cancels pending timers and ignores late in-flight responses, errors, and retries without writing to storage or chaining requests', async () => {
    vi.useFakeTimers();
    let serverProfile: Profile = { ...EMPTY_PROFILE };
    const storage = createMemoryDraftStorage();
    const saveSpy = vi.spyOn(storage, 'save');
    const clearSpy = vi.spyOn(storage, 'clear');
    const patches: PartialUpdate[] = [];
    const firstRequest = createDeferred();
    const secondRequest = createDeferred();
    const retryCallbacks: Array<(attempt: number) => void> = [];
    let callCount = 0;

    const sync = createProfileSync({
      storage,
      getServerProfile: () => serverProfile,
      getReferenceDate: () => FIXED_DATE,
      savePatch: async (patch, { onRetry }) => {
        callCount += 1;
        patches.push(patch);
        retryCallbacks.push(onRetry);
        if (callCount === 1) {
          await firstRequest.promise;
          serverProfile = { ...serverProfile, ...patch };
          return serverProfile;
        }
        await secondRequest.promise;
        return serverProfile;
      },
    });

    // Pending debounce timer is cancelled on dispose.
    sync.editField('fullName', 'Ada');
    sync.dispose();
    await vi.advanceTimersByTimeAsync(1000);
    expect(patches).toHaveLength(0);

    // Start a real in-flight save, queue a second edit, then dispose before the first resolves.
    sync.editField('fullName', 'Ada');
    await vi.advanceTimersByTimeAsync(500);
    expect(patches).toEqual([{ fullName: 'Ada' }]);

    sync.editField('bio', 'Pioneer');
    await vi.advanceTimersByTimeAsync(500);

    const listener = vi.fn();
    sync.subscribe(listener);
    const snapshotBeforeDispose = sync.getSnapshot();
    saveSpy.mockClear();
    clearSpy.mockClear();

    sync.dispose();

    // Late retry callback and late resolution must be completely ignored.
    retryCallbacks[0]?.(1);
    firstRequest.resolve();
    await vi.advanceTimersByTimeAsync(1000);

    expect(patches).toHaveLength(1);
    expect(listener).not.toHaveBeenCalled();
    expect(saveSpy).not.toHaveBeenCalled();
    expect(clearSpy).not.toHaveBeenCalled();
    expect(sync.getSnapshot()).toEqual(snapshotBeforeDispose);

    // Late rejection after dispose must also be ignored without transitioning to error.
    sync.retryNow();
    expect(patches).toHaveLength(2);
    listener.mockClear();
    const versionBeforeReject = sync.getVersion();
    const snapshotBeforeReject = sync.getSnapshot();
    sync.dispose();
    secondRequest.reject(new Error('Network down'));
    await vi.advanceTimersByTimeAsync(0);

    expect(listener).not.toHaveBeenCalled();
    expect(sync.getVersion()).toBe(versionBeforeReject);
    expect(sync.getSnapshot()).toEqual(snapshotBeforeReject);
  });

  test('completes restoreDraft cleanly across React 19 StrictMode dispose and remount', async () => {
    let serverProfile: Profile = { ...EMPTY_PROFILE };
    const storage = createMemoryDraftStorage({ fullName: 'Grace Hopper' });
    const patches: PartialUpdate[] = [];
    const resolvers: Array<() => void> = [];

    const sync = createProfileSync({
      storage,
      getServerProfile: () => serverProfile,
      getReferenceDate: () => FIXED_DATE,
      savePatch: async (patch) => {
        patches.push(patch);
        await new Promise<void>((resolve) => {
          resolvers.push(resolve);
        });
        serverProfile = { ...serverProfile, ...patch };
        return serverProfile;
      },
    });

    // First StrictMode mount starts restore, cleanup disposes it, second mount restarts restore.
    sync.restoreDraft();
    expect(patches).toHaveLength(1);

    sync.dispose();
    sync.restoreDraft();
    expect(patches).toHaveLength(2);
    expect(sync.getSnapshot().isRestoringDraft).toBe(true);

    // Late settlement of the disposed first mount's request must not clear isRestoringDraft early.
    resolvers.shift()?.();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(sync.getSnapshot().isRestoringDraft).toBe(true);

    // Settlement of the active second mount's request completes restore.
    resolvers.shift()?.();
    await vi.waitFor(() => {
      expect(sync.getSnapshot().isRestoringDraft).toBe(false);
    });
    expect(storage.readCurrent()).toBeNull();

    sync.dispose();
  });
});
