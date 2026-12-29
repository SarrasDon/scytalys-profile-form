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
    'text-[#666687] hover:border-[#DCDCE4] hover:bg-white hover:text-[#32324D] focus:ring-[#4945FF]/20',
  danger:
    'text-[#666687] hover:border-red-200 hover:bg-red-50 hover:text-red-600 focus:ring-red-600/20',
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
        className={`inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-transparent transition-colors focus:outline-none focus:ring-2 disabled:pointer-events-none disabled:opacity-35 ${VARIANT_CLASSES[variant]} ${className}`.trim()}
        {...props}
      >
        {children}
      </button>
    </Tooltip>
  );
}
