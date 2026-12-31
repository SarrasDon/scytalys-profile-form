import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';
import { TooltipProvider } from '../components/ui/tooltip';
import { getNetworkSimulatorConfig, setNetworkSimulatorConfig } from '../mocks/db';
import { NetworkSimulatorBar } from './network-simulator-bar';

function renderNetworkSimulatorBar(onReset = vi.fn()) {
  return {
    onReset,
    ...render(
      <TooltipProvider>
        <NetworkSimulatorBar onReset={onReset} />
      </TooltipProvider>,
    ),
  };
}

describe('NetworkSimulatorBar', () => {
  test('clamps min and max latency sliders so min never exceeds max', () => {
    setNetworkSimulatorConfig({
      minLatencyMs: 300,
      maxLatencyMs: 800,
      errorRate: 0,
      forceFailure: false,
    });

    renderNetworkSimulatorBar();
    fireEvent.click(screen.getByRole('button', { name: /network simulator/i }));

    const minSlider = screen.getByLabelText(/min latency/i);
    const maxSlider = screen.getByLabelText(/max latency/i);

    fireEvent.change(minSlider, { target: { value: '1000' } });
    expect(minSlider).toHaveValue('1000');
    expect(maxSlider).toHaveValue('1000');
    expect(screen.getByText('1000-1000ms, 0% error rate')).toBeInTheDocument();
    expect(getNetworkSimulatorConfig()).toMatchObject({ minLatencyMs: 1000, maxLatencyMs: 1000 });

    fireEvent.change(maxSlider, { target: { value: '400' } });
    expect(minSlider).toHaveValue('400');
    expect(maxSlider).toHaveValue('400');
    expect(screen.getByText('400-400ms, 0% error rate')).toBeInTheDocument();
    expect(getNetworkSimulatorConfig()).toMatchObject({ minLatencyMs: 400, maxLatencyMs: 400 });
  });

  test('updates error rate and force failures on the Simulated Server config', () => {
    setNetworkSimulatorConfig({
      minLatencyMs: 300,
      maxLatencyMs: 800,
      errorRate: 0,
      forceFailure: false,
    });

    renderNetworkSimulatorBar();
    fireEvent.click(screen.getByRole('button', { name: /network simulator/i }));

    const errorRateSlider = screen.getByLabelText(/error rate/i);
    fireEvent.change(errorRateSlider, { target: { value: '40' } });
    expect(screen.getByText('Error rate: 40%')).toBeInTheDocument();
    expect(screen.getByText('300-800ms, 40% error rate')).toBeInTheDocument();
    expect(getNetworkSimulatorConfig().errorRate).toBe(0.4);

    const forceFailuresCheckbox = screen.getByLabelText(/force failures/i);
    fireEvent.click(forceFailuresCheckbox);
    expect(forceFailuresCheckbox).toBeChecked();
    expect(screen.getByText('300-800ms, forcing errors')).toBeInTheDocument();
    expect(getNetworkSimulatorConfig().forceFailure).toBe(true);

    fireEvent.click(forceFailuresCheckbox);
    expect(forceFailuresCheckbox).not.toBeChecked();
    expect(screen.getByText('300-800ms, 40% error rate')).toBeInTheDocument();
    expect(getNetworkSimulatorConfig().forceFailure).toBe(false);
  });
});
