import type { PartialUpdate } from '../../../types/profile';

export const DRAFT_STORAGE_KEY = 'scytalys:client-draft:profile';

export function readDraft(): PartialUpdate | null {
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return null;
    }
    return parsed as PartialUpdate;
  } catch {
    return null;
  }
}

export function writeDraft(draft: PartialUpdate): void {
  try {
    if (Object.keys(draft).length === 0) {
      window.localStorage.removeItem(DRAFT_STORAGE_KEY);
      return;
    }
    window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // Ignore storage quota or private-mode errors so editing stays unblocked.
  }
}

export function clearDraft(): void {
  try {
    window.localStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage errors so editing stays unblocked.
  }
}
