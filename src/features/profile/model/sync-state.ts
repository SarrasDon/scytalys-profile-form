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

export interface SyncState {
  readonly overrides: PartialUpdate;
  readonly editRevisions: FieldRevisions;
  readonly savedRevisions: FieldRevisions;
}

export interface PartialUpdateResult {
  readonly patch: PartialUpdate;
  readonly sentRevisions: Partial<FieldRevisions>;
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

export function createSyncState(initialDraft: PartialUpdate = {}): SyncState {
  const editRevisions = createZeroRevisions();
  for (const field of PROFILE_FIELDS) {
    if (field in initialDraft) {
      editRevisions[field] = 1;
    }
  }
  return {
    overrides: { ...initialDraft },
    editRevisions,
    savedRevisions: createZeroRevisions(),
  };
}

export function mergeProfile(serverProfile: Profile, overrides: PartialUpdate): Profile {
  return { ...serverProfile, ...overrides };
}

export function recordFieldEdit<K extends ProfileField>(
  state: SyncState,
  field: K,
  value: Profile[K],
  serverProfile: Profile,
  isSaving: boolean,
): SyncState {
  const editRevisions: FieldRevisions = {
    ...state.editRevisions,
    [field]: state.editRevisions[field] + 1,
  };

  const overrides: PartialUpdate = { ...state.overrides };
  if (!isSaving && areFieldValuesEqual(field, value, serverProfile[field])) {
    delete overrides[field];
  } else {
    overrides[field] = value;
  }

  return { ...state, overrides, editRevisions };
}

export function buildPartialUpdate(
  state: SyncState,
  serverProfile: Profile,
  referenceDate?: Date,
): PartialUpdateResult {
  const current = mergeProfile(serverProfile, state.overrides);
  const patch: PartialUpdate = {};
  const sentRevisions: Partial<FieldRevisions> = {};

  for (const field of PROFILE_FIELDS) {
    const editRev = state.editRevisions[field];
    if (editRev <= state.savedRevisions[field]) {
      continue;
    }

    const value = current[field];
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

export function commitSavedPatch(
  state: SyncState,
  sentRevisions: Partial<FieldRevisions>,
): SyncState {
  const savedRevisions: FieldRevisions = { ...state.savedRevisions };
  for (const field of PROFILE_FIELDS) {
    const sent = sentRevisions[field];
    if (sent !== undefined && sent > savedRevisions[field]) {
      savedRevisions[field] = sent;
    }
  }

  // Keep local overrides for any field edited again while this request was in flight.
  const overrides = filterOverrides(
    state.overrides,
    (field) => state.editRevisions[field] > savedRevisions[field],
  );

  return { ...state, overrides, savedRevisions };
}

export function pruneMatchingOverrides(state: SyncState, serverProfile: Profile): SyncState {
  const overrides = filterOverrides(
    state.overrides,
    (field, value) => !areFieldValuesEqual(field, value, serverProfile[field]),
  );

  if (Object.keys(overrides).length === Object.keys(state.overrides).length) {
    return state;
  }

  return { ...state, overrides };
}
