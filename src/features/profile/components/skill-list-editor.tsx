import { useState, type DragEvent, type KeyboardEvent } from 'react';
import {
  ChevronDownIcon,
  ChevronUpIcon,
  DragGripIcon,
  PlusIcon,
  TrashIcon,
} from '../../../components/ui/icons';
import type { Skill } from '../../../types/profile';
import { validateSkillLabel } from '../model/validation';

interface SkillListEditorProps {
  skills: readonly Skill[];
  onChange: (nextSkills: Skill[]) => void;
}

function reorderSkills(skills: readonly Skill[], fromIndex: number, toIndex: number): Skill[] {
  if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0 || toIndex >= skills.length) {
    return [...skills];
  }
  const next = [...skills];
  const [moved] = next.splice(fromIndex, 1);
  if (!moved) {
    return [...skills];
  }
  next.splice(toIndex, 0, moved);
  return next;
}

export function SkillListEditor({ skills, onChange }: SkillListEditorProps) {
  const [inputValue, setInputValue] = useState('');
  const [inputError, setInputError] = useState<string | null>(null);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);

  const handleAddSkill = () => {
    const error = validateSkillLabel(inputValue, skills);
    if (error !== null) {
      setInputError(error);
      return;
    }

    const newSkill: Skill = {
      id: crypto.randomUUID(),
      label: inputValue.trim(),
    };
    onChange([...skills, newSkill]);
    setInputValue('');
    setInputError(null);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      handleAddSkill();
    }
  };

  const handleMove = (index: number, delta: -1 | 1) => {
    onChange(reorderSkills(skills, index, index + delta));
  };

  const handleRemove = (id: string) => {
    onChange(skills.filter((skill) => skill.id !== id));
  };

  const handleDragStart = (event: DragEvent<HTMLLIElement>, index: number) => {
    event.dataTransfer?.setData('text/plain', String(index));
    setDraggedIndex(index);
  };

  const handleDragOver = (event: DragEvent<HTMLLIElement>) => {
    event.preventDefault();
  };

  const handleDrop = (event: DragEvent<HTMLLIElement>, targetIndex: number) => {
    event.preventDefault();
    if (draggedIndex !== null && draggedIndex !== targetIndex) {
      onChange(reorderSkills(skills, draggedIndex, targetIndex));
    }
    setDraggedIndex(null);
  };

  return (
    <section aria-labelledby="skills-heading" className="space-y-3 border-t border-[#EAEAEF] pt-6">
      <div className="flex items-baseline justify-between gap-2">
        <div>
          <h2 id="skills-heading" className="text-xs font-semibold text-[#32324D]">
            Skill List ({skills.length})
          </h2>
          <p className="mt-0.5 text-xs text-[#666687]">
            Order matters. Drag rows by the handle or use the arrow buttons to rank them.
          </p>
        </div>
      </div>

      <div className="flex gap-2">
        <div className="flex-1">
          <label htmlFor="new-skill" className="sr-only">
            Add a skill
          </label>
          <input
            id="new-skill"
            type="text"
            placeholder="Add a skill (for example TypeScript)"
            value={inputValue}
            onChange={(event) => {
              setInputValue(event.target.value);
              if (inputError !== null) {
                setInputError(null);
              }
            }}
            onKeyDown={handleKeyDown}
            aria-invalid={Boolean(inputError)}
            aria-describedby={inputError ? 'new-skill-error' : undefined}
            className={`block w-full rounded-md border bg-white px-3 py-2 text-sm text-[#32324D] placeholder:text-[#8E8EA9] transition-shadow focus:outline-none focus:ring-2 ${
              inputError
                ? 'border-red-600 focus:border-red-600 focus:ring-red-600/20'
                : 'border-[#DCDCE4] focus:border-[#4945FF] focus:ring-[#4945FF]/20'
            }`}
          />
        </div>
        <button
          type="button"
          onClick={handleAddSkill}
          className="inline-flex items-center gap-1.5 rounded-md bg-[#4945FF] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#3A36E0] focus:outline-none focus:ring-2 focus:ring-[#4945FF]/30"
        >
          <PlusIcon className="h-3.5 w-3.5" />
          Add skill
        </button>
      </div>

      {inputError ? (
        <p id="new-skill-error" role="alert" className="text-xs text-red-600">
          {inputError}
        </p>
      ) : null}

      {skills.length === 0 ? (
        <div className="rounded-md border border-dashed border-[#DCDCE4] bg-[#F6F6F9]/70 px-4 py-5 text-center text-xs text-[#666687]">
          No skills added yet.
        </div>
      ) : (
        <ol className="divide-y divide-[#EAEAEF] overflow-hidden rounded-md border border-[#DCDCE4] bg-white">
          {skills.map((skill, index) => (
            <li
              key={skill.id}
              draggable
              onDragStart={(event) => handleDragStart(event, index)}
              onDragOver={handleDragOver}
              onDrop={(event) => handleDrop(event, index)}
              onDragEnd={() => setDraggedIndex(null)}
              className={`flex items-center justify-between gap-2 px-3 py-2.5 text-sm transition-colors hover:bg-[#F6F6F9]/70 ${
                draggedIndex === index ? 'bg-[#F0F0FF] opacity-60' : ''
              }`}
            >
              <div className="flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="cursor-grab text-[#8E8EA9] active:cursor-grabbing"
                >
                  <DragGripIcon className="h-4 w-4" />
                </span>
                <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-[#F6F6F9] text-xs font-semibold text-[#666687]">
                  {index + 1}
                </span>
                <span className="font-medium text-[#32324D]">{skill.label}</span>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleMove(index, -1)}
                  disabled={index === 0}
                  title="Move up"
                  aria-label={`Move ${skill.label} up`}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-transparent text-[#666687] transition-colors hover:border-[#DCDCE4] hover:bg-white hover:text-[#32324D] focus:outline-none focus:ring-2 focus:ring-[#4945FF]/20 disabled:pointer-events-none disabled:opacity-35"
                >
                  <ChevronUpIcon className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleMove(index, 1)}
                  disabled={index === skills.length - 1}
                  title="Move down"
                  aria-label={`Move ${skill.label} down`}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-transparent text-[#666687] transition-colors hover:border-[#DCDCE4] hover:bg-white hover:text-[#32324D] focus:outline-none focus:ring-2 focus:ring-[#4945FF]/20 disabled:pointer-events-none disabled:opacity-35"
                >
                  <ChevronDownIcon className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleRemove(skill.id)}
                  title="Remove"
                  aria-label={`Remove ${skill.label}`}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-transparent text-[#666687] transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600 focus:outline-none focus:ring-2 focus:ring-red-600/20"
                >
                  <TrashIcon className="h-4 w-4" />
                </button>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
