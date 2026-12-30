import { describe, expect, test } from 'vitest';
import { getNetworkSimulatorConfig, setNetworkSimulatorConfig } from './db';

describe('setNetworkSimulatorConfig', () => {
  test('clamps negative latency values to 0', () => {
    const next = setNetworkSimulatorConfig({ minLatencyMs: -100, maxLatencyMs: -50 });
    expect(next.minLatencyMs).toBe(0);
    expect(next.maxLatencyMs).toBe(0);
    expect(getNetworkSimulatorConfig()).toEqual(next);
  });

  test('raises maxLatencyMs when minLatencyMs increases above it', () => {
    setNetworkSimulatorConfig({ minLatencyMs: 200, maxLatencyMs: 500 });

    const next = setNetworkSimulatorConfig({ minLatencyMs: 750 });
    expect(next.minLatencyMs).toBe(750);
    expect(next.maxLatencyMs).toBe(750);
  });

  test('lowers minLatencyMs when maxLatencyMs decreases below it', () => {
    setNetworkSimulatorConfig({ minLatencyMs: 400, maxLatencyMs: 800 });

    const next = setNetworkSimulatorConfig({ maxLatencyMs: 250 });
    expect(next.minLatencyMs).toBe(250);
    expect(next.maxLatencyMs).toBe(250);
  });

  test('raises maxLatencyMs to minLatencyMs when both are supplied inverted', () => {
    const next = setNetworkSimulatorConfig({ minLatencyMs: 900, maxLatencyMs: 300 });
    expect(next.minLatencyMs).toBe(900);
    expect(next.maxLatencyMs).toBe(900);
  });

  test('clamps errorRate between 0 and 1', () => {
    expect(setNetworkSimulatorConfig({ errorRate: -0.25 }).errorRate).toBe(0);
    expect(setNetworkSimulatorConfig({ errorRate: 1.5 }).errorRate).toBe(1);
    expect(setNetworkSimulatorConfig({ errorRate: 0.4 }).errorRate).toBe(0.4);
  });
});
