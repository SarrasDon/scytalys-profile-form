import { useState } from 'react';
import { useToggle } from 'usehooks-ts';
import { Button } from '../components/ui/button';
import { ChevronDownIcon, ChevronUpIcon, RefreshIcon } from '../components/ui/icons';
import {
  getNetworkSimulatorConfig,
  setNetworkSimulatorConfig,
  type NetworkSimulatorConfig,
} from '../mocks/db';

export interface NetworkSimulatorBarProps {
  onReset: () => void;
}

export function NetworkSimulatorBar({ onReset }: NetworkSimulatorBarProps) {
  const [isOpen, toggleOpen] = useToggle(false);
  const [config, setConfig] = useState<NetworkSimulatorConfig>(() => getNetworkSimulatorConfig());

  const updateConfig = (patch: Partial<NetworkSimulatorConfig>) => {
    setConfig(setNetworkSimulatorConfig(patch));
  };

  return (
    <aside
      aria-label="Network Simulator"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-separator bg-canvas pb-[env(safe-area-inset-bottom)]"
    >
      <div className="mx-auto max-w-4xl px-4 py-2 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button
            variant="ghost"
            aria-expanded={isOpen}
            tooltip={isOpen ? 'Hide network simulator controls' : 'Show network simulator controls'}
            onClick={toggleOpen}
          >
            {isOpen ? (
              <ChevronDownIcon className="h-4 w-4" />
            ) : (
              <ChevronUpIcon className="h-4 w-4" />
            )}
            Network Simulator
          </Button>
          <span className="font-mono text-xs tabular-nums text-ink-muted">
            {config.minLatencyMs}-{config.maxLatencyMs}ms,{' '}
            {config.forceFailure ? 'forcing errors' : `${Math.round(config.errorRate * 100)}% error rate`}
          </span>
        </div>

        {isOpen ? (
          <div className="mt-3 grid grid-cols-1 gap-x-6 gap-y-3 border-t border-separator pb-1 pt-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5 text-xs text-ink">
              <label htmlFor="sim-min-latency" className="font-mono font-medium tabular-nums">
                Min latency: {config.minLatencyMs}ms
              </label>
              <input
                id="sim-min-latency"
                type="range"
                min={0}
                max={1500}
                step={50}
                value={config.minLatencyMs}
                onChange={(event) => updateConfig({ minLatencyMs: Number(event.target.value) })}
                className="min-h-6 accent-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
              />
            </div>

            <div className="flex flex-col gap-1.5 text-xs text-ink">
              <label htmlFor="sim-max-latency" className="font-mono font-medium tabular-nums">
                Max latency: {config.maxLatencyMs}ms
              </label>
              <input
                id="sim-max-latency"
                type="range"
                min={0}
                max={2000}
                step={50}
                value={config.maxLatencyMs}
                onChange={(event) => updateConfig({ maxLatencyMs: Number(event.target.value) })}
                className="min-h-6 accent-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
              />
            </div>

            <div className="flex flex-col gap-1.5 text-xs text-ink">
              <label htmlFor="sim-error-rate" className="font-mono font-medium tabular-nums">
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
                className="min-h-6 accent-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 sm:self-end">
              <div className="flex items-center gap-2 text-xs text-ink">
                <input
                  id="sim-force-failure"
                  type="checkbox"
                  checked={config.forceFailure}
                  onChange={(event) => updateConfig({ forceFailure: event.target.checked })}
                  className="relative h-4 w-4 rounded accent-accent before:absolute before:-inset-2 before:content-[''] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
                />
                <label htmlFor="sim-force-failure" className="font-medium">
                  Force failures
                </label>
              </div>

              <Button
                variant="secondary"
                size="sm"
                tooltip="Clear saved profile and local draft, then reload"
                onClick={onReset}
              >
                <RefreshIcon className="h-3.5 w-3.5" />
                Reset server and draft
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </aside>
  );
}
