import {
  PROFILE_FIELDS,
  type FieldRevisions,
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
  readonly overrides: PartialUpdate;
  readonly editRevisions: FieldRevisions;
  readonly savedRevisions: FieldRevisions;
  readonly failedRevisions: FieldRevisions;
  readonly touched: Partial<Record<ProfileField, boolean>>;
  readonly saveState: SaveState;
  readonly isRestoringDraft: boolean;
}

export interface ProfileView {
  readonly profile: Profile;
  readonly fieldErrors: Partial<Record<ProfileField, string>>;
  readonly fieldSaveStatus: Partial<Record<ProfileField, FieldSaveStatus>>;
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
  getSnapshot(): ProfileSyncSnapshot;
  subscribe(listener: () => void): () => void;
  editField<K extends ProfileField>(field: K, value: Profile[K]): void;
  blurField(field: ProfileField): void;
  restoreDraft(): void;
  retryNow(): void;
  dispose(): void;
}

function isSkill(value: unknown): value is Skill {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const record = value as Record<string, unknown>;
  return typeof record.id === 'string' && typeof record.label === 'string';
}

function sanitizeDraft(raw: unknown): PartialUpdate {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return {};
  }

  const record = raw as Record<string, unknown>;
  const sanitized: PartialUpdate = {};

  for (const field of PROFILE_FIELDS) {
    if (!(field in record)) {
      continue;
    }
    const value = record[field];
    if (field === 'newsletterOptIn') {
      if (typeof value === 'boolean') {
        sanitized.newsletterOptIn = value;
      }
    } else if (field === 'skills') {
      if (Array.isArray(value) && value.every(isSkill)) {
        sanitized.skills = value.map((skill) => ({ id: skill.id, label: skill.label }));
      }
    } else if (typeof value === 'string') {
      sanitized[field] = value;
    }
  }

  return sanitized;
}

