import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { MOCK_SERVER_PROFILE_KEY, patchMockServerProfile } from '../mocks/db';
import { App } from './app';

const DRAFT_STORAGE_KEY = 'scytalys:client-draft:profile';

describe('App', () => {
  test('clears both Simulated Server and Draft storage when Reset server and draft is clicked', async () => {
    patchMockServerProfile({ fullName: 'Ada Lovelace' });

    render(<App />);
    const fullNameInput = await screen.findByLabelText(/full name/i);

    fireEvent.change(fullNameInput, { target: { value: 'Alan Turing' } });
    expect(window.localStorage.getItem(MOCK_SERVER_PROFILE_KEY)).toContain('Ada Lovelace');
    expect(window.localStorage.getItem(DRAFT_STORAGE_KEY)).toContain('Alan Turing');

    fireEvent.click(screen.getByRole('button', { name: /network simulator/i }));
    fireEvent.click(screen.getByRole('button', { name: /reset server and draft/i }));

    expect(window.localStorage.getItem(MOCK_SERVER_PROFILE_KEY)).toBeNull();
    expect(window.localStorage.getItem(DRAFT_STORAGE_KEY)).toBeNull();
  });
});
