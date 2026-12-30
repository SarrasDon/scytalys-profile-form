import { useState, type DragEvent, type KeyboardEvent } from 'react';
import { Button } from '../../../components/ui/button';
import { IconButton } from '../../../components/ui/icon-button';
import {
  ChevronDownIcon,
  ChevronUpIcon,
  DragGripIcon,
  PlusIcon,
  TrashIcon,
} from '../../../components/ui/icons';
import type { Skill } from '../../../types/profile';
import type { FieldSaveStatus } from '../hooks/use-profile-auto-save';
import { validateSkillLabel } from '../model/validation';
import { FieldSaveBadge } from './field-save-badge';

interface SkillListEditorProps {
  skills: readonly Skill[];
  saveStatus: FieldSaveStatus | undefined;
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

export function SkillListEditor({ skills, saveStatus, onChange }: SkillListEditorProps) {
  const listBorderClass =
    saveStatus === 'error'
      ? 'border-red-300'
      : saveStatus === 'unsaved'
        ? 'border-amber-300'
        : 'border-border';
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
    <section aria-labelledby="skills-heading" className="space-y-3 border-t border-border-subtle pt-6">
      <div className="flex items-baseline justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h2 id="skills-heading" className="text-xs font-semibold text-ink">
              Skill List ({skills.length})
            </h2>
            <FieldSaveBadge status={saveStatus} />
          </div>
          <p className="mt-0.5 text-xs text-ink-muted">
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
            className={`block w-full rounded-md border bg-white px-3 py-2 text-sm text-ink placeholder:text-ink-subtle transition-shadow focus:outline-none focus:ring-2 ${
              inputError
                ? 'border-red-600 focus:border-red-600 focus:ring-red-600/20'
                : 'border-border focus:border-accent focus:ring-accent/20'
            }`}
          />
        </div>
        <Button
          variant="primary"
          tooltip="Add this skill to your list"
          onClick={handleAddSkill}
        >
          <PlusIcon className="h-3.5 w-3.5" />
          Add skill
        </Button>
      </div>

      {inputError ? (
        <p id="new-skill-error" role="alert" className="text-xs text-red-600">
          {inputError}
        </p>
      ) : null}

      {skills.length === 0 ? (
        <div
          className={`rounded-md border border-dashed bg-surface/70 px-4 py-5 text-center text-xs text-ink-muted ${listBorderClass}`}
        >
          No skills added yet.
        </div>
      ) : (
        <ol className={`overflow-hidden rounded-md border bg-white ${listBorderClass}`}>
          {skills.map((skill, index) => (
            <li
              key={skill.id}
              draggable
              onDragStart={(event) => handleDragStart(event, index)}
              onDragOver={handleDragOver}
              onDrop={(event) => handleDrop(event, index)}
              onDragEnd={() => setDraggedIndex(null)}
              className={`flex items-center justify-between gap-2 border-b border-border-subtle px-3 py-2.5 text-sm transition-[background-color] last:border-b-0 hover:bg-surface/70 ${
                draggedIndex === index ? 'bg-accent-soft opacity-60' : ''
              }`}
            >
              <div className="flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="cursor-grab text-ink-subtle active:cursor-grabbing"
                >
                  <DragGripIcon className="h-4 w-4" />
                </span>
                <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-surface text-xs font-semibold text-ink-muted">
                  {index + 1}
                </span>
                <span className="font-medium text-ink">{skill.label}</span>
              </div>

              <div className="flex items-center gap-1">
                <IconButton
                  onClick={() => handleMove(index, -1)}
                  disabled={index === 0}
                  label={`Move ${skill.label} up`}
                  tooltip="Move up"
                >
                  <ChevronUpIcon className="h-4 w-4" />
                </IconButton>
                <IconButton
                  onClick={() => handleMove(index, 1)}
                  disabled={index === skills.length - 1}
                  label={`Move ${skill.label} down`}
                  tooltip="Move down"
                >
                  <ChevronDownIcon className="h-4 w-4" />
                </IconButton>
                <IconButton
                  variant="danger"
                  onClick={() => handleRemove(skill.id)}
                  label={`Remove ${skill.label}`}
                  tooltip="Remove"
                >
                  <TrashIcon className="h-4 w-4" />
                </IconButton>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
