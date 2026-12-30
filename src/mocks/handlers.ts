import { delay, http, HttpResponse } from 'msw';
import { sanitizePartialUpdate } from '../types/profile';
import {
  getNetworkSimulatorConfig,
  patchMockServerProfile,
  readMockServerProfile,
} from './db';

function computeLatencyMs(): number {
  const { minLatencyMs, maxLatencyMs } = getNetworkSimulatorConfig();
  if (maxLatencyMs <= minLatencyMs) {
    return Math.max(0, minLatencyMs);
  }
  return Math.floor(minLatencyMs + Math.random() * (maxLatencyMs - minLatencyMs));
}

function shouldFailRequest(): boolean {
  const { forceFailure, errorRate } = getNetworkSimulatorConfig();
  if (forceFailure) {
    return true;
  }
  if (errorRate <= 0) {
    return false;
  }
  return Math.random() < errorRate;
}

export const handlers = [
  http.get('/api/profile', async () => {
    const latencyMs = computeLatencyMs();
    if (latencyMs > 0) {
      await delay(latencyMs);
    }

    return HttpResponse.json(readMockServerProfile());
  }),

  http.patch('/api/profile', async ({ request }) => {
    const latencyMs = computeLatencyMs();
    if (latencyMs > 0) {
      await delay(latencyMs);
    }

    if (shouldFailRequest()) {
      return HttpResponse.json(
        { message: 'Simulated server error while saving profile.' },
        { status: 500 },
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return HttpResponse.json({ message: 'Invalid JSON payload.' }, { status: 400 });
    }

    const updated = patchMockServerProfile(sanitizePartialUpdate(rawBody));
    return HttpResponse.json(updated);
  }),
];
