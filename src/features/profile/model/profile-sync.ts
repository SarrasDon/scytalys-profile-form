import {
  PROFILE_FIELDS,
  sanitizePartialUpdate,
  type PartialUpdate,
  type Profile,
  type ProfileField,
  type Skill,
} from '../../../types/profile';
import { validateProfileField } from './validation';

export const DRAFT_STORAGE_KEY = 'scytalys:client-draft:profile';

const TEXT_DEBOUNCE_MS = 500;
const DISCRETE_DEBOUNCE_MS = 150;
const TEXT_FIELDS = new Set<ProfileField>(['fullName', 'email', 'phone', 'bio']);

type FieldRevisions = Record<ProfileField, number>;

export type SaveState =
  | { readonly status: 'idle' }
  | { readonly status: 'saving' }
  | { readonly status: 'retrying'; readonly retryAttempt: number }
  | { readonly status: 'saved' }
  | { readonly status: 'error' };

export type FieldSaveStatus = 'unsaved' | 'error';

export interface DraftStorage {
  load(): PartialUpdate;
  save(draft: PartialUpdate): void;
  clear(): void;
}

export interface ProfileSyncSnapshot {
  readonly profile: Profile;
  readonly fieldErrors: Partial<Record<ProfileField, string>>;
  readonly fieldSaveStatus: Partial<Record<ProfileField, FieldSaveStatus>>;
  readonly saveState: SaveState;
  readonly isRestoringDraft: boolean;
}

interface SyncState {
  readonly overrides: PartialUpdate;
  readonly editRevisions: FieldRevisions;
  readonly savedRevisions: FieldRevisions;
  readonly failedRevisions: FieldRevisions;
  readonly touched: Partial<Record<ProfileField, boolean>>;
  readonly saveState: SaveState;
  readonly isRestoringDraft: boolean;
}

export interface ProfileSyncOptions {
  readonly storage: DraftStorage;
  readonly getServerProfile: () => Profile;
  readonly savePatch: (
    patch: PartialUpdate,
    callbacks: { readonly onRetry: (retryAttempt: number) => void },
  ) => Promise<Profile>;
  readonly getReferenceDate?: () => Date;
}

export interface ProfileSync {
  getVersion(): number;
  getSnapshot(serverProfile?: Profile): ProfileSyncSnapshot;
  subscribe(listener: () => void): () => void;
  editField<K extends ProfileField>(field: K, value: Profile[K]): void;
  blurField(field: ProfileField): void;
  restoreDraft(): void;
  retryNow(): void;
  dispose(): void;
}

export function createLocalStorageDraftStorage(): DraftStorage {
  return {
    load(): PartialUpdate {
      try {
        const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
        if (raw === null) {
          return {};
        }
        return sanitizePartialUpdate(JSON.parse(raw) as unknown);
      } catch {
        return {};
      }
    },
    save(draft: PartialUpdate): void {
      try {
        window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
      } catch {
        // Ignore storage errors in restricted browser contexts.
      }
    },
    clear(): void {
      try {
        window.localStorage.removeItem(DRAFT_STORAGE_KEY);
      } catch {
        // Ignore storage errors in restricted browser contexts.
      }
    },
  };
}

function createZeroRevisions(): FieldRevisions {
  return {
    fullName: 0,
    email: 0,
    phone: 0,
    country: 0,
    bio: 0,
    dateOfBirth: 0,
    newsletterOptIn: 0,
    skills: 0,
  };
}

function setField<K extends ProfileField>(
  target: Partial<Profile>,
  field: K,
  value: Profile[K],
): void {
  target[field] = value;
}

function areSkillsEqual(a: readonly Skill[], b: readonly Skill[]): boolean {
  return (
    a.length === b.length &&
    a.every((skill, index) => skill.id === b[index]?.id && skill.label === b[index]?.label)
  );
}

