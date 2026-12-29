import { useState } from 'react';
import { useLocalStorage, useToggle } from 'usehooks-ts';
import { ChevronDownIcon, ChevronUpIcon, RefreshIcon } from '../../../components/ui/icons';
import {
  getNetworkSimulatorConfig,
  resetMockServerProfile,
  setNetworkSimulatorConfig,
  type NetworkSimulatorConfig,
} from '../../../testing/mocks/db';
import type { PartialUpdate } from '../../../types/profile';
import { DRAFT_STORAGE_KEY } from '../model/sync-state';

export function NetworkSimulatorBar() {
  const [isOpen, toggleOpen] = useToggle(false);
  const [config, setConfig] = useState<NetworkSimulatorConfig>(() => getNetworkSimulatorConfig());
  const [, , removeDraft] = useLocalStorage<PartialUpdate>(
    DRAFT_STORAGE_KEY,
    {},
    { initializeWithValue: false },
  );

  const updateConfig = (patch: Partial<NetworkSimulatorConfig>) => {
    const next = setNetworkSimulatorConfig(patch);
    setConfig(next);
  };

  const handleReset = () => {
    resetMockServerProfile();
    removeDraft();
    window.location.reload();
  };

  return (
    <aside
      aria-label="Network Simulator"
      className="fixed inset-x-0 bottom-0 border-t border-[#EAEAEF] bg-white shadow-sm"
    >
      <div className="mx-auto max-w-3xl px-4 py-2.5">
        <div className="flex items-center justify-between">
          <button
            type="button"
            aria-expanded={isOpen}
            onClick={toggleOpen}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#32324D] hover:text-[#4945FF] focus:outline-none focus:ring-2 focus:ring-[#4945FF]/20"
          >
            {isOpen ? (
              <ChevronDownIcon className="h-3.5 w-3.5" />
            ) : (
              <ChevronUpIcon className="h-3.5 w-3.5" />
            )}
            Network Simulator
          </button>
          <span className="text-xs text-[#666687]">
            {config.minLatencyMs}-{config.maxLatencyMs}ms,{' '}
            {config.forceFailure ? 'forcing errors' : `${Math.round(config.errorRate * 100)}% error rate`}
          </span>
        </div>

        {isOpen ? (
          <div className="mt-3 grid grid-cols-1 gap-x-6 gap-y-3 border-t border-[#EAEAEF] pb-1 pt-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1 text-xs text-[#32324D]">
              <label htmlFor="sim-min-latency" className="font-medium">
                Min latency: {config.minLatencyMs}ms
              </label>
              <input
                id="sim-min-latency"
                type="range"
                min={0}
                max={1500}
                step={50}
                value={config.minLatencyMs}
                onChange={(event) => {
                  const minLatencyMs = Number(event.target.value);
                  updateConfig({
                    minLatencyMs,
                    maxLatencyMs: Math.max(minLatencyMs, config.maxLatencyMs),
                  });
                }}
              />
            </div>

            <div className="flex flex-col gap-1 text-xs text-[#32324D]">
              <label htmlFor="sim-max-latency" className="font-medium">
                Max latency: {config.maxLatencyMs}ms
              </label>
              <input
                id="sim-max-latency"
                type="range"
                min={0}
                max={2000}
                step={50}
                value={config.maxLatencyMs}
                onChange={(event) => {
                  const maxLatencyMs = Number(event.target.value);
                  updateConfig({
                    minLatencyMs: Math.min(config.minLatencyMs, maxLatencyMs),
                    maxLatencyMs,
                  });
                }}
              />
            </div>

            <div className="flex flex-col gap-1 text-xs text-[#32324D]">
              <label htmlFor="sim-error-rate" className="font-medium">
                Error rate: {Math.round(config.errorRate * 100)}%
              </label>
              <input
                id="sim-error-rate"
                type="range"
                min={0}
                max={100}
                step={10}
                value={Math.round(config.errorRate * 100)}
                onChange={(event) => updateConfig({ errorRate: Number(event.target.value) / 100 })}
              />
            </div>

            <div className="flex items-center justify-between gap-2 sm:self-end">
              <div className="flex items-center gap-2 text-xs text-[#32324D]">
                <input
                  id="sim-force-failure"
                  type="checkbox"
                  checked={config.forceFailure}
                  onChange={(event) => updateConfig({ forceFailure: event.target.checked })}
                />
                <label htmlFor="sim-force-failure" className="font-medium">
                  Force failures
                </label>
              </div>

              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#DCDCE4] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#32324D] transition-colors hover:bg-[#F6F6F9] focus:outline-none focus:ring-2 focus:ring-[#4945FF]/20"
              >
                <RefreshIcon className="h-3.5 w-3.5" />
                Reset server and draft
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </aside>
  );
}
