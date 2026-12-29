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
          ? 'border-red-600 focus:border-red-600 focus:ring-red-600/20'
          : open
            ? 'border-[#4945FF] ring-2 ring-[#4945FF]/20'
            : 'border-[#DCDCE4] focus:border-[#4945FF] focus:ring-[#4945FF]/20';

        return (
          <div ref={containerRef} onBlur={handleContainerBlur} className="relative mt-1.5">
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
                className={`block h-[38px] w-full rounded-md border bg-white py-2 pl-3 pr-9 text-sm text-[#32324D] placeholder:text-[#8E8EA9] transition-shadow focus:outline-none focus:ring-2 ${borderClass}`}
              />
              <ComboboxButton
                ref={toggleButtonRef}
                aria-label="Toggle options"
                className="absolute inset-y-0 right-0 flex items-center px-2.5 text-[#666687] hover:text-[#32324D]"
              >
                <ChevronDownIcon
                  className={`h-4 w-4 shrink-0 transition-transform ${
                    open ? 'rotate-180 text-[#4945FF]' : ''
                  }`}
                />
              </ComboboxButton>
            </div>

            <ComboboxOptions
              modal={false}
              className="absolute z-20 mt-1.5 max-h-60 w-full overflow-y-auto rounded-md border border-[#DCDCE4] bg-white p-1 shadow-lg focus:outline-none"
            >
              {filteredOptions.length === 0 ? (
                <div className="px-2.5 py-2 text-sm text-[#666687]">{emptyMessage}</div>
              ) : (
                filteredOptions.map((option) => (
                  <ComboboxOption
                    key={option.value}
                    value={option}
                    className="group flex w-full cursor-pointer items-center justify-between rounded-sm px-2.5 py-2 text-left text-sm text-[#32324D] transition-colors data-[focus]:bg-[#F6F6F9] data-[selected]:bg-[#F0F0FF] data-[selected]:font-semibold data-[selected]:text-[#4945FF]"
                  >
                    <span className="truncate">{option.label}</span>
                    <CheckIcon className="hidden h-4 w-4 shrink-0 text-[#4945FF] group-data-[selected]:block" />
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
