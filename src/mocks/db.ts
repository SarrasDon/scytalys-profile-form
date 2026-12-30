import {
  sanitizePartialUpdate,
  sanitizeProfile,
  type PartialUpdate,
  type Profile,
} from '../types/profile';

export const MOCK_SERVER_PROFILE_KEY = 'scytalys:mock-server:profile';

export interface NetworkSimulatorConfig {
  minLatencyMs: number;
  maxLatencyMs: number;
  errorRate: number;
  forceFailure: boolean;
}

const DEFAULT_NETWORK_CONFIG: NetworkSimulatorConfig = {
  minLatencyMs: 300,
  maxLatencyMs: 800,
  errorRate: 0,
  forceFailure: false,
};

let networkConfig: NetworkSimulatorConfig = { ...DEFAULT_NETWORK_CONFIG };

export function getNetworkSimulatorConfig(): NetworkSimulatorConfig {
  return { ...networkConfig };
}

export function setNetworkSimulatorConfig(
  update: Partial<NetworkSimulatorConfig>,
): NetworkSimulatorConfig {
  const hasMinUpdate = update.minLatencyMs !== undefined;
  const hasMaxUpdate = update.maxLatencyMs !== undefined;

  let minLatencyMs = Math.max(0, update.minLatencyMs ?? networkConfig.minLatencyMs);
  let maxLatencyMs = Math.max(0, update.maxLatencyMs ?? networkConfig.maxLatencyMs);

  if (hasMaxUpdate && !hasMinUpdate) {
    minLatencyMs = Math.min(minLatencyMs, maxLatencyMs);
  } else if (minLatencyMs > maxLatencyMs) {
    maxLatencyMs = minLatencyMs;
  }

  const errorRate = Math.min(1, Math.max(0, update.errorRate ?? networkConfig.errorRate));
  const forceFailure = update.forceFailure ?? networkConfig.forceFailure;

  networkConfig = {
    minLatencyMs,
    maxLatencyMs,
    errorRate,
    forceFailure,
  };
  return getNetworkSimulatorConfig();
}

export function resetNetworkSimulatorConfig(): void {
  networkConfig = { ...DEFAULT_NETWORK_CONFIG };
}

export function readMockServerProfile(): Profile {
  try {
    const raw = window.localStorage.getItem(MOCK_SERVER_PROFILE_KEY);
    if (!raw) {
      return sanitizeProfile(null);
    }
    return sanitizeProfile(JSON.parse(raw) as unknown);
  } catch {
    return sanitizeProfile(null);
  }
}

function writeMockServerProfile(profile: Profile): Profile {
  try {
    window.localStorage.setItem(MOCK_SERVER_PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors in restricted browser contexts.
  }
  return profile;
}

export function patchMockServerProfile(patch: PartialUpdate): Profile {
  const current = readMockServerProfile();
  const sanitizedPatch = sanitizePartialUpdate(patch);
  const next: Profile = {
    ...current,
    ...sanitizedPatch,
    skills: sanitizedPatch.skills ?? current.skills,
  };
  return writeMockServerProfile(next);
}

export function resetMockServerProfile(): void {
  try {
    window.localStorage.removeItem(MOCK_SERVER_PROFILE_KEY);
  } catch {
    // Ignore storage errors in restricted browser contexts.
  }
}
