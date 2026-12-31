import type { ReactNode } from 'react';
import type { FieldSaveStatus } from '../model/profile-sync';
import { FieldSaveBadge } from './field-save-badge';

interface ProfileFieldInputProps {
  id: string;
  name: string;
  'aria-required'?: 'true';
  'aria-invalid': boolean;
  'aria-describedby'?: string;
  className: string;
}

interface ProfileFieldRenderProps {
  inputProps: ProfileFieldInputProps;
  id: string;
  describedBy: string | undefined;
  hasError: boolean;
  required: boolean;
}

interface ProfileFieldProps {
  id: string;
  label: string;
  required?: boolean | undefined;
  saveStatus: FieldSaveStatus | undefined;
  error?: string | null | undefined;
  hint?: string | undefined;
  headerTrailing?: ReactNode | undefined;
  children: (props: ProfileFieldRenderProps) => ReactNode;
}

export function getFieldInputClassName(hasError: boolean): string {
  const borderClass = hasError
    ? 'border-status-error-text focus:border-status-error-text focus:ring-danger'
    : 'border-border hover:border-border-strong focus:border-accent-ring focus:ring-accent-ring';
  return `block min-h-11 w-full rounded-md border bg-surface px-3 py-2 text-base text-ink placeholder:text-ink-placeholder transition-[border-color,box-shadow] focus:outline-none focus:ring-1 sm:min-h-9 sm:py-1.5 sm:text-sm ${borderClass}`;
}

export function ProfileField({
  id,
  label,
  required = false,
  saveStatus,
  error,
  hint,
  headerTrailing,
  children,
}: ProfileFieldProps) {
  const hasError = Boolean(error);
  const describedBy = hasError ? `${id}-error` : hint ? `${id}-hint` : undefined;
  const inputProps: ProfileFieldInputProps = {
    id,
    name: id,
    'aria-invalid': hasError,
    className: getFieldInputClassName(hasError),
    ...(required ? { 'aria-required': 'true' as const } : {}),
    ...(describedBy ? { 'aria-describedby': describedBy } : {}),
  };

  const labelElement = (
    <label htmlFor={id} className="block text-sm font-semibold text-ink">
      {label}
      {required ? (
        <>
          {' '}
          <span aria-hidden="true" className="text-status-error-text">
            *
          </span>
        </>
      ) : null}
    </label>
  );

  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        {headerTrailing != null ? (
          <>
            <div className="flex items-center gap-2">
              {labelElement}
              <FieldSaveBadge status={saveStatus} />
            </div>
            {headerTrailing}
          </>
        ) : (
          <>
            {labelElement}
            <FieldSaveBadge status={saveStatus} />
          </>
        )}
      </div>
      <div className="mt-1.5">
        {children({
          inputProps,
          id,
          describedBy,
          hasError,
          required,
        })}
      </div>
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-xs text-status-error-text">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-xs text-ink-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
