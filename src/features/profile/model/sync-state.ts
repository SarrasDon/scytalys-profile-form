import {
  PROFILE_FIELDS,
  type FieldRevisions,
  type PartialUpdate,
  type Profile,
  type ProfileField,
  type Skill,
} from '../../../types/profile';
import { validateProfileField } from './validation';

export function createZeroFieldRevisions(): FieldRevisions {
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

function areSkillsEqual(a: readonly Skill[], b: readonly Skill[]): boolean {
  if (a.length !== b.length) {
    return false;
  }
  return a.every((skill, index) => {
    const other = b[index];
    return other !== undefined && skill.id === other.id && skill.label === other.label;
  });
}

export function areProfileFieldValuesEqual<K extends ProfileField>(
  field: K,
  a: Profile[K],
  b: Profile[K],
): boolean {
  if (field === 'skills') {
    return areSkillsEqual(a as Skill[], b as Skill[]);
  }
  return a === b;
}

export interface PartialUpdateResult {
  readonly patch: PartialUpdate;
  readonly sentRevisions: Partial<FieldRevisions>;
}

export function buildPartialUpdate(params: {
  current: Profile;
  serverProfile: Profile;
  editRevisions: FieldRevisions;
  savedRevisions: FieldRevisions;
  referenceDate?: Date;
}): PartialUpdateResult {
  const { current, serverProfile, editRevisions, savedRevisions, referenceDate } = params;
  const patch: PartialUpdate = {};
  const sentRevisions: Partial<FieldRevisions> = {};

  for (const field of PROFILE_FIELDS) {
    const editRev = editRevisions[field];
    const savedRev = savedRevisions[field];
    if (editRev <= savedRev) {
      continue;
    }

    const value = current[field];
    if (areProfileFieldValuesEqual(field, value, serverProfile[field])) {
      continue;
    }

    if (validateProfileField(field, value, referenceDate) !== null) {
      continue;
    }

    assignProfileField(patch, field, value);
    sentRevisions[field] = editRev;
  }

  return { patch, sentRevisions };
}

function assignProfileField<K extends ProfileField>(
  target: Partial<Profile>,
  field: K,
  value: Profile[K],
): void {
  target[field] = value;
}

export function applyProfileOverrides(
  serverProfile: Profile,
  overrides: PartialUpdate,
): Profile {
  const merged: Profile = { ...serverProfile };
  for (const field of PROFILE_FIELDS) {
    if (field in overrides) {
      const value = overrides[field];
      if (value !== undefined) {
        assignProfileField(merged, field, value as Profile[typeof field]);
      }
    }
  }
  return merged;
}

export function confirmSavedRevisions(
  savedRevisions: FieldRevisions,
  sentRevisions: Partial<FieldRevisions>,
): FieldRevisions {
  const next: FieldRevisions = { ...savedRevisions };
  for (const field of PROFILE_FIELDS) {
    const sent = sentRevisions[field];
    if (sent !== undefined && sent > next[field]) {
      next[field] = sent;
    }
  }
  return next;
}

export function pruneConfirmedOverrides(
  overrides: PartialUpdate,
  editRevisions: FieldRevisions,
  savedRevisions: FieldRevisions,
): PartialUpdate {
  const remaining: PartialUpdate = {};
  for (const field of PROFILE_FIELDS) {
    if (editRevisions[field] > savedRevisions[field] && field in overrides) {
      const value = overrides[field];
      if (value !== undefined) {
        assignProfileField(remaining, field, value as Profile[typeof field]);
      }
    }
  }
  return remaining;
}

export function pruneMatchingOverrides(
  overrides: PartialUpdate,
  serverProfile: Profile,
): PartialUpdate {
  const remaining: PartialUpdate = {};
  for (const field of PROFILE_FIELDS) {
    if (field in overrides) {
      const value = overrides[field];
      if (
        value !== undefined &&
        !areProfileFieldValuesEqual(field, value as Profile[typeof field], serverProfile[field])
      ) {
        assignProfileField(remaining, field, value as Profile[typeof field]);
      }
    }
  }
  return remaining;
}
