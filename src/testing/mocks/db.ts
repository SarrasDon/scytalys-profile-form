import { EMPTY_PROFILE, type PartialUpdate, type Profile } from '../../types/profile';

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
  networkConfig = { ...networkConfig, ...update };
  return getNetworkSimulatorConfig();
}

export function resetNetworkSimulatorConfig(): void {
  networkConfig = { ...DEFAULT_NETWORK_CONFIG };
}

export function readMockServerProfile(): Profile {
  try {
    const raw = window.localStorage.getItem(MOCK_SERVER_PROFILE_KEY);
    if (!raw) {
      return { ...EMPTY_PROFILE, skills: [] };
    }
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) {
      return { ...EMPTY_PROFILE, skills: [] };
    }
    const record = parsed as Partial<Profile>;
    return {
      ...EMPTY_PROFILE,
      ...record,
      skills: Array.isArray(record.skills) ? record.skills : [],
    };
  } catch {
    return { ...EMPTY_PROFILE, skills: [] };
  }
}

export function writeMockServerProfile(profile: Profile): Profile {
  try {
    window.localStorage.setItem(MOCK_SERVER_PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors in restricted browser contexts.
  }
  return profile;
}

export function patchMockServerProfile(patch: PartialUpdate): Profile {
  const current = readMockServerProfile();
  const next: Profile = {
    ...current,
    ...patch,
    skills: patch.skills !== undefined ? [...patch.skills] : current.skills,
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
