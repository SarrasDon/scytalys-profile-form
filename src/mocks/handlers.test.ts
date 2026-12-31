import { describe, expect, test } from 'vitest';
import { EMPTY_PROFILE } from '../types/profile';
import { MOCK_SERVER_PROFILE_KEY, setNetworkSimulatorConfig } from './db';

describe('Simulated Server HTTP handlers (/api/profile)', () => {
  test('GET returns the empty default Profile on first visit or corrupt localStorage, and returns persisted fields after PATCH', async () => {
    const emptyResponse = await fetch('/api/profile');
    expect(emptyResponse.status).toBe(200);
    expect(await emptyResponse.json()).toEqual(EMPTY_PROFILE);

    window.localStorage.setItem(MOCK_SERVER_PROFILE_KEY, '{corrupt json');
    expect(await (await fetch('/api/profile')).json()).toEqual(EMPTY_PROFILE);

    const patchResponse = await fetch('/api/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fullName: 'Ada Lovelace', country: 'GB' }),
    });
    expect(patchResponse.status).toBe(200);

    const persistedResponse = await fetch('/api/profile');
    expect(persistedResponse.status).toBe(200);
    expect(await persistedResponse.json()).toEqual({
      ...EMPTY_PROFILE,
      fullName: 'Ada Lovelace',
      country: 'GB',
    });
  });

  test('PATCH merges partial updates and replaces the Skill List as a whole ordered array', async () => {
    const first = await fetch('/api/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Ada Lovelace',
        skills: [
          { id: 's1', label: 'React' },
          { id: 's2', label: 'TypeScript' },
        ],
      }),
    });
    expect(await first.json()).toEqual({
      ...EMPTY_PROFILE,
      fullName: 'Ada Lovelace',
      skills: [
        { id: 's1', label: 'React' },
        { id: 's2', label: 'TypeScript' },
      ],
    });

    const second = await fetch('/api/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        bio: 'Mathematician',
        skills: [{ id: 's2', label: 'TypeScript' }],
      }),
    });
    expect(await second.json()).toEqual({
      ...EMPTY_PROFILE,
      fullName: 'Ada Lovelace',
      bio: 'Mathematician',
      skills: [{ id: 's2', label: 'TypeScript' }],
    });
  });

  test('PATCH rejects invalid JSON with 400 even under forceFailure', async () => {
    const badJsonResponse = await fetch('/api/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: '{not valid json',
    });
    expect(badJsonResponse.status).toBe(400);

    setNetworkSimulatorConfig({ forceFailure: true });
    const badJsonWhileFailingResponse = await fetch('/api/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: '{not valid json',
    });
    expect(badJsonWhileFailingResponse.status).toBe(400);
    setNetworkSimulatorConfig({ forceFailure: false });
  });

  test('PATCH returns 500 when forceFailure is enabled without modifying saved state', async () => {
    await fetch('/api/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fullName: 'Ada Lovelace' }),
    });

    setNetworkSimulatorConfig({ forceFailure: true });
    const failedResponse = await fetch('/api/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fullName: 'Changed Name' }),
    });
    expect(failedResponse.status).toBe(500);

    setNetworkSimulatorConfig({ forceFailure: false });
    expect(await (await fetch('/api/profile')).json()).toEqual({
      ...EMPTY_PROFILE,
      fullName: 'Ada Lovelace',
    });
  });
});
