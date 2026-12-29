import { describe, expect, test } from 'vitest';
import { EMPTY_PROFILE, type Profile } from '../../../types/profile';
import {
  buildPartialUpdate,
  commitSavedPatch,
  createSyncState,
  pruneMatchingOverrides,
  recordFieldEdit,
} from './sync-state';

describe('Partial Update and Field Revision rules', () => {
  test('includes only changed valid fields and skips invalid fields', () => {
    const serverProfile: Profile = { ...EMPTY_PROFILE };
    let state = createSyncState();
    state = recordFieldEdit(state, 'fullName', 'Ada Lovelace', serverProfile, false);
    state = recordFieldEdit(state, 'email', 'not-an-email', serverProfile, false);
    state = recordFieldEdit(state, 'newsletterOptIn', true, serverProfile, false);

    const { patch, sentRevisions } = buildPartialUpdate(state, serverProfile);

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
    const initialServer: Profile = { ...EMPTY_PROFILE };
    let state = createSyncState();
    state = recordFieldEdit(state, 'fullName', 'Ada', initialServer, false);
    state = recordFieldEdit(state, 'country', 'GB', initialServer, false);

    const first = buildPartialUpdate(state, initialServer);
    state = recordFieldEdit(state, 'fullName', 'Ada Lovelace', initialServer, true);

    const afterFirstSave = commitSavedPatch(state, first.sentRevisions);

    expect(afterFirstSave.overrides).toEqual({ fullName: 'Ada Lovelace' });

    const second = buildPartialUpdate(afterFirstSave, {
      ...initialServer,
      fullName: 'Ada',
      country: 'GB',
    });

    expect(second.patch).toEqual({ fullName: 'Ada Lovelace' });
    expect(second.sentRevisions).toEqual({ fullName: 2 });
  });

  test('prunes overrides that already match the server profile', () => {
    const serverProfile: Profile = { ...EMPTY_PROFILE, fullName: 'Ada Lovelace' };
    const state = createSyncState({ fullName: 'Ada Lovelace', email: 'not-an-email' });

    const pruned = pruneMatchingOverrides(state, serverProfile);

    expect(pruned.overrides).toEqual({ email: 'not-an-email' });
  });

  test('sends the complete ordered skills array when skills change', () => {
    const serverProfile: Profile = {
      ...EMPTY_PROFILE,
      skills: [
        { id: 's1', label: 'React' },
        { id: 's2', label: 'TypeScript' },
      ],
    };
    const reordered = [
      { id: 's2', label: 'TypeScript' },
      { id: 's1', label: 'React' },
    ];
    const state = recordFieldEdit(createSyncState(), 'skills', reordered, serverProfile, false);

    const { patch } = buildPartialUpdate(state, serverProfile);

    expect(patch).toEqual({ skills: reordered });
  });
});
