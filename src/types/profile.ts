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

export type FieldRevisions = Record<ProfileField, number>;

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
