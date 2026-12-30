import { render, screen } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { ProfileField } from './profile-field';

describe('ProfileField', () => {
  test('connects the label and applies aria-required only when required', () => {
    const { rerender } = render(
      <ProfileField id="fullName" label="Full name" required saveStatus={undefined}>
        {({ inputProps }) => <input type="text" {...inputProps} />}
      </ProfileField>,
    );

    const requiredInput = screen.getByLabelText(/full name/i);
    expect(requiredInput).toHaveAttribute('id', 'fullName');
    expect(requiredInput).toHaveAttribute('name', 'fullName');
    expect(requiredInput).toHaveAttribute('aria-required', 'true');
    expect(requiredInput).toHaveAttribute('aria-invalid', 'false');
    expect(requiredInput).not.toHaveAttribute('aria-describedby');
    expect(screen.getByText('*')).toHaveAttribute('aria-hidden', 'true');

    rerender(
      <ProfileField id="phone" label="Phone" saveStatus={undefined}>
        {({ inputProps }) => <input type="tel" {...inputProps} />}
      </ProfileField>,
    );

    const optionalInput = screen.getByLabelText('Phone');
    expect(optionalInput).not.toHaveAttribute('aria-required');
    expect(screen.queryByText('*')).not.toBeInTheDocument();
  });

  test('renders hint when valid, swaps to an alert error when invalid, and passes matching metadata to custom controls', () => {
    const { rerender } = render(
      <ProfileField
        id="email"
        label="Email"
        required
        saveStatus={undefined}
        hint="Used for account notifications."
      >
        {({ inputProps, id, describedBy, hasError, required }) => (
          <div>
            <input type="email" {...inputProps} />
            <span
              data-testid="meta"
              data-id={id}
              data-described-by={describedBy ?? ''}
              data-has-error={String(hasError)}
              data-required={String(required)}
            />
          </div>
        )}
      </ProfileField>,
    );

    const input = screen.getByLabelText(/email/i);
    expect(input).toHaveAttribute('aria-invalid', 'false');
    expect(input).toHaveAttribute('aria-describedby', 'email-hint');
    expect(screen.getByText('Used for account notifications.')).toHaveAttribute('id', 'email-hint');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    const meta = screen.getByTestId('meta');
    expect(meta).toHaveAttribute('data-id', 'email');
    expect(meta).toHaveAttribute('data-described-by', 'email-hint');
    expect(meta).toHaveAttribute('data-has-error', 'false');
    expect(meta).toHaveAttribute('data-required', 'true');

    rerender(
      <ProfileField
        id="email"
        label="Email"
        required
        saveStatus={undefined}
        hint="Used for account notifications."
        error="Enter a valid email address."
      >
        {({ inputProps, id, describedBy, hasError, required }) => (
          <div>
            <input type="email" {...inputProps} />
            <span
              data-testid="meta"
              data-id={id}
              data-described-by={describedBy ?? ''}
              data-has-error={String(hasError)}
              data-required={String(required)}
            />
          </div>
        )}
      </ProfileField>,
    );

    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAttribute('aria-describedby', 'email-error');
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a valid email address.');
    expect(screen.getByRole('alert')).toHaveAttribute('id', 'email-error');
    expect(screen.queryByText('Used for account notifications.')).not.toBeInTheDocument();

    expect(meta).toHaveAttribute('data-described-by', 'email-error');
    expect(meta).toHaveAttribute('data-has-error', 'true');
  });

  test('renders save status badges and groups label with badge on the left when headerTrailing is provided', () => {
    const { rerender } = render(
      <ProfileField id="fullName" label="Full name" saveStatus={undefined}>
        {({ inputProps }) => <input type="text" {...inputProps} />}
      </ProfileField>,
    );

    expect(screen.queryByText('Unsaved')).not.toBeInTheDocument();
    expect(screen.queryByText('Not saved')).not.toBeInTheDocument();

    rerender(
      <ProfileField id="fullName" label="Full name" saveStatus="unsaved">
        {({ inputProps }) => <input type="text" {...inputProps} />}
      </ProfileField>,
    );

    const unsavedBadge = screen.getByText('Unsaved');
    const labelWithoutTrailing = screen.getByText('Full name');
    expect(labelWithoutTrailing.parentElement).toBe(unsavedBadge.parentElement);

    rerender(
      <ProfileField
        id="bio"
        label="Bio"
        saveStatus="error"
        headerTrailing={<span>12/500</span>}
      >
        {({ inputProps }) => <textarea {...inputProps} />}
      </ProfileField>,
    );

    const notSavedBadge = screen.getByText('Not saved');
    const bioLabel = screen.getByText('Bio');
    const counter = screen.getByText('12/500');
    expect(bioLabel.parentElement).toBe(notSavedBadge.parentElement);
    expect(bioLabel.parentElement).not.toBe(counter.parentElement);
    expect(bioLabel.parentElement?.parentElement).toBe(counter.parentElement);
  });
});
