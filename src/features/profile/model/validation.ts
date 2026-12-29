import type { Profile, ProfileField, Skill } from '../../../types/profile';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_ALLOWED_PATTERN = /^\+?[\d\s().-]+$/;
const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
export const MAX_BIO_LENGTH = 500;
const MIN_AGE_YEARS = 18;

function isAtLeastAge(isoDate: string, minAge: number, referenceDate: Date): boolean | null {
  const match = ISO_DATE_PATTERN.exec(isoDate);
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(Date.UTC(year, month - 1, day));

  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    return null;
  }

  const cutoffYear = referenceDate.getFullYear() - minAge;
  const cutoffMonth = referenceDate.getMonth() + 1;
  const cutoffDay = referenceDate.getDate();

  if (year < cutoffYear) {
    return true;
  }
  if (year > cutoffYear) {
    return false;
  }
  if (month < cutoffMonth) {
    return true;
  }
  if (month > cutoffMonth) {
    return false;
  }
  return day <= cutoffDay;
}

export function validateProfileField<K extends ProfileField>(
  field: K,
  value: Profile[K],
  referenceDate: Date = new Date(),
): string | null {
  switch (field) {
    case 'fullName': {
      const trimmed = (value as string).trim();
      if (trimmed.length === 0) {
        return 'Full name is required.';
      }
      if (trimmed.length < 2) {
        return 'Full name must be at least 2 characters.';
      }
      return null;
    }
    case 'email': {
      const trimmed = (value as string).trim();
      if (trimmed.length === 0) {
        return 'Email is required.';
      }
      if (!EMAIL_PATTERN.test(trimmed)) {
        return 'Enter a valid email address.';
      }
      return null;
    }
    case 'phone': {
      const trimmed = (value as string).trim();
      if (trimmed.length === 0) {
        return null;
      }
      const digits = trimmed.replace(/\D/g, '');
      if (!PHONE_ALLOWED_PATTERN.test(trimmed) || digits.length < 7 || digits.length > 15) {
        return 'Enter a valid phone number.';
      }
      return null;
    }
    case 'country': {
      const trimmed = (value as string).trim();
      return trimmed.length === 0 ? 'Country is required.' : null;
    }
    case 'bio': {
      const text = value as string;
      return text.length > MAX_BIO_LENGTH
        ? `Bio must be ${MAX_BIO_LENGTH} characters or fewer.`
        : null;
    }
    case 'dateOfBirth': {
      const trimmed = (value as string).trim();
      if (trimmed.length === 0) {
        return 'Date of birth is required.';
      }
      const ageCheck = isAtLeastAge(trimmed, MIN_AGE_YEARS, referenceDate);
      if (ageCheck === null) {
        return 'Enter a valid date of birth.';
      }
      if (!ageCheck) {
        return `You must be at least ${MIN_AGE_YEARS} years old.`;
      }
      return null;
    }
    case 'newsletterOptIn':
    case 'skills':
      return null;
  }
}

export function validateSkillLabel(label: string, existingSkills: readonly Skill[]): string | null {
  const trimmed = label.trim();
  if (trimmed.length === 0) {
    return 'Enter a skill name.';
  }
  const normalized = trimmed.toLowerCase();
  const isDuplicate = existingSkills.some((skill) => skill.label.trim().toLowerCase() === normalized);
  return isDuplicate ? 'Skill already added.' : null;
}