function areFieldValuesEqual<K extends ProfileField>(
  field: K,
  a: Profile[K],
  b: Profile[K],
): boolean {
  return field === 'skills' ? areSkillsEqual(a as Skill[], b as Skill[]) : a === b;
}

function filterOverrides(
  overrides: PartialUpdate,
  keep: <K extends ProfileField>(field: K, value: Profile[K]) => boolean,
): PartialUpdate {
  const next: PartialUpdate = {};
  for (const field of PROFILE_FIELDS) {
    if (field in overrides) {
      const value = overrides[field];
      if (value !== undefined && keep(field, value as Profile[typeof field])) {
        setField(next, field, value as Profile[typeof field]);
      }
    }
  }
  return next;
}

function getInvalidDraftFields(
  overrides: PartialUpdate,
  referenceDate?: Date,
): Partial<Record<ProfileField, boolean>> {
  const invalid: Partial<Record<ProfileField, boolean>> = {};
  for (const field of PROFILE_FIELDS) {
    if (field in overrides) {
      const value = overrides[field];
      if (
        value !== undefined &&
        validateProfileField(field, value as Profile[typeof field], referenceDate) !== null
      ) {
        invalid[field] = true;
      }
    }
  }
  return invalid;
}

function buildSnapshot(
  state: SyncState,
  serverProfile: Profile,
  referenceDate?: Date,
): ProfileSyncSnapshot {
  const profile: Profile = { ...serverProfile };
  const fieldErrors: Partial<Record<ProfileField, string>> = {};
  const fieldSaveStatus: Partial<Record<ProfileField, FieldSaveStatus>> = {};

  for (const field of PROFILE_FIELDS) {
    const hasOverride = field in state.overrides && state.overrides[field] !== undefined;
    const value = hasOverride
      ? (state.overrides[field] as Profile[typeof field])
      : serverProfile[field];
    setField(profile, field, value);

    const needsValidation = Boolean(state.touched[field]) || hasOverride;
    const error = needsValidation ? validateProfileField(field, value, referenceDate) : null;

    if (state.touched[field] && error !== null) {
      fieldErrors[field] = error;
    }

    if (hasOverride && error === null) {
      const editRev = state.editRevisions[field];
      const failedRev = state.failedRevisions[field];
      fieldSaveStatus[field] = failedRev > 0 && failedRev === editRev ? 'error' : 'unsaved';
    }
  }

  return {
    profile,
    fieldErrors,
    fieldSaveStatus,
    saveState: state.saveState,
    isRestoringDraft: state.isRestoringDraft,
  };
}

