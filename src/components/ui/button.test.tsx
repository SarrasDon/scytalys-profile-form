import { fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, test, vi } from 'vitest';
import { Button } from './button';
import { IconButton } from './icon-button';
import { TooltipProvider } from './tooltip';

describe('Button and IconButton', () => {
  test('Button defaults type to button, forwards ref and clicks, and omits tooltip when unset', () => {
    const ref = createRef<HTMLButtonElement>();
    const onClick = vi.fn();

    render(
      <TooltipProvider>
        <Button ref={ref} onClick={onClick}>
          Save draft
        </Button>
      </TooltipProvider>,
    );

    const button = screen.getByRole('button', { name: 'Save draft' });
    expect(button).toHaveAttribute('type', 'button');
    expect(ref.current).toBe(button);

    fireEvent.focus(button);
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  test('Button shows a tooltip when tooltip copy is provided', async () => {
    render(
      <TooltipProvider>
        <Button tooltip="Sync changes now">Retry</Button>
      </TooltipProvider>,
    );

    const button = screen.getByRole('button', { name: 'Retry' });
    fireEvent.focus(button);
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Sync changes now');
  });

  test('IconButton falls back to label for tooltip copy when tooltip is omitted', async () => {
    render(
      <TooltipProvider>
        <IconButton label="Delete item">
          <span aria-hidden="true">X</span>
        </IconButton>
      </TooltipProvider>,
    );

    const button = screen.getByRole('button', { name: 'Delete item' });
    expect(button).not.toHaveAttribute('title');

    fireEvent.focus(button);
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Delete item');
  });

  test('IconButton uses custom tooltip copy while keeping label as aria-label', async () => {
    render(
      <TooltipProvider>
        <IconButton label="Move React up" tooltip="Move up">
          <span aria-hidden="true">^</span>
        </IconButton>
      </TooltipProvider>,
    );

    const button = screen.getByRole('button', { name: 'Move React up' });
    fireEvent.focus(button);
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Move up');
  });
});
