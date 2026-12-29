import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, beforeEach, vi } from 'vitest';
import { resetNetworkSimulatorConfig, setNetworkSimulatorConfig } from './mocks/db';
import { server } from './mocks/server';

beforeAll(() => {
  server.listen({ onUnhandledRequest: 'error' });
});

beforeEach(() => {
  setNetworkSimulatorConfig({ minLatencyMs: 0, maxLatencyMs: 0, errorRate: 0, forceFailure: false });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  server.resetHandlers();
  resetNetworkSimulatorConfig();
  window.localStorage.clear();
});

afterAll(() => {
  server.close();
});
