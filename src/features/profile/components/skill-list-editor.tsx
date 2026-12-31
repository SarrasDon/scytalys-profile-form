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
import type { FieldSaveStatus } from '../model/profile-sync';
import { validateSkillLabel } from '../model/validation';
import { FieldSaveBadge, getFieldSaveBorderClassName } from './field-save-badge';
import { getFieldInputClassName } from './profile-field';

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
  const listBorderClass = getFieldSaveBorderClassName(saveStatus);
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
    <section
      aria-labelledby="skills-heading"
      className="grid grid-cols-1 gap-x-12 gap-y-5 py-8 md:grid-cols-[220px_1fr]"
    >
      <div>
        <div className="flex items-center gap-2">
          <h2 id="skills-heading" className="text-sm font-semibold text-ink">
            Skills{' '}
            <span className="font-mono font-normal tabular-nums text-ink-muted">
              ({skills.length})
            </span>
          </h2>
          <FieldSaveBadge status={saveStatus} />
        </div>
        <p className="mt-1 text-xs text-ink-muted">
          Order matters. Drag rows or use arrows to rank.
        </p>
      </div>

      <div className="space-y-3">
        <div>
          <div className="flex flex-col gap-2 sm:flex-row">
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
                className={getFieldInputClassName(Boolean(inputError))}
              />
            </div>
            <Button
              variant="primary"
              tooltip="Add this skill to your list"
              onClick={handleAddSkill}
            >
              <PlusIcon className="h-4 w-4" />
              Add skill
            </Button>
          </div>

          {inputError ? (
            <p id="new-skill-error" role="alert" className="mt-1.5 text-xs text-status-error-text">
              {inputError}
            </p>
          ) : null}
        </div>

        {skills.length === 0 ? (
          <p
            className={`rounded-md border border-dashed px-4 py-6 text-center text-xs text-ink-muted ${listBorderClass}`}
          >
            No skills added yet. Add a skill above to start ranking.
          </p>
        ) : (
          <ol
            className={`divide-y divide-separator overflow-hidden rounded-md border bg-surface ${listBorderClass}`}
          >
            {skills.map((skill, index) => (
              <li
                key={skill.id}
                draggable
                onDragStart={(event) => handleDragStart(event, index)}
                onDragOver={handleDragOver}
                onDrop={(event) => handleDrop(event, index)}
                onDragEnd={() => setDraggedIndex(null)}
                className={`flex min-h-10 items-center justify-between gap-2 px-3 py-2 text-sm transition-[background-color,opacity] hover:bg-surface-subtle ${
                  draggedIndex === index ? 'bg-accent-soft opacity-70' : ''
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className="shrink-0 cursor-grab text-ink-placeholder active:cursor-grabbing"
                  >
                    <DragGripIcon className="h-4 w-4" />
                  </span>
                  <span className="w-5 shrink-0 text-right font-mono text-xs tabular-nums text-ink-muted">
                    {index + 1}
                  </span>
                  <span className="min-w-0 break-words font-medium text-ink">{skill.label}</span>
                </div>

                <div className="flex shrink-0 items-center">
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
                  </div>
                  <div className="ml-2 border-l border-separator pl-2">
                    <IconButton
                      variant="danger"
                      onClick={() => handleRemove(skill.id)}
                      label={`Remove ${skill.label}`}
                      tooltip="Remove"
                    >
                      <TrashIcon className="h-4 w-4" />
                    </IconButton>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
