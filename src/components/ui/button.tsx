import type { ButtonHTMLAttributes, Ref } from 'react';
import { Tooltip, type TooltipSide } from './tooltip';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';
export type ButtonSize = 'sm' | 'md';

export interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'title'> {
  ref?: Ref<HTMLButtonElement>;
  variant?: ButtonVariant;
  size?: ButtonSize;
  tooltip?: string;
  tooltipSide?: TooltipSide;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-accent text-accent-ink hover:bg-accent-hover focus-visible:ring-accent-ring/40',
  secondary:
    'border border-border bg-surface text-ink hover:border-border-strong hover:bg-surface-subtle focus-visible:ring-accent-ring/30',
  danger:
    'bg-danger text-white hover:bg-danger-hover focus-visible:ring-danger/40',
  ghost:
    'text-ink hover:text-ink-muted focus-visible:ring-accent-ring/30',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-8 rounded-md px-2.5 py-1 text-xs',
  md: 'min-h-11 rounded-md px-3.5 py-1.5 text-sm sm:min-h-9',
};

export function Button({
  ref,
  variant = 'secondary',
  size = 'md',
  tooltip,
  tooltipSide = 'top',
  type = 'button',
  className = '',
  children,
  ...props
}: ButtonProps) {
  const sizeClass = variant === 'ghost' ? 'min-h-11 rounded-md px-2 -ml-2 text-sm sm:min-h-8' : SIZE_CLASSES[size];
  const button = (
    <button
      ref={ref}
      type={type}
      className={`inline-flex cursor-pointer items-center justify-center gap-1.5 font-semibold transition-[background-color,border-color,color,transform,opacity] active:scale-[0.98] active:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas disabled:pointer-events-none disabled:opacity-40 ${VARIANT_CLASSES[variant]} ${sizeClass} ${className}`.trim()}
      {...props}
    >
      {children}
    </button>
  );

  if (!tooltip) {
    return button;
  }

  return (
    <Tooltip content={tooltip} side={tooltipSide}>
      {button}
    </Tooltip>
  );
}
