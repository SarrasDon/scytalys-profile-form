import { Button } from '../../../components/ui/button';
import { RefreshIcon } from '../../../components/ui/icons';
import { Select } from '../../../components/ui/select';
import { COUNTRIES } from '../../../types/profile';
import {
  RETRY_COUNT,
  useProfileAutoSave,
  type SaveState,
} from '../hooks/use-profile-auto-save';
import { MAX_BIO_LENGTH } from '../model/validation';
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
      <main className="mx-auto max-w-3xl px-4 py-12">
        <p role="status" className="text-sm text-ink-muted">
          Loading profile...
        </p>
      </main>
    );
  }

  if (isLoadError) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-12">
        <p role="alert" className="text-sm text-red-700">
          Could not load your profile. Reload the page to try again.
        </p>
      </main>
    );
  }

  if (isRestoringDraft) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-16 text-center">
        <p role="status" className="text-base font-medium text-ink">
          Restoring your unsaved changes...
        </p>
      </main>
    );
  }

  const statusTone =
    saveState.status === 'error'
      ? {
          pill: 'border-red-200 bg-red-50 text-red-700',
          dot: 'bg-red-600',
        }
      : saveState.status === 'saving' || saveState.status === 'retrying'
        ? {
            pill: 'border-amber-200 bg-amber-50 text-amber-800',
            dot: 'bg-amber-500',
          }
        : {
            pill: 'border-emerald-200 bg-emerald-50 text-emerald-800',
            dot: 'bg-emerald-600',
          };

  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Profile</h1>
          <p className="mt-0.5 text-sm text-ink-muted">
            Changes save automatically as you edit.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <span
            role="status"
            aria-live="polite"
            className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${statusTone.pill}`}
          >
            <span aria-hidden="true" className={`h-2 w-2 rounded-full ${statusTone.dot}`} />
            {formatSaveStatus(saveState)}
          </span>

          {saveState.status === 'error' ? (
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
      </header>

      <section className="rounded-lg border border-border-subtle bg-white p-6 shadow-xs">
        <form onSubmit={(event) => event.preventDefault()} noValidate className="space-y-6">
          <div className="grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2">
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
                  placeholder="Ada Lovelace"
                  value={profile.fullName}
                  onChange={(event) => updateField('fullName', event.target.value)}
                  onBlur={() => markFieldTouched('fullName')}
                  {...inputProps}
                />
              )}
            </ProfileField>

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
                  value={profile.dateOfBirth}
                  onChange={(event) => {
                    updateField('dateOfBirth', event.target.value);
                    markFieldTouched('dateOfBirth');
                  }}
                  onBlur={() => markFieldTouched('dateOfBirth')}
                  {...inputProps}
                />
              )}
            </ProfileField>

            <ProfileField
              id="newsletterOptIn"
              label="Newsletter opt-in"
              saveStatus={fieldSaveStatus.newsletterOptIn}
              hint="Receive occasional product updates by email."
            >
              {({ id, describedBy }) => (
                <div className="relative">
                  <input
                    id={id}
                    name={id}
                    type="checkbox"
                    checked={profile.newsletterOptIn}
                    onChange={(event) => updateField('newsletterOptIn', event.target.checked)}
                    aria-describedby={describedBy}
                    className="peer absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
                  />
                  <div
                    aria-hidden="true"
                    className="grid h-[38px] w-full grid-cols-2 rounded-md border border-border bg-surface p-0.5 text-xs font-semibold transition-shadow peer-focus-visible:border-accent peer-focus-visible:ring-2 peer-focus-visible:ring-accent/20"
                  >
                    <span
                      className={`flex items-center justify-center rounded-sm transition-colors ${
                        !profile.newsletterOptIn
                          ? 'bg-white text-red-600 shadow-2xs'
                          : 'text-ink-muted'
                      }`}
                    >
                      Off
                    </span>
                    <span
                      className={`flex items-center justify-center rounded-sm transition-colors ${
                        profile.newsletterOptIn
                          ? 'bg-white text-accent shadow-2xs'
                          : 'text-ink-muted'
                      }`}
                    >
                      On
                    </span>
                  </div>
                </div>
              )}
            </ProfileField>
          </div>

          <ProfileField
            id="bio"
            label="Bio"
            saveStatus={fieldSaveStatus.bio}
            error={fieldErrors.bio}
            headerTrailing={
              <span
                className={`text-xs font-medium ${
                  profile.bio.length > MAX_BIO_LENGTH ? 'text-red-600' : 'text-ink-muted'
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

          <SkillListEditor
            skills={profile.skills}
            saveStatus={fieldSaveStatus.skills}
            onChange={(nextSkills) => updateField('skills', nextSkills)}
          />
        </form>
      </section>
    </main>
  );
}
