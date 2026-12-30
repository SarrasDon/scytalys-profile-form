import type { ReactNode } from 'react';
import type { FieldSaveStatus } from '../hooks/use-profile-auto-save';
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
    ? 'border-red-600 focus:border-red-600 focus:ring-red-600/20'
    : 'border-border focus:border-accent focus:ring-accent/20';
  return `block w-full rounded-md border bg-white px-3 py-2 text-sm text-ink placeholder:text-ink-subtle transition-shadow focus:outline-none focus:ring-2 ${borderClass}`;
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
    <label htmlFor={id} className="block text-xs font-semibold text-ink">
      {label}
      {required ? (
        <>
          {' '}
          <span aria-hidden="true" className="text-red-600">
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
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-xs text-red-600">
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
