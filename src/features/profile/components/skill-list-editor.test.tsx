import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import { TooltipProvider } from '../../../components/ui/tooltip';
import type { Skill } from '../../../types/profile';
import { SkillListEditor } from './skill-list-editor';

function renderSkillListEditor(props: {
  skills: readonly Skill[];
}) {
  const onChange = vi.fn<(nextSkills: Skill[]) => void>();
  const utils = render(
    <TooltipProvider>
      <SkillListEditor
        skills={props.skills}
        saveStatus={undefined}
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

  test('reorders skills via drag-and-drop, sets transfer data, and prevents default drop navigation', () => {
    const { onChange } = renderSkillListEditor({
      skills: [
        { id: 's1', label: 'React' },
        { id: 's2', label: 'TypeScript' },
      ],
    });

    const reactItem = screen.getByText('React').closest('li');
    const tsItem = screen.getByText('TypeScript').closest('li');
    expect(reactItem).not.toBeNull();
    expect(tsItem).not.toBeNull();

    const dataTransfer = { setData: vi.fn() };

    fireEvent.dragStart(reactItem as HTMLLIElement, { dataTransfer });
    expect(dataTransfer.setData).toHaveBeenCalledWith('text/plain', '0');

    fireEvent.dragOver(tsItem as HTMLLIElement);
    const dropNotCancelled = fireEvent.drop(tsItem as HTMLLIElement);
    expect(dropNotCancelled).toBe(false);

    expect(onChange).toHaveBeenCalledWith([
      { id: 's2', label: 'TypeScript' },
      { id: 's1', label: 'React' },
    ]);
  });
});
