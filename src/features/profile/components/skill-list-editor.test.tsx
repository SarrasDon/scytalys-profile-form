import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import { TooltipProvider } from '../../../components/ui/tooltip';
import type { Skill } from '../../../types/profile';
import type { FieldSaveStatus } from '../hooks/use-profile-auto-save';
import { SkillListEditor } from './skill-list-editor';

function renderSkillListEditor(props: {
  skills: readonly Skill[];
  saveStatus?: FieldSaveStatus | undefined;
}) {
  const onChange = vi.fn<(nextSkills: Skill[]) => void>();
  const utils = render(
    <TooltipProvider>
      <SkillListEditor
        skills={props.skills}
        saveStatus={props.saveStatus}
        onChange={onChange}
      />
    </TooltipProvider>,
  );
  return { ...utils, onChange };
}

describe('SkillListEditor', () => {
  test('shows validation errors for blank and case-insensitive duplicate skills and clears the error while typing', async () => {
    const user = userEvent.setup();
    const { onChange } = renderSkillListEditor({
      skills: [{ id: 's1', label: 'TypeScript' }],
    });

    const input = screen.getByLabelText('Add a skill');
    const addButton = screen.getByRole('button', { name: /^add skill$/i });

    expect(input).toHaveAttribute('aria-invalid', 'false');
    expect(input).not.toHaveAttribute('aria-describedby');

    await user.click(addButton);

    expect(screen.getByRole('alert')).toHaveTextContent('Enter a skill name.');
    expect(screen.getByRole('alert')).toHaveAttribute('id', 'new-skill-error');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAttribute('aria-describedby', 'new-skill-error');
    expect(onChange).not.toHaveBeenCalled();

    await user.type(input, 'typescript');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(input).toHaveAttribute('aria-invalid', 'false');

    await user.click(addButton);
    expect(screen.getByRole('alert')).toHaveTextContent('Skill already added.');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(onChange).not.toHaveBeenCalled();
  });

  test('submits a trimmed skill when pressing Enter and resets the input', async () => {
    const user = userEvent.setup();
    const { onChange } = renderSkillListEditor({
      skills: [{ id: 's1', label: 'React' }],
    });

    const input = screen.getByLabelText('Add a skill');
    await user.type(input, '  GraphQL  {Enter}');

    expect(onChange).toHaveBeenCalledTimes(1);
    const updatedSkills = onChange.mock.calls[0]?.[0];
    expect(updatedSkills).toHaveLength(2);
    expect(updatedSkills?.[0]).toEqual({ id: 's1', label: 'React' });
    expect(updatedSkills?.[1]?.label).toBe('GraphQL');
    expect(updatedSkills?.[1]?.id).toBeTruthy();
    expect(input).toHaveValue('');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  test('reorders and removes skills with stable IDs and disables boundary move buttons', async () => {
    const user = userEvent.setup();
    const skills: Skill[] = [
      { id: 's1', label: 'React' },
      { id: 's2', label: 'TypeScript' },
      { id: 's3', label: 'Node.js' },
    ];
    const { onChange } = renderSkillListEditor({ skills });

    expect(screen.getByRole('button', { name: 'Move React up' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Move Node.js down' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Move TypeScript up' }));
    expect(onChange).toHaveBeenNthCalledWith(1, [
      { id: 's2', label: 'TypeScript' },
      { id: 's1', label: 'React' },
      { id: 's3', label: 'Node.js' },
    ]);

    await user.click(screen.getByRole('button', { name: 'Move React down' }));
    expect(onChange).toHaveBeenNthCalledWith(2, [
      { id: 's2', label: 'TypeScript' },
      { id: 's1', label: 'React' },
      { id: 's3', label: 'Node.js' },
    ]);

    await user.click(screen.getByRole('button', { name: 'Remove TypeScript' }));
    expect(onChange).toHaveBeenNthCalledWith(3, [
      { id: 's1', label: 'React' },
      { id: 's3', label: 'Node.js' },
    ]);
  });

  test('shows Unsaved and Not saved badges for empty and populated lists', () => {
    const { rerender } = renderSkillListEditor({
      skills: [],
      saveStatus: undefined,
    });

    expect(screen.queryByText('Unsaved')).not.toBeInTheDocument();
    expect(screen.queryByText('Not saved')).not.toBeInTheDocument();

    rerender(
      <TooltipProvider>
        <SkillListEditor skills={[]} saveStatus="unsaved" onChange={vi.fn()} />
      </TooltipProvider>,
    );
    expect(screen.getByText('Unsaved')).toBeInTheDocument();

    rerender(
      <TooltipProvider>
        <SkillListEditor
          skills={[{ id: 's1', label: 'React' }]}
          saveStatus="error"
          onChange={vi.fn()}
        />
      </TooltipProvider>,
    );
    expect(screen.getByText('Not saved')).toBeInTheDocument();
  });
});
