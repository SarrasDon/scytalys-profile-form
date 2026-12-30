import type { FieldSaveStatus } from '../hooks/use-profile-auto-save';

interface FieldSaveBadgeProps {
  status: FieldSaveStatus | undefined;
}

export function FieldSaveBadge({ status }: FieldSaveBadgeProps) {
  if (!status) {
    return null;
  }

  const tone =
    status === 'error'
      ? 'border-red-200 bg-red-50 text-red-700'
      : 'border-amber-200 bg-amber-50 text-amber-800';

  return (
    <span
      className={`inline-flex items-center rounded-full border px-1.5 py-0.5 text-[11px] font-medium leading-none ${tone}`}
    >
      {status === 'error' ? 'Not saved' : 'Unsaved'}
    </span>
  );
}
