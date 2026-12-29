import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import { Select, type SelectOption } from './select';

const COUNTRY_OPTIONS: readonly SelectOption[] = [
  { value: 'CA', label: 'Canada' },
  { value: 'DE', label: 'Germany' },
  { value: 'GR', label: 'Greece' },
  { value: 'US', label: 'United States' },
];

describe('Select searchable combobox', () => {
  test('filters options by name or code case-insensitively and shows an empty message when nothing matches', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <div>
        <label htmlFor="country">Country</label>
        <Select
          id="country"
          value=""
          placeholder="Select a country"
          emptyMessage="No matching countries."
          options={COUNTRY_OPTIONS}
          onChange={onChange}
        />
      </div>,
    );

    const input = screen.getByLabelText('Country');
    await user.click(input);
    await user.type(input, 'gr');

    expect(screen.getByRole('option', { name: 'Greece' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Canada' })).not.toBeInTheDocument();

    await user.clear(input);
    await user.type(input, 'de');

    expect(screen.getByRole('option', { name: 'Germany' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Greece' })).not.toBeInTheDocument();

    await user.clear(input);
    await user.type(input, 'atlantis');

    expect(screen.getByText('No matching countries.')).toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });

  test('commits a filtered option via keyboard and ignores unmatched text on Escape', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    const { rerender } = render(
      <div>
        <label htmlFor="country">Country</label>
        <Select
          id="country"
          value=""
          placeholder="Select a country"
          options={COUNTRY_OPTIONS}
          onChange={onChange}
        />
      </div>,
    );

    const input = screen.getByLabelText('Country');
    await user.click(input);
    await user.type(input, 'greece{Enter}');

    expect(onChange).toHaveBeenCalledWith('GR');

    rerender(
      <div>
        <label htmlFor="country">Country</label>
        <Select
          id="country"
          value="GR"
          placeholder="Select a country"
          options={COUNTRY_OPTIONS}
          onChange={onChange}
        />
      </div>,
    );

    expect(input).toHaveValue('Greece');

    await user.clear(input);
    await user.type(input, 'not-a-country{Escape}');

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(input).toHaveValue('Greece');
  });
});
