import { delay, http, HttpResponse } from 'msw';
import type { PartialUpdate } from '../../types/profile';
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
  http.get('/api/profile', async ({ request }) => {
    const latencyMs = computeLatencyMs();
    if (latencyMs > 0) {
      await delay(latencyMs);
    }

    if (request.signal.aborted) {
      return new HttpResponse(null, { status: 499 });
    }
    return HttpResponse.json(readMockServerProfile());
  }),

  http.patch('/api/profile', async ({ request }) => {
    const latencyMs = computeLatencyMs();
    if (latencyMs > 0) {
      await delay(latencyMs);
    }

    if (request.signal.aborted) {
      return new HttpResponse(null, { status: 499 });
    }

    if (shouldFailRequest()) {
      return HttpResponse.json(
        { message: 'Simulated server error while saving profile.' },
        { status: 500 },
      );
    }

    const patch = (await request.json()) as PartialUpdate;
    const updated = patchMockServerProfile(patch);
    return HttpResponse.json(updated);
  }),
];
