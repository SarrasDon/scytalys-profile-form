import { useEffect, useRef, useState, type FocusEvent, type KeyboardEvent } from 'react';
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
  hasError = false,
  required = false,
  describedBy,
  onChange,
  onBlur,
}: SelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState<number>(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const selectedIndex = options.findIndex((option) => option.value === value);
  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : undefined;
  const listboxId = `${id}-listbox`;

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handlePointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        const hasFocus = containerRef.current?.contains(document.activeElement);
        setIsOpen(false);
        if (!hasFocus) {
          onBlur?.();
        }
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [isOpen, onBlur]);

  useEffect(() => {
    if (!isOpen || activeIndex < 0) {
      return;
    }
    optionRefs.current[activeIndex]?.scrollIntoView?.({ block: 'nearest' });
  }, [isOpen, activeIndex]);

  const openMenu = (initialIndex?: number) => {
    if (options.length === 0) {
      return;
    }
    const fallbackIndex = selectedIndex >= 0 ? selectedIndex : 0;
    setActiveIndex(initialIndex ?? fallbackIndex);
    setIsOpen(true);
  };

  const selectOption = (optionValue: string) => {
    onChange(optionValue);
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (!isOpen) {
      if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        openMenu();
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        openMenu(selectedIndex >= 0 ? selectedIndex : options.length - 1);
      }
      return;
    }

    if (options.length === 0) {
      return;
    }

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        setActiveIndex((prev) => (prev + 1) % options.length);
        break;
      case 'ArrowUp':
        event.preventDefault();
        setActiveIndex((prev) => (prev <= 0 ? options.length - 1 : prev - 1));
        break;
      case 'Home':
        event.preventDefault();
        setActiveIndex(0);
        break;
      case 'End':
        event.preventDefault();
        setActiveIndex(options.length - 1);
        break;
      case 'Enter':
      case ' ': {
        event.preventDefault();
        const option = options[activeIndex];
        if (option) {
          selectOption(option.value);
        }
        break;
      }
      case 'Escape':
        event.preventDefault();
        setIsOpen(false);
        break;
      case 'Tab':
        setIsOpen(false);
        break;
    }
  };

  const handleContainerBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!containerRef.current?.contains(event.relatedTarget as Node | null)) {
      setIsOpen(false);
      onBlur?.();
    }
  };

  const borderClass = hasError
    ? 'border-red-600 focus:border-red-600 focus:ring-red-600/20'
    : isOpen
      ? 'border-[#4945FF] ring-2 ring-[#4945FF]/20'
      : 'border-[#DCDCE4] focus:border-[#4945FF] focus:ring-[#4945FF]/20';

  return (
    <div ref={containerRef} onBlur={handleContainerBlur} className="relative mt-1.5">
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        aria-activedescendant={
          isOpen && activeIndex >= 0 ? `${id}-option-${activeIndex}` : undefined
        }
        aria-required={required || undefined}
        aria-invalid={hasError}
        aria-describedby={describedBy}
        onClick={() => {
          if (isOpen) {
            setIsOpen(false);
          } else {
            openMenu();
          }
        }}
        onKeyDown={handleKeyDown}
        className={`flex h-[38px] w-full items-center justify-between gap-2 rounded-md border bg-white px-3 text-left text-sm transition-shadow focus:outline-none focus:ring-2 ${borderClass}`}
      >
        <span className={selectedOption ? 'truncate text-[#32324D]' : 'truncate text-[#8E8EA9]'}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDownIcon
          className={`h-4 w-4 shrink-0 text-[#666687] transition-transform ${
            isOpen ? 'rotate-180 text-[#4945FF]' : ''
          }`}
        />
      </button>

      {isOpen ? (
        <ul
          id={listboxId}
          role="listbox"
          className="absolute z-20 mt-1.5 max-h-60 w-full overflow-y-auto rounded-md border border-[#DCDCE4] bg-white p-1 shadow-lg"
        >
          {options.map((option, index) => {
            const isSelected = option.value === value;
            const isActive = index === activeIndex;
            return (
              <li key={option.value} role="none">
                <button
                  ref={(node) => {
                    optionRefs.current[index] = node;
                  }}
                  type="button"
                  id={`${id}-option-${index}`}
                  role="option"
                  aria-selected={isSelected}
                  tabIndex={-1}
                  onMouseEnter={() => setActiveIndex(index)}
                  onMouseDown={(event) => {
                    // Prevent trigger blur before click selection fires.
                    event.preventDefault();
                  }}
                  onClick={() => selectOption(option.value)}
                  className={`flex w-full cursor-pointer items-center justify-between rounded-sm px-2.5 py-2 text-left text-sm transition-colors ${
                    isSelected
                      ? 'bg-[#F0F0FF] font-semibold text-[#4945FF]'
                      : isActive
                        ? 'bg-[#F6F6F9] text-[#32324D]'
                        : 'text-[#32324D] hover:bg-[#F6F6F9]'
                  }`}
                >
                  <span className="truncate">{option.label}</span>
                  {isSelected ? <CheckIcon className="h-4 w-4 shrink-0 text-[#4945FF]" /> : null}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