export function createLocalStorageDraftStorage(): DraftStorage {
  return {
    load(): PartialUpdate {
      try {
        const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
        if (raw === null) {
          return {};
        }
        return sanitizeDraft(JSON.parse(raw) as unknown);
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

export function selectProfileView(
  snapshot: ProfileSyncSnapshot,
  serverProfile: Profile,
  referenceDate?: Date,
): ProfileView {
  const profile: Profile = { ...serverProfile };
  const fieldErrors: Partial<Record<ProfileField, string>> = {};
  const fieldSaveStatus: Partial<Record<ProfileField, FieldSaveStatus>> = {};

  for (const field of PROFILE_FIELDS) {
    const hasOverride = field in snapshot.overrides && snapshot.overrides[field] !== undefined;
    const value = hasOverride
      ? (snapshot.overrides[field] as Profile[typeof field])
      : serverProfile[field];
    setField(profile, field, value);

    const needsValidation = Boolean(snapshot.touched[field]) || hasOverride;
    const error = needsValidation ? validateProfileField(field, value, referenceDate) : null;

    if (snapshot.touched[field] && error !== null) {
      fieldErrors[field] = error;
    }

    if (hasOverride && error === null) {
      const editRev = snapshot.editRevisions[field];
      const failedRev = snapshot.failedRevisions[field];
      fieldSaveStatus[field] = failedRev > 0 && failedRev === editRev ? 'error' : 'unsaved';
    }
  }

  return { profile, fieldErrors, fieldSaveStatus };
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

  let snapshot: ProfileSyncSnapshot = {
    overrides: initialOverrides,
    editRevisions: initialEditRevisions,
    savedRevisions: createZeroRevisions(),
    failedRevisions: createZeroRevisions(),
    touched: getInvalidDraftFields(initialOverrides, getReferenceDate?.()),
    saveState: { status: 'idle' },
    isRestoringDraft: Object.keys(initialOverrides).length > 0,
  };

  const listeners = new Set<() => void>();
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  let inFlight = false;
  let restoreInFlight = false;
  let epoch = 0;

  function emit(): void {
    for (const listener of listeners) {
      listener();
    }
  }

  function updateSnapshot(next: ProfileSyncSnapshot): void {
    snapshot = next;
    emit();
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
    state: Pick<ProfileSyncSnapshot, 'overrides' | 'editRevisions' | 'savedRevisions'>,
    serverProfile: Profile,
  ): {
    patch: PartialUpdate;
    sentRevisions: Partial<FieldRevisions>;
  } {
    const patch: PartialUpdate = {};
    const sentRevisions: Partial<FieldRevisions> = {};
    const referenceDate = getReferenceDate?.();

    for (const field of PROFILE_FIELDS) {
      const editRev = state.editRevisions[field];
      if (editRev <= state.savedRevisions[field]) {
        continue;
      }

      const value =
        field in state.overrides && state.overrides[field] !== undefined
          ? (state.overrides[field] as Profile[typeof field])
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

    const serverProfile = getServerProfile();
    const { patch, sentRevisions } = buildPatch(snapshot, serverProfile);

    if (Object.keys(patch).length === 0) {
      const pruned = pruneMatchingOverrides(snapshot.overrides, serverProfile);
      const changedOverrides = Object.keys(pruned).length !== Object.keys(snapshot.overrides).length;
      if (changedOverrides) {
        persistOverrides(pruned);
      }
      const hasDrafts = Object.keys(pruned).length > 0;
      const nextSaveState: SaveState =
        !hasDrafts || snapshot.saveState.status === 'error'
          ? { status: 'idle' }
          : snapshot.saveState.status === 'saving'
            ? { status: 'saved' }
            : snapshot.saveState;
      if (changedOverrides || nextSaveState !== snapshot.saveState) {
        updateSnapshot({ ...snapshot, overrides: pruned, saveState: nextSaveState });
      }
      return;
    }

    inFlight = true;
    const requestEpoch = epoch;
    updateSnapshot({ ...snapshot, saveState: { status: 'saving' } });

    try {
      const updated = await savePatch(patch, {
        onRetry: (retryAttempt) => {
          if (requestEpoch !== epoch) {
            return;
          }
          updateSnapshot({ ...snapshot, saveState: { status: 'retrying', retryAttempt } });
        },
      });
      if (requestEpoch !== epoch) {
        return;
      }
      inFlight = false;

      const savedRevisions: FieldRevisions = { ...snapshot.savedRevisions };
      const failedRevisions: FieldRevisions = { ...snapshot.failedRevisions };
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
        snapshot.overrides,
        (field, value) =>
          snapshot.editRevisions[field] > savedRevisions[field] &&
          !areFieldValuesEqual(field, value, updated[field]),
      );
      persistOverrides(overrides);

      snapshot = {
        ...snapshot,
        overrides,
        savedRevisions,
        failedRevisions,
      };

      const hasMoreValid = Object.keys(buildPatch(snapshot, updated).patch).length > 0;
      if (hasMoreValid) {
        cancelDebounce();
        emit();
        void flush();
      } else {
        updateSnapshot({ ...snapshot, saveState: { status: 'saved' } });
      }
    } catch {
      if (requestEpoch !== epoch) {
        return;
      }
      inFlight = false;

      const latestServerProfile = getServerProfile();
      const overrides = pruneMatchingOverrides(snapshot.overrides, latestServerProfile);
      if (Object.keys(overrides).length !== Object.keys(snapshot.overrides).length) {
        persistOverrides(overrides);
      }

      const failedRevisions: FieldRevisions = { ...snapshot.failedRevisions };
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
              editRevisions: snapshot.editRevisions,
              savedRevisions: snapshot.savedRevisions,
            },
            latestServerProfile,
          ).patch,
        ).length > 0;

      updateSnapshot({
        ...snapshot,
        overrides,
        failedRevisions,
        saveState: hasPendingValid ? { status: 'error' } : { status: 'idle' },
      });
    }
  }

  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    editField(field, value) {
      const serverProfile = getServerProfile();
      const editRevisions: FieldRevisions = {
        ...snapshot.editRevisions,
        [field]: snapshot.editRevisions[field] + 1,
      };
      const overrides: PartialUpdate = { ...snapshot.overrides };
      const failedRevisions: FieldRevisions = { ...snapshot.failedRevisions };
      if (!inFlight && areFieldValuesEqual(field, value, serverProfile[field])) {
        delete overrides[field];
        failedRevisions[field] = 0;
      } else {
        overrides[field] = value;
      }
      persistOverrides(overrides);
      const touched =
        field === 'dateOfBirth' && !snapshot.touched.dateOfBirth
          ? { ...snapshot.touched, dateOfBirth: true }
          : snapshot.touched;
      const saveState: SaveState =
        snapshot.saveState.status === 'error' &&
        Object.keys(
          buildPatch(
            { overrides, editRevisions, savedRevisions: snapshot.savedRevisions },
            serverProfile,
          ).patch,
        ).length === 0
          ? { status: 'idle' }
          : snapshot.saveState;
      updateSnapshot({ ...snapshot, overrides, editRevisions, failedRevisions, touched, saveState });

      cancelDebounce();
      const delayMs = TEXT_FIELDS.has(field) ? TEXT_DEBOUNCE_MS : DISCRETE_DEBOUNCE_MS;
      debounceTimer = setTimeout(() => {
        debounceTimer = null;
        void flush();
      }, delayMs);
    },
    blurField(field) {
      if (snapshot.touched[field]) {
        return;
      }
      updateSnapshot({
        ...snapshot,
        touched: { ...snapshot.touched, [field]: true },
      });
    },
    restoreDraft() {
      if (!snapshot.isRestoringDraft || restoreInFlight) {
        return;
      }
      restoreInFlight = true;
      const restoreEpoch = epoch;
      void flush().finally(() => {
        if (restoreEpoch !== epoch) {
          return;
        }
        restoreInFlight = false;
        if (snapshot.isRestoringDraft) {
          updateSnapshot({ ...snapshot, isRestoringDraft: false });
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
