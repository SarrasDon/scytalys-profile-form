import type { FieldSaveStatus } from '../model/profile-sync';

interface FieldSaveBadgeProps {
  status: FieldSaveStatus | undefined;
}

export function getFieldSaveBorderClassName(status: FieldSaveStatus | undefined): string {
  if (status === 'error') {
    return 'border-status-error-border';
  }
  if (status === 'unsaved') {
    return 'border-status-pending-border';
  }
  return 'border-border';
}

export function FieldSaveBadge({ status }: FieldSaveBadgeProps) {
  if (!status) {
    return null;
  }

  const tone =
    status === 'error'
      ? 'border-status-error-border bg-status-error-bg text-status-error-text'
      : 'border-status-pending-border bg-status-pending-bg text-status-pending-text';

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium leading-none ${tone}`}
    >
      {status === 'error' ? 'Not saved' : 'Unsaved'}
    </span>
  );
}
