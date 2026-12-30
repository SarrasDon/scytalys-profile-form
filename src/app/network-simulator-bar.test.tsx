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
  test('starts collapsed with summary and tooltips, then expands and collapses on click', async () => {
    setNetworkSimulatorConfig({
      minLatencyMs: 300,
      maxLatencyMs: 800,
      errorRate: 0,
      forceFailure: false,
    });

    renderNetworkSimulatorBar();

    const toggleButton = screen.getByRole('button', { name: /network simulator/i });
    expect(toggleButton).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByText('300-800ms, 0% error rate')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /reset server and draft/i })).not.toBeInTheDocument();

    fireEvent.focus(toggleButton);
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Show network simulator controls');

    fireEvent.click(toggleButton);
    expect(toggleButton).toHaveAttribute('aria-expanded', 'true');

    const resetButton = screen.getByRole('button', { name: /reset server and draft/i });
    fireEvent.focus(resetButton);
    expect(await screen.findByRole('tooltip')).toHaveTextContent(
      'Clear mock server data and local draft, then reload',
    );

    fireEvent.focus(toggleButton);
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Hide network simulator controls');

    fireEvent.click(toggleButton);
    expect(toggleButton).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('button', { name: /reset server and draft/i })).not.toBeInTheDocument();
  });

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

  test('calls onReset when Reset server and draft is clicked', () => {
    const { onReset } = renderNetworkSimulatorBar();

    fireEvent.click(screen.getByRole('button', { name: /network simulator/i }));
    fireEvent.click(screen.getByRole('button', { name: /reset server and draft/i }));

    expect(onReset).toHaveBeenCalledTimes(1);
  });
});
