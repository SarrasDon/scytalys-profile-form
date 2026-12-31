import { Button } from '../../../components/ui/button';
import { AlertCircleIcon, CheckIcon, RefreshIcon } from '../../../components/ui/icons';
import { Select } from '../../../components/ui/select';
import { COUNTRIES } from '../../../types/profile';
import { RETRY_COUNT, useProfileAutoSave } from '../hooks/use-profile-auto-save';
import type { SaveState } from '../model/profile-sync';
import { MAX_BIO_LENGTH } from '../model/validation';
import { FieldSaveBadge } from './field-save-badge';
import { ProfileField } from './profile-field';
import { SkillListEditor } from './skill-list-editor';

function formatSaveStatus(saveState: SaveState): string {
  switch (saveState.status) {
    case 'idle':
      return 'All changes saved';
    case 'saving':
      return 'Saving...';
    case 'retrying':
      return `Retrying save (${saveState.retryAttempt}/${RETRY_COUNT})...`;
    case 'saved':
      return 'Saved';
    case 'error':
      return 'Error saving';
  }
}

const COUNTRY_OPTIONS = COUNTRIES.map((country) => ({
  value: country.code,
  label: country.name,
}));

export function ProfileEditor() {
  const {
    profile,
    fieldErrors,
    fieldSaveStatus,
    saveState,
    isLoading,
    isLoadError,
    isRestoringDraft,
    updateField,
    markFieldTouched,
    retryNow,
  } = useProfileAutoSave();

  if (isLoading) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <p role="status" className="text-sm text-ink-muted">
          Loading profile...
        </p>
      </main>
    );
  }

  if (isLoadError) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <p role="alert" className="text-sm text-status-error-text">
          Could not load your profile. Reload the page to try again.
        </p>
      </main>
    );
  }

  if (isRestoringDraft) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-16 text-center sm:px-6">
        <p role="status" className="text-base font-medium text-ink">
          Restoring your unsaved changes...
        </p>
      </main>
    );
  }

  const isError = saveState.status === 'error';
  const isBusy = saveState.status === 'saving' || saveState.status === 'retrying';
  const isIdle = saveState.status === 'idle';

  const statusToneClass = isError
    ? 'border-status-error-border bg-status-error-bg text-status-error-text'
    : isBusy
      ? 'border-status-pending-border bg-status-pending-bg text-status-pending-text'
      : isIdle
        ? 'border-separator bg-canvas text-ink-muted'
        : 'border-status-saved-border bg-status-saved-bg text-status-saved-text';

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-separator bg-canvas">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <h1 className="text-lg font-semibold tracking-tight text-ink">Profile</h1>

          <div className="flex items-center gap-2">
            <span
              role="status"
              aria-live="polite"
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium tabular-nums ${statusToneClass}`}
            >
              {isError ? (
                <AlertCircleIcon className="h-3.5 w-3.5 shrink-0" />
              ) : isBusy ? (
                <RefreshIcon className="h-3.5 w-3.5 shrink-0 motion-safe:animate-spin" />
              ) : (
                <CheckIcon className="h-3.5 w-3.5 shrink-0" />
              )}
              {formatSaveStatus(saveState)}
            </span>

            {isError ? (
              <Button
                variant="danger"
                size="sm"
                tooltip="Retry saving pending changes"
                onClick={retryNow}
              >
                <RefreshIcon className="h-3.5 w-3.5" />
                Retry now
              </Button>
            ) : null}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 sm:px-6">
        <form onSubmit={(event) => event.preventDefault()} noValidate className="divide-y divide-separator">
          <section
            aria-labelledby="personal-details-heading"
            className="grid grid-cols-1 gap-x-12 gap-y-5 py-8 md:grid-cols-[220px_1fr]"
          >
            <div>
              <h2 id="personal-details-heading" className="text-sm font-semibold text-ink">
                Personal details
              </h2>
              <p className="mt-1 text-xs text-ink-muted">Identity and contact information.</p>
            </div>

            <div className="grid grid-cols-1 gap-x-4 gap-y-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <ProfileField
                  id="fullName"
                  label="Full name"
                  required
                  saveStatus={fieldSaveStatus.fullName}
                  error={fieldErrors.fullName}
                  hint="At least 2 characters."
                >
                  {({ inputProps }) => (
                    <input
                      type="text"
                      autoComplete="name"
                      placeholder="Ada Lovelace"
                      value={profile.fullName}
                      onChange={(event) => updateField('fullName', event.target.value)}
                      onBlur={() => markFieldTouched('fullName')}
                      {...inputProps}
                    />
                  )}
                </ProfileField>
              </div>

              <ProfileField
                id="email"
                label="Email"
                required
                saveStatus={fieldSaveStatus.email}
                error={fieldErrors.email}
                hint="Used for account notifications."
              >
                {({ inputProps }) => (
                  <input
                    type="email"
                    autoComplete="email"
                    placeholder="ada@example.com"
                    value={profile.email}
                    onChange={(event) => updateField('email', event.target.value)}
                    onBlur={() => markFieldTouched('email')}
                    {...inputProps}
                  />
                )}
              </ProfileField>

              <ProfileField
                id="phone"
                label="Phone"
                saveStatus={fieldSaveStatus.phone}
                error={fieldErrors.phone}
                hint="Optional. Include country code if outside your region."
              >
                {({ inputProps }) => (
                  <input
                    type="tel"
                    autoComplete="tel"
                    placeholder="+30 210 123 4567"
                    value={profile.phone}
                    onChange={(event) => updateField('phone', event.target.value)}
                    onBlur={() => markFieldTouched('phone')}
                    {...inputProps}
                  />
                )}
              </ProfileField>

              <ProfileField
                id="country"
                label="Country"
                required
                saveStatus={fieldSaveStatus.country}
                error={fieldErrors.country}
              >
                {({ id, describedBy, hasError, required }) => (
                  <Select
                    id={id}
                    value={profile.country}
                    placeholder="Select a country"
                    emptyMessage="No matching countries."
                    options={COUNTRY_OPTIONS}
                    required={required}
                    hasError={hasError}
                    describedBy={describedBy}
                    onChange={(nextValue) => updateField('country', nextValue)}
                    onBlur={() => markFieldTouched('country')}
                  />
                )}
              </ProfileField>

              <ProfileField
                id="dateOfBirth"
                label="Date of birth"
                required
                saveStatus={fieldSaveStatus.dateOfBirth}
                error={fieldErrors.dateOfBirth}
                hint="Must be 18 or older."
              >
                {({ inputProps }) => (
                  <input
                    type="date"
                    autoComplete="bday"
                    value={profile.dateOfBirth}
                    onChange={(event) => updateField('dateOfBirth', event.target.value)}
                    onBlur={() => markFieldTouched('dateOfBirth')}
                    {...inputProps}
                  />
                )}
              </ProfileField>
            </div>
          </section>

          <section
            aria-labelledby="about-preferences-heading"
            className="grid grid-cols-1 gap-x-12 gap-y-5 py-8 md:grid-cols-[220px_1fr]"
          >
            <div>
              <h2 id="about-preferences-heading" className="text-sm font-semibold text-ink">
                About
              </h2>
              <p className="mt-1 text-xs text-ink-muted">Short bio and email updates.</p>
            </div>

            <div className="space-y-6">
              <ProfileField
                id="bio"
                label="Bio"
                saveStatus={fieldSaveStatus.bio}
                error={fieldErrors.bio}
                headerTrailing={
                  <span
                    className={`font-mono text-xs font-medium tabular-nums ${
                      profile.bio.length > MAX_BIO_LENGTH
                        ? 'text-status-error-text'
                        : 'text-ink-muted'
                    }`}
                  >
                    {profile.bio.length}/{MAX_BIO_LENGTH}
                  </span>
                }
              >
                {({ inputProps }) => (
                  <textarea
                    rows={4}
                    placeholder="Write a short introduction..."
                    value={profile.bio}
                    onChange={(event) => updateField('bio', event.target.value)}
                    onBlur={() => markFieldTouched('bio')}
                    {...inputProps}
                  />
                )}
              </ProfileField>

              <div className="flex items-center justify-between gap-4 border-t border-separator pt-5">
                <div>
                  <div className="flex items-center gap-2">
                    <label htmlFor="newsletterOptIn" className="text-sm font-semibold text-ink">
                      Newsletter opt-in
                    </label>
                    <FieldSaveBadge status={fieldSaveStatus.newsletterOptIn} />
                  </div>
                  <p id="newsletterOptIn-hint" className="mt-0.5 text-xs text-ink-muted">
                    Receive occasional product updates by email.
                  </p>
                </div>

                <div className="relative inline-flex h-6 w-11 shrink-0 items-center">
                  <input
                    id="newsletterOptIn"
                    name="newsletterOptIn"
                    type="checkbox"
                    role="switch"
                    checked={profile.newsletterOptIn}
                    onChange={(event) => updateField('newsletterOptIn', event.target.checked)}
                    aria-describedby="newsletterOptIn-hint"
                    className="peer absolute -inset-2.5 z-10 cursor-pointer opacity-0"
                  />
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none relative block h-6 w-11 rounded-full transition-colors duration-200 peer-focus-visible:ring-2 peer-focus-visible:ring-accent-ring peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-canvas ${
                      profile.newsletterOptIn ? 'bg-switch-on' : 'bg-switch-off'
                    }`}
                  >
                    <span
                      className={`block h-5 w-5 translate-y-0.5 rounded-full shadow-xs transition-transform duration-200 ${
                        profile.newsletterOptIn
                          ? 'translate-x-[22px] bg-switch-thumb-on'
                          : 'translate-x-0.5 bg-switch-thumb-off'
                      }`}
                    />
                  </span>
                </div>
              </div>
            </div>
          </section>

          <SkillListEditor
            skills={profile.skills}
            saveStatus={fieldSaveStatus.skills}
            onChange={(nextSkills) => updateField('skills', nextSkills)}
          />
        </form>
      </main>
    </>
  );
}
