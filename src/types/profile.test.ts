import { describe, expect, test } from 'vitest';
import { EMPTY_PROFILE, sanitizePartialUpdate, sanitizeProfile } from './profile';

describe('sanitizePartialUpdate', () => {
  test('returns an empty object for non-object values', () => {
    for (const raw of [null, undefined, [], 'hello', 42, true]) {
      expect(sanitizePartialUpdate(raw)).toEqual({});
    }
  });

  test('keeps valid fields, drops unknown keys and wrong types, and copies valid skills', () => {
    const inputSkills = [{ id: 's1', label: 'COBOL', extra: 'ignore-me' }];

    expect(
      sanitizePartialUpdate({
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
    ).toEqual({
      fullName: 'Grace Hopper',
    });

    const sanitized = sanitizePartialUpdate({
      email: 'grace@example.com',
      newsletterOptIn: true,
      skills: inputSkills,
    });

    expect(sanitized).toEqual({
      email: 'grace@example.com',
      newsletterOptIn: true,
      skills: [{ id: 's1', label: 'COBOL' }],
    });
    expect(sanitized.skills).not.toBe(inputSkills);
  });

  test('drops skills when any entry is null, an array, missing string id or label, or repeats a skill id', () => {
    expect(sanitizePartialUpdate({ skills: 'TypeScript' })).toEqual({});
    expect(sanitizePartialUpdate({ skills: [null] })).toEqual({});
    expect(sanitizePartialUpdate({ skills: [[]] })).toEqual({});
    expect(sanitizePartialUpdate({ skills: [{ id: 's1' }] })).toEqual({});
    expect(sanitizePartialUpdate({ skills: [{ label: 'React' }] })).toEqual({});
    expect(
      sanitizePartialUpdate({
        skills: [
          { id: 'dup', label: 'React' },
          { id: 'dup', label: 'TypeScript' },
        ],
      }),
    ).toEqual({});
    expect(
      sanitizeProfile({
        skills: [
          { id: 'dup', label: 'React' },
          { id: 'dup', label: 'TypeScript' },
        ],
      }).skills,
    ).toEqual([]);
  });
});

describe('sanitizeProfile', () => {
  test('returns an empty Profile with a fresh skills array for non-objects', () => {
    const sanitized = sanitizeProfile(null);
    expect(sanitized).toEqual(EMPTY_PROFILE);
    expect(sanitized.skills).not.toBe(EMPTY_PROFILE.skills);
  });

  test('merges valid fields onto EMPTY_PROFILE and falls back to defaults for invalid fields', () => {
    const inputSkills = [{ id: 's1', label: 'TypeScript' }];
    const sanitized = sanitizeProfile({
      fullName: 'Ada Lovelace',
      email: 999,
      newsletterOptIn: true,
      skills: inputSkills,
      extra: 'ignored',
    });

    expect(sanitized).toEqual({
      ...EMPTY_PROFILE,
      fullName: 'Ada Lovelace',
      newsletterOptIn: true,
      skills: [{ id: 's1', label: 'TypeScript' }],
    });
    expect(sanitized.skills).not.toBe(inputSkills);
  });
});
