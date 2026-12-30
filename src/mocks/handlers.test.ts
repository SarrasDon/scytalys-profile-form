import { afterEach, describe, expect, test, vi } from 'vitest';
import { EMPTY_PROFILE } from '../types/profile';
import { MOCK_SERVER_PROFILE_KEY, setNetworkSimulatorConfig } from './db';

describe('Simulated Server HTTP handlers (/api/profile)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('GET returns the empty default Profile on first visit and returns persisted fields after PATCH', async () => {
    const emptyResponse = await fetch('/api/profile');
    expect(emptyResponse.status).toBe(200);
    expect(await emptyResponse.json()).toEqual(EMPTY_PROFILE);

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

  test('GET sanitizes corrupt localStorage data and falls back to defaults for invalid fields', async () => {
    window.localStorage.setItem(MOCK_SERVER_PROFILE_KEY, '{corrupt json');
    expect(await (await fetch('/api/profile')).json()).toEqual(EMPTY_PROFILE);

    window.localStorage.setItem(
      MOCK_SERVER_PROFILE_KEY,
      JSON.stringify({
        fullName: 'Grace Hopper',
        email: 123,
        newsletterOptIn: 'yes',
        skills: [{ id: 's1', label: 'COBOL' }, { id: 2, label: 'Bad' }],
        unknownKey: 'drop-me',
      }),
    );

    expect(await (await fetch('/api/profile')).json()).toEqual({
      ...EMPTY_PROFILE,
      fullName: 'Grace Hopper',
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

  test('PATCH sanitizes malformed payload fields, preserves existing skills on duplicate IDs, and rejects invalid JSON with 400 even under forceFailure', async () => {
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

    await fetch('/api/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        skills: [{ id: 's1', label: 'React' }],
      }),
    });

    const nonObjectResponse = await fetch('/api/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(['not-an-object']),
    });
    expect(nonObjectResponse.status).toBe(200);
    expect(await nonObjectResponse.json()).toEqual({
      ...EMPTY_PROFILE,
      skills: [{ id: 's1', label: 'React' }],
    });

    const mixedPayloadResponse = await fetch('/api/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Alan Turing',
        email: 42,
        newsletterOptIn: 'true',
        skills: [
          { id: 'dup', label: 'Math' },
          { id: 'dup', label: 'Logic' },
        ],
        unknownKey: 'ignored',
      }),
    });
    expect(mixedPayloadResponse.status).toBe(200);
    expect(await mixedPayloadResponse.json()).toEqual({
      ...EMPTY_PROFILE,
      fullName: 'Alan Turing',
      skills: [{ id: 's1', label: 'React' }],
    });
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

  test('PATCH applies errorRate using Math.random', async () => {
    setNetworkSimulatorConfig({ errorRate: 0.4 });
    const randomSpy = vi.spyOn(Math, 'random');

    randomSpy.mockReturnValue(0.39);
    const failed = await fetch('/api/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fullName: 'Should Fail' }),
    });
    expect(failed.status).toBe(500);

    randomSpy.mockReturnValue(0.4);
    const succeeded = await fetch('/api/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fullName: 'Should Succeed' }),
    });
    expect(succeeded.status).toBe(200);
    expect(await succeeded.json()).toEqual({
      ...EMPTY_PROFILE,
      fullName: 'Should Succeed',
    });
  });

  test('delays GET and PATCH responses according to configured latency range', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    setNetworkSimulatorConfig({ minLatencyMs: 100, maxLatencyMs: 200 });

    let getSettled = false;
    const getPromise = fetch('/api/profile').then((response) => {
      getSettled = true;
      return response;
    });

    await vi.advanceTimersByTimeAsync(149);
    expect(getSettled).toBe(false);

    await vi.advanceTimersByTimeAsync(1);
    const getResponse = await getPromise;
    expect(getSettled).toBe(true);
    expect(getResponse.status).toBe(200);

    let patchSettled = false;
    const patchPromise = fetch('/api/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fullName: 'Delayed Save' }),
    }).then((response) => {
      patchSettled = true;
      return response;
    });

    await vi.advanceTimersByTimeAsync(149);
    expect(patchSettled).toBe(false);

    await vi.advanceTimersByTimeAsync(1);
    const patchResponse = await patchPromise;
    expect(patchSettled).toBe(true);
    expect(patchResponse.status).toBe(200);
  });
});
