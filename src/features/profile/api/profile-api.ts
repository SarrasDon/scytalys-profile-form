import type { PartialUpdate, Profile } from '../../../types/profile';

export const profileKeys = {
  all: ['profile'] as const,
  detail: () => [...profileKeys.all, 'detail'] as const,
};

export async function fetchProfile(): Promise<Profile> {
  const response = await fetch('/api/profile', {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw new Error(`Failed to load profile (${response.status}).`);
  }

  return (await response.json()) as Profile;
}

export async function patchProfile(
  patch: PartialUpdate,
  signal?: AbortSignal,
): Promise<Profile> {
  const init: RequestInit = {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(patch),
  };
  if (signal !== undefined) {
    init.signal = signal;
  }

  const response = await fetch('/api/profile', init);

  if (signal?.aborted) {
    throw new DOMException('Request aborted', 'AbortError');
  }

  if (!response.ok) {
    throw new Error(`Failed to save profile (${response.status}).`);
  }

  return (await response.json()) as Profile;
}
