import { createLocalStorageDraftStorage } from './model/profile-sync';

export { ProfileEditor } from './components/profile-editor';
export type { FieldRevisions, PartialUpdate, Profile, ProfileField, Skill } from '../../types/profile';

export function clearProfileDraft(): void {
  createLocalStorageDraftStorage().clear();
}
