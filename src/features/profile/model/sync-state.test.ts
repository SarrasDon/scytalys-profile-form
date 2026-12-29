import { describe, expect, test } from 'vitest';
import { EMPTY_PROFILE, type Profile } from '../../../types/profile';
import {
  buildPartialUpdate,
  confirmSavedRevisions,
  createZeroFieldRevisions,
  pruneConfirmedOverrides,
} from './sync-state';

describe('Partial Update and Field Revision rules', () => {
  test('includes only changed valid fields and skips invalid fields', () => {
    const serverProfile: Profile = { ...EMPTY_PROFILE };
    const current: Profile = {
      ...EMPTY_PROFILE,
      fullName: 'Ada Lovelace',
      email: 'not-an-email',
      newsletterOptIn: true,
    };
    const editRevisions = {
      ...createZeroFieldRevisions(),
      fullName: 1,
      email: 1,
      newsletterOptIn: 1,
    };
    const savedRevisions = createZeroFieldRevisions();

    const { patch, sentRevisions } = buildPartialUpdate({
      current,
      serverProfile,
      editRevisions,
      savedRevisions,
    });

    expect(patch).toEqual({
      fullName: 'Ada Lovelace',
      newsletterOptIn: true,
    });
    expect(sentRevisions).toEqual({
      fullName: 1,
      newsletterOptIn: 1,
    });
  });

  test('keeps a field unsaved when a newer edit occurs before the response arrives', () => {
    const editRevisions = {
      ...createZeroFieldRevisions(),
      fullName: 2,
    };
    const savedRevisions = confirmSavedRevisions(createZeroFieldRevisions(), {
      fullName: 1,
    });

    expect(savedRevisions.fullName).toBe(1);

    const next = buildPartialUpdate({
      current: { ...EMPTY_PROFILE, fullName: 'Ada Lovelace' },
      serverProfile: { ...EMPTY_PROFILE, fullName: 'Ada' },
      editRevisions,
      savedRevisions,
    });

    expect(next.patch).toEqual({ fullName: 'Ada Lovelace' });
    expect(next.sentRevisions).toEqual({ fullName: 2 });
  });

  test('keeps newer local overrides and prunes confirmed overrides after a save response', () => {
    const overrides = {
      fullName: 'Ada Lovelace',
      country: 'GB',
    };
    const editRevisions = {
      ...createZeroFieldRevisions(),
      fullName: 2,
      country: 1,
    };
    const savedRevisions = {
      ...createZeroFieldRevisions(),
      fullName: 1,
      country: 1,
    };

    expect(pruneConfirmedOverrides(overrides, editRevisions, savedRevisions)).toEqual({
      fullName: 'Ada Lovelace',
    });
  });

  test('sends the complete ordered skills array when skills change', () => {
    const skills = [
      { id: 's2', label: 'TypeScript' },
      { id: 's1', label: 'React' },
    ];
    const editRevisions = {
      ...createZeroFieldRevisions(),
      skills: 1,
    };

    const { patch } = buildPartialUpdate({
      current: { ...EMPTY_PROFILE, skills },
      serverProfile: {
        ...EMPTY_PROFILE,
        skills: [
          { id: 's1', label: 'React' },
          { id: 's2', label: 'TypeScript' },
        ],
      },
      editRevisions,
      savedRevisions: createZeroFieldRevisions(),
    });

    expect(patch).toEqual({ skills });
  });
});
