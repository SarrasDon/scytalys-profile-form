import type { ButtonHTMLAttributes, Ref } from 'react';
import { Tooltip, type TooltipSide } from './tooltip';

export type IconButtonVariant = 'default' | 'danger';

export interface IconButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label' | 'title'> {
  ref?: Ref<HTMLButtonElement>;
  label: string;
  tooltip?: string;
  tooltipSide?: TooltipSide;
  variant?: IconButtonVariant;
}

const VARIANT_CLASSES: Record<IconButtonVariant, string> = {
  default:
    'text-ink-muted hover:bg-surface-subtle hover:text-ink focus-visible:ring-accent-ring/30',
  danger:
    'text-ink-muted hover:bg-status-error-bg hover:text-status-error-text focus-visible:ring-danger/30',
};

export function IconButton({
  ref,
  label,
  tooltip,
  tooltipSide = 'top',
  variant = 'default',
  type = 'button',
  className = '',
  children,
  ...props
}: IconButtonProps) {
  return (
    <Tooltip content={tooltip ?? label} side={tooltipSide}>
      <button
        ref={ref}
        type={type}
        aria-label={label}
        className={`inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-md border border-transparent transition-[background-color,color,transform] active:scale-95 focus-visible:outline-none focus-visible:ring-2 disabled:pointer-events-none disabled:opacity-35 sm:h-7 sm:w-7 ${VARIANT_CLASSES[variant]} ${className}`.trim()}
        {...props}
      >
        {children}
      </button>
    </Tooltip>
  );
}
