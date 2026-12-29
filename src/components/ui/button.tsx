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
    'bg-[#4945FF] text-white shadow-xs hover:bg-[#3A36E0] focus:ring-[#4945FF]/30',
  secondary:
    'border border-[#DCDCE4] bg-white text-[#32324D] hover:bg-[#F6F6F9] focus:ring-[#4945FF]/20',
  danger:
    'bg-red-600 text-white shadow-xs hover:bg-red-700 focus:ring-red-600/30',
  ghost:
    'text-[#32324D] hover:text-[#4945FF] focus:ring-[#4945FF]/20',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'px-2.5 py-1.5',
  md: 'px-3.5 py-2',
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
  const sizeClass = variant === 'ghost' ? '' : SIZE_CLASSES[size];
  const button = (
    <button
      ref={ref}
      type={type}
      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md text-xs font-semibold transition-colors focus:outline-none focus:ring-2 disabled:pointer-events-none disabled:opacity-40 ${VARIANT_CLASSES[variant]} ${sizeClass} ${className}`.trim()}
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
