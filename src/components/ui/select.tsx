import {
  Combobox,
  ComboboxButton,
  ComboboxInput,
  ComboboxOption,
  ComboboxOptions,
} from '@headlessui/react';
import { useRef, useState, type FocusEvent } from 'react';
import { CheckIcon, ChevronDownIcon } from './icons';

export interface SelectOption {
  readonly value: string;
  readonly label: string;
}

interface SelectProps {
  id: string;
  value: string;
  placeholder: string;
  options: readonly SelectOption[];
  emptyMessage?: string;
  hasError?: boolean;
  required?: boolean;
  describedBy?: string | undefined;
  onChange: (value: string) => void;
  onBlur?: () => void;
}

export function Select({
  id,
  value,
  placeholder,
  options,
  emptyMessage = 'No matching options.',
  hasError = false,
  required = false,
  describedBy,
  onChange,
  onBlur,
}: SelectProps) {
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const toggleButtonRef = useRef<HTMLButtonElement>(null);

  const selectedOption = options.find((option) => option.value === value) ?? null;
  const normalizedQuery = query.trim().toLowerCase();
  const filteredOptions =
    normalizedQuery === ''
      ? options
      : options.filter(
          (option) =>
            option.label.toLowerCase().includes(normalizedQuery) ||
            option.value.toLowerCase().includes(normalizedQuery),
        );

  const handleContainerBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!containerRef.current?.contains(event.relatedTarget as Node | null)) {
      onBlur?.();
    }
  };

  return (
    <Combobox
      value={selectedOption}
      by="value"
      onChange={(nextOption) => {
        if (nextOption) {
          onChange(nextOption.value);
        }
      }}
      onClose={() => setQuery('')}
    >
      {({ open }) => {
        const borderClass = hasError
          ? 'border-status-error-text focus:border-status-error-text focus:ring-danger'
          : open
            ? 'border-accent-ring ring-1 ring-accent-ring'
            : 'border-border hover:border-border-strong focus:border-accent-ring focus:ring-accent-ring';

        return (
          <div ref={containerRef} onBlur={handleContainerBlur} className="relative">
            <div className="relative">
              <ComboboxInput
                id={id}
                placeholder={placeholder}
                displayValue={(option: SelectOption | null) => option?.label ?? ''}
                onChange={(event) => setQuery(event.target.value)}
                onClick={() => {
                  if (!open) {
                    toggleButtonRef.current?.click();
                  }
                }}
                onFocus={(event) => event.currentTarget.select()}
                aria-required={required || undefined}
                aria-invalid={hasError}
                aria-describedby={describedBy}
                className={`block min-h-11 w-full rounded-md border bg-surface py-2 pl-3 pr-11 text-base text-ink placeholder:text-ink-placeholder transition-[border-color,box-shadow] focus:outline-none focus:ring-1 sm:min-h-9 sm:py-1.5 sm:pr-9 sm:text-sm ${borderClass}`}
              />
              <ComboboxButton
                ref={toggleButtonRef}
                aria-label="Toggle options"
                className="absolute inset-y-0 right-0 flex min-w-11 items-center justify-center px-2.5 text-ink-muted hover:text-ink sm:min-w-9"
              >
                <ChevronDownIcon
                  className={`h-4 w-4 shrink-0 transition-transform ${
                    open ? 'rotate-180 text-accent-text' : ''
                  }`}
                />
              </ComboboxButton>
            </div>

            <ComboboxOptions
              modal={false}
              className="absolute z-20 mt-1 max-h-60 w-full overflow-y-auto rounded-md border border-border bg-surface p-1 shadow-md focus:outline-none"
            >
              {filteredOptions.length === 0 ? (
                <div className="px-2.5 py-2 text-sm text-ink-muted">{emptyMessage}</div>
              ) : (
                filteredOptions.map((option) => (
                  <ComboboxOption
                    key={option.value}
                    value={option}
                    className="group flex w-full cursor-pointer items-center justify-between rounded-sm px-2.5 py-2 text-left text-base text-ink transition-colors data-[focus]:bg-surface-subtle data-[selected]:bg-accent-soft data-[selected]:font-semibold data-[selected]:text-accent-text sm:py-1.5 sm:text-sm"
                  >
                    <span className="truncate">{option.label}</span>
                    <CheckIcon className="hidden h-4 w-4 shrink-0 text-accent-text group-data-[selected]:block" />
                  </ComboboxOption>
                ))
              )}
            </ComboboxOptions>
          </div>
        );
      }}
    </Combobox>
  );
}
