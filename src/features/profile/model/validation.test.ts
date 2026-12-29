import { describe, expect, test } from 'vitest';
import { validateProfileField, validateSkillLabel } from './validation';

const REFERENCE_DATE = new Date(2026, 5, 15);

describe('validateProfileField', () => {
  test('requires fullName to have at least 2 non-space characters', () => {
    expect(validateProfileField('fullName', '')).toBe('Full name is required.');
    expect(validateProfileField('fullName', ' A ')).toBe(
      'Full name must be at least 2 characters.',
    );
    expect(validateProfileField('fullName', 'Al')).toBeNull();
  });

  test('requires email in a valid format', () => {
    expect(validateProfileField('email', '')).toBe('Email is required.');
    expect(validateProfileField('email', 'not-an-email')).toBe(
      'Enter a valid email address.',
    );
    expect(validateProfileField('email', 'ada@example.com')).toBeNull();
  });

  test('allows empty phone and validates format when provided', () => {
    expect(validateProfileField('phone', '')).toBeNull();
    expect(validateProfileField('phone', '   ')).toBeNull();
    expect(validateProfileField('phone', '123')).toBe(
      'Enter a valid phone number.',
    );
    expect(validateProfileField('phone', 'abc-def-ghij')).toBe(
      'Enter a valid phone number.',
    );
    expect(validateProfileField('phone', '+30 210 964 7756')).toBeNull();
  });

  test('requires country to be selected', () => {
    expect(validateProfileField('country', '')).toBe('Country is required.');
    expect(validateProfileField('country', 'GR')).toBeNull();
  });

  test('allows empty bio and limits length to 500 characters', () => {
    expect(validateProfileField('bio', '')).toBeNull();
    expect(validateProfileField('bio', 'a'.repeat(500))).toBeNull();
    expect(validateProfileField('bio', 'a'.repeat(501))).toBe(
      'Bio must be 500 characters or fewer.',
    );
  });

  test('requires dateOfBirth and enforces minimum age of 18', () => {
    expect(validateProfileField('dateOfBirth', '', REFERENCE_DATE)).toBe(
      'Date of birth is required.',
    );
    expect(
      validateProfileField('dateOfBirth', '2008-06-16', REFERENCE_DATE),
    ).toBe('You must be at least 18 years old.');
    expect(
      validateProfileField('dateOfBirth', '2008-06-15', REFERENCE_DATE),
    ).toBeNull();
    expect(
      validateProfileField('dateOfBirth', '1990-01-10', REFERENCE_DATE),
    ).toBeNull();
  });

  test('accepts any boolean for newsletterOptIn', () => {
    expect(validateProfileField('newsletterOptIn', false)).toBeNull();
    expect(validateProfileField('newsletterOptIn', true)).toBeNull();
  });
});

describe('validateSkillLabel', () => {
  test('rejects blank and case-insensitive duplicate skill labels', () => {
    const existing = [{ id: 's1', label: 'TypeScript' }];

    expect(validateSkillLabel('   ', existing)).toBe('Enter a skill name.');
    expect(validateSkillLabel('typescript', existing)).toBe(
      'Skill already added.',
    );
    expect(validateSkillLabel('React', existing)).toBeNull();
  });
});