export function createProfileSync(options: ProfileSyncOptions): ProfileSync {
  const { storage, getServerProfile, savePatch, getReferenceDate } = options;

  const initialOverrides = storage.load();
  const initialEditRevisions = createZeroRevisions();
  for (const field of PROFILE_FIELDS) {
    if (field in initialOverrides) {
      initialEditRevisions[field] = 1;
    }
  }

  let state: SyncState = {
    overrides: initialOverrides,
    editRevisions: initialEditRevisions,
    savedRevisions: createZeroRevisions(),
    failedRevisions: createZeroRevisions(),
    touched: getInvalidDraftFields(initialOverrides, getReferenceDate?.()),
    saveState: { status: 'idle' },
    isRestoringDraft: Object.keys(initialOverrides).length > 0,
  };

  const listeners = new Set<() => void>();
  let version = 0;
  let confirmedServer: { readonly baseline: Profile; readonly profile: Profile } | null = null;
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  let inFlight = false;
  let restoreInFlight = false;
  let epoch = 0;

  function emit(): void {
    for (const listener of listeners) {
      listener();
    }
  }

  function updateState(next: SyncState): void {
    state = next;
    version += 1;
    emit();
  }

  function resolveServerProfile(candidate: Profile = getServerProfile()): Profile {
    if (confirmedServer !== null) {
      if (candidate === confirmedServer.baseline) {
        return confirmedServer.profile;
      }
      confirmedServer = null;
    }
    return candidate;
  }

  function persistOverrides(overrides: PartialUpdate): void {
    if (Object.keys(overrides).length === 0) {
      storage.clear();
    } else {
      storage.save(overrides);
    }
  }

  function cancelDebounce(): void {
    if (debounceTimer !== null) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
  }

  function buildPatch(
    currentState: Pick<SyncState, 'overrides' | 'editRevisions' | 'savedRevisions'>,
    serverProfile: Profile,
  ): {
    patch: PartialUpdate;
    sentRevisions: Partial<FieldRevisions>;
  } {
    const patch: PartialUpdate = {};
    const sentRevisions: Partial<FieldRevisions> = {};
    const referenceDate = getReferenceDate?.();

    for (const field of PROFILE_FIELDS) {
      const editRev = currentState.editRevisions[field];
      if (editRev <= currentState.savedRevisions[field]) {
        continue;
      }

      const value =
        field in currentState.overrides && currentState.overrides[field] !== undefined
          ? (currentState.overrides[field] as Profile[typeof field])
          : serverProfile[field];

      if (areFieldValuesEqual(field, value, serverProfile[field])) {
        continue;
      }

      if (validateProfileField(field, value, referenceDate) !== null) {
        continue;
      }

      setField(patch, field, value);
      sentRevisions[field] = editRev;
    }

    return { patch, sentRevisions };
  }

  function pruneMatchingOverrides(overrides: PartialUpdate, serverProfile: Profile): PartialUpdate {
    return filterOverrides(
      overrides,
      (field, value) => !areFieldValuesEqual(field, value, serverProfile[field]),
    );
  }

  async function flush(): Promise<void> {
    if (inFlight) {
      return;
    }

    const serverProfile = resolveServerProfile();
    const { patch, sentRevisions } = buildPatch(state, serverProfile);

    if (Object.keys(patch).length === 0) {
      const pruned = pruneMatchingOverrides(state.overrides, serverProfile);
      const changedOverrides = Object.keys(pruned).length !== Object.keys(state.overrides).length;
      if (changedOverrides) {
        persistOverrides(pruned);
      }
      const hasDrafts = Object.keys(pruned).length > 0;
      const nextSaveState: SaveState =
        !hasDrafts || state.saveState.status === 'error'
          ? { status: 'idle' }
          : state.saveState.status === 'saving'
            ? { status: 'saved' }
            : state.saveState;
      if (changedOverrides || nextSaveState !== state.saveState) {
        updateState({ ...state, overrides: pruned, saveState: nextSaveState });
      }
      return;
    }

    inFlight = true;
    const requestEpoch = epoch;
    updateState({ ...state, saveState: { status: 'saving' } });

    try {
      const updated = await savePatch(patch, {
        onRetry: (retryAttempt) => {
          if (requestEpoch !== epoch) {
            return;
          }
          updateState({ ...state, saveState: { status: 'retrying', retryAttempt } });
        },
      });
      if (requestEpoch !== epoch) {
        return;
      }
      inFlight = false;

      const currentCached = getServerProfile();
      confirmedServer =
        currentCached === updated ? null : { baseline: currentCached, profile: updated };

      const savedRevisions: FieldRevisions = { ...state.savedRevisions };
      const failedRevisions: FieldRevisions = { ...state.failedRevisions };
      for (const field of PROFILE_FIELDS) {
        const sent = sentRevisions[field];
        if (sent !== undefined && sent > savedRevisions[field]) {
          savedRevisions[field] = sent;
        }
        if (savedRevisions[field] >= failedRevisions[field]) {
          failedRevisions[field] = 0;
        }
      }

      // Keep local overrides only when edited again in flight to a value different from what saved.
      const overrides = filterOverrides(
        state.overrides,
        (field, value) =>
          state.editRevisions[field] > savedRevisions[field] &&
          !areFieldValuesEqual(field, value, updated[field]),
      );
      persistOverrides(overrides);

      state = {
        ...state,
        overrides,
        savedRevisions,
        failedRevisions,
      };

      const hasMoreValid = Object.keys(buildPatch(state, updated).patch).length > 0;
      if (hasMoreValid) {
        cancelDebounce();
        void flush();
      } else {
        updateState({ ...state, saveState: { status: 'saved' } });
      }
    } catch {
      if (requestEpoch !== epoch) {
        return;
      }
      inFlight = false;

      const latestServerProfile = resolveServerProfile();
      const overrides = pruneMatchingOverrides(state.overrides, latestServerProfile);
      if (Object.keys(overrides).length !== Object.keys(state.overrides).length) {
        persistOverrides(overrides);
      }

      const failedRevisions: FieldRevisions = { ...state.failedRevisions };
      for (const field of PROFILE_FIELDS) {
        if (!(field in overrides)) {
          failedRevisions[field] = 0;
          continue;
        }
        const sent = sentRevisions[field];
        if (sent !== undefined && sent > failedRevisions[field]) {
          failedRevisions[field] = sent;
        }
      }

      const hasPendingValid =
        Object.keys(
          buildPatch(
            {
              overrides,
              editRevisions: state.editRevisions,
              savedRevisions: state.savedRevisions,
            },
            latestServerProfile,
          ).patch,
        ).length > 0;

      updateState({
        ...state,
        overrides,
        failedRevisions,
        saveState: hasPendingValid ? { status: 'error' } : { status: 'idle' },
      });
    }
  }

  return {
    getVersion() {
      return version;
    },
    getSnapshot(serverProfile) {
      return buildSnapshot(state, resolveServerProfile(serverProfile), getReferenceDate?.());
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    editField(field, value) {
      const serverProfile = resolveServerProfile();
      const editRevisions: FieldRevisions = {
        ...state.editRevisions,
        [field]: state.editRevisions[field] + 1,
      };
      const overrides: PartialUpdate = { ...state.overrides };
      const failedRevisions: FieldRevisions = { ...state.failedRevisions };
      if (!inFlight && areFieldValuesEqual(field, value, serverProfile[field])) {
        delete overrides[field];
        failedRevisions[field] = 0;
      } else {
        overrides[field] = value;
      }
      persistOverrides(overrides);
      const touched =
        field === 'dateOfBirth' && !state.touched.dateOfBirth
          ? { ...state.touched, dateOfBirth: true }
          : state.touched;
      const saveState: SaveState =
        state.saveState.status === 'error' &&
        Object.keys(
          buildPatch(
            { overrides, editRevisions, savedRevisions: state.savedRevisions },
            serverProfile,
          ).patch,
        ).length === 0
          ? { status: 'idle' }
          : state.saveState;
      updateState({ ...state, overrides, editRevisions, failedRevisions, touched, saveState });

      cancelDebounce();
      const delayMs = TEXT_FIELDS.has(field) ? TEXT_DEBOUNCE_MS : DISCRETE_DEBOUNCE_MS;
      debounceTimer = setTimeout(() => {
        debounceTimer = null;
        void flush();
      }, delayMs);
    },
    blurField(field) {
      if (state.touched[field]) {
        return;
      }
      updateState({
        ...state,
        touched: { ...state.touched, [field]: true },
      });
    },
    restoreDraft() {
      if (!state.isRestoringDraft || restoreInFlight) {
        return;
      }
      restoreInFlight = true;
      const restoreEpoch = epoch;
      void flush().finally(() => {
        if (restoreEpoch !== epoch) {
          return;
        }
        restoreInFlight = false;
        if (state.isRestoringDraft) {
          updateState({ ...state, isRestoringDraft: false });
        }
      });
    },
    retryNow() {
      cancelDebounce();
      void flush();
    },
    dispose() {
      cancelDebounce();
      // Advance epoch so any in-flight save or restore settling after unmount is ignored.
      epoch += 1;
      inFlight = false;
      restoreInFlight = false;
    },
  };
}
