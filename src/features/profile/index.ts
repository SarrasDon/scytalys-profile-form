import { DRAFT_STORAGE_KEY } from './model/sync-state';

export { ProfileEditor } from './components/profile-editor';
export type { FieldRevisions, PartialUpdate, Profile, ProfileField, Skill } from '../../types/profile';

export function clearProfileDraft(): void {
  try {
    window.localStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage errors in restricted browser contexts.
  }
}
