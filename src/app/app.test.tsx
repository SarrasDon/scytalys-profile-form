import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { patchMockServerProfile } from '../mocks/db';
import { App } from './app';

describe('App', () => {
  test('clears both Simulated Server and Draft state when Reset server and draft is clicked', async () => {
    patchMockServerProfile({ fullName: 'Ada Lovelace' });

    const { unmount } = render(<App />);
    const fullNameInput = await screen.findByLabelText(/full name/i);
    expect(fullNameInput).toHaveValue('Ada Lovelace');

    fireEvent.change(fullNameInput, { target: { value: 'Alan Turing' } });
    expect(fullNameInput).toHaveValue('Alan Turing');

    fireEvent.click(screen.getByRole('button', { name: /network simulator/i }));
    fireEvent.click(screen.getByRole('button', { name: /reset server and draft/i }));

    unmount();

    render(<App />);
    expect(await screen.findByLabelText(/full name/i)).toHaveValue('');
  });
});
