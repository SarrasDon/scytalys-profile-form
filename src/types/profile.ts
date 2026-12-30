export interface Skill {
  readonly id: string;
  readonly label: string;
}

export interface Profile {
  fullName: string;
  email: string;
  phone: string;
  country: string;
  bio: string;
  dateOfBirth: string;
  newsletterOptIn: boolean;
  skills: Skill[];
}

export type ProfileField = keyof Profile;

export type PartialUpdate = Partial<Profile>;

export const PROFILE_FIELDS: readonly ProfileField[] = [
  'fullName',
  'email',
  'phone',
  'country',
  'bio',
  'dateOfBirth',
  'newsletterOptIn',
  'skills',
] as const;

export const EMPTY_PROFILE: Profile = {
  fullName: '',
  email: '',
  phone: '',
  country: '',
  bio: '',
  dateOfBirth: '',
  newsletterOptIn: false,
  skills: [],
};

function isSkill(value: unknown): value is Skill {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const record = value as Record<string, unknown>;
  return typeof record.id === 'string' && typeof record.label === 'string';
}

function isValidSkillList(value: unknown): value is Skill[] {
  if (!Array.isArray(value)) {
    return false;
  }
  const seenIds = new Set<string>();
  for (const item of value) {
    if (!isSkill(item) || seenIds.has(item.id)) {
      return false;
    }
    seenIds.add(item.id);
  }
  return true;
}

export function sanitizePartialUpdate(raw: unknown): PartialUpdate {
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
      if (isValidSkillList(value)) {
        sanitized.skills = value.map((skill) => ({ id: skill.id, label: skill.label }));
      }
    } else if (typeof value === 'string') {
      sanitized[field] = value;
    }
  }

  return sanitized;
}

export function sanitizeProfile(raw: unknown): Profile {
  const sanitized = sanitizePartialUpdate(raw);
  return {
    ...EMPTY_PROFILE,
    ...sanitized,
    skills: sanitized.skills ?? [],
  };
}

export const COUNTRIES: readonly { readonly code: string; readonly name: string }[] = [
  { code: 'AU', name: 'Australia' },
  { code: 'CA', name: 'Canada' },
  { code: 'FR', name: 'France' },
  { code: 'DE', name: 'Germany' },
  { code: 'GR', name: 'Greece' },
  { code: 'IT', name: 'Italy' },
  { code: 'NL', name: 'Netherlands' },
  { code: 'ES', name: 'Spain' },
  { code: 'GB', name: 'United Kingdom' },
  { code: 'US', name: 'United States' },
] as const;
