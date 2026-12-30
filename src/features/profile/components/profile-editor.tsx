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
import { FieldSaveBadge } from './field-save-badge';
import { NetworkSimulatorBar } from './network-simulator-bar';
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

function getFieldInputClassName(hasError: boolean): string {
  const borderClass = hasError
    ? 'border-red-600 focus:border-red-600 focus:ring-red-600/20'
    : 'border-border focus:border-accent focus:ring-accent/20';
  return `mt-1.5 block w-full rounded-md border bg-white px-3 py-2 text-sm text-ink placeholder:text-ink-subtle transition-shadow focus:outline-none focus:ring-2 ${borderClass}`;
}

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
    <div className="min-h-screen pb-24">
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
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="fullName" className="block text-xs font-semibold text-ink">
                    Full name{' '}
                    <span aria-hidden="true" className="text-red-600">
                      *
                    </span>
                  </label>
                  <FieldSaveBadge status={fieldSaveStatus.fullName} />
                </div>
                <input
                  id="fullName"
                  name="fullName"
                  type="text"
                  placeholder="Ada Lovelace"
                  value={profile.fullName}
                  onChange={(event) => updateField('fullName', event.target.value)}
                  onBlur={() => markFieldTouched('fullName')}
                  aria-required="true"
                  aria-invalid={Boolean(fieldErrors.fullName)}
                  aria-describedby={fieldErrors.fullName ? 'fullName-error' : 'fullName-hint'}
                  className={getFieldInputClassName(Boolean(fieldErrors.fullName))}
                />
                {fieldErrors.fullName ? (
                  <p id="fullName-error" role="alert" className="mt-1.5 text-xs text-red-600">
                    {fieldErrors.fullName}
                  </p>
                ) : (
                  <p id="fullName-hint" className="mt-1.5 text-xs text-ink-muted">
                    At least 2 characters.
                  </p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="email" className="block text-xs font-semibold text-ink">
                    Email{' '}
                    <span aria-hidden="true" className="text-red-600">
                      *
                    </span>
                  </label>
                  <FieldSaveBadge status={fieldSaveStatus.email} />
                </div>
                <input
                  id="email"
                  name="email"
                  type="email"
                  placeholder="ada@example.com"
                  value={profile.email}
                  onChange={(event) => updateField('email', event.target.value)}
                  onBlur={() => markFieldTouched('email')}
                  aria-required="true"
                  aria-invalid={Boolean(fieldErrors.email)}
                  aria-describedby={fieldErrors.email ? 'email-error' : 'email-hint'}
                  className={getFieldInputClassName(Boolean(fieldErrors.email))}
                />
                {fieldErrors.email ? (
                  <p id="email-error" role="alert" className="mt-1.5 text-xs text-red-600">
                    {fieldErrors.email}
                  </p>
                ) : (
                  <p id="email-hint" className="mt-1.5 text-xs text-ink-muted">
                    Used for account notifications.
                  </p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="phone" className="block text-xs font-semibold text-ink">
                    Phone
                  </label>
                  <FieldSaveBadge status={fieldSaveStatus.phone} />
                </div>
                <input
                  id="phone"
                  name="phone"
                  type="tel"
                  placeholder="+30 210 123 4567"
                  value={profile.phone}
                  onChange={(event) => updateField('phone', event.target.value)}
                  onBlur={() => markFieldTouched('phone')}
                  aria-invalid={Boolean(fieldErrors.phone)}
                  aria-describedby={fieldErrors.phone ? 'phone-error' : 'phone-hint'}
                  className={getFieldInputClassName(Boolean(fieldErrors.phone))}
                />
                {fieldErrors.phone ? (
                  <p id="phone-error" role="alert" className="mt-1.5 text-xs text-red-600">
                    {fieldErrors.phone}
                  </p>
                ) : (
                  <p id="phone-hint" className="mt-1.5 text-xs text-ink-muted">
                    Optional. Include country code if outside your region.
                  </p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="country" className="block text-xs font-semibold text-ink">
                    Country{' '}
                    <span aria-hidden="true" className="text-red-600">
                      *
                    </span>
                  </label>
                  <FieldSaveBadge status={fieldSaveStatus.country} />
                </div>
                <Select
                  id="country"
                  value={profile.country}
                  placeholder="Select a country"
                  emptyMessage="No matching countries."
                  options={COUNTRY_OPTIONS}
                  required
                  hasError={Boolean(fieldErrors.country)}
                  describedBy={fieldErrors.country ? 'country-error' : undefined}
                  onChange={(nextValue) => updateField('country', nextValue)}
                  onBlur={() => markFieldTouched('country')}
                />
                {fieldErrors.country ? (
                  <p id="country-error" role="alert" className="mt-1.5 text-xs text-red-600">
                    {fieldErrors.country}
                  </p>
                ) : null}
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="dateOfBirth"
                    className="block text-xs font-semibold text-ink"
                  >
                    Date of birth{' '}
                    <span aria-hidden="true" className="text-red-600">
                      *
                    </span>
                  </label>
                  <FieldSaveBadge status={fieldSaveStatus.dateOfBirth} />
                </div>
                <input
                  id="dateOfBirth"
                  name="dateOfBirth"
                  type="date"
                  value={profile.dateOfBirth}
                  onChange={(event) => {
                    updateField('dateOfBirth', event.target.value);
                    markFieldTouched('dateOfBirth');
                  }}
                  onBlur={() => markFieldTouched('dateOfBirth')}
                  aria-required="true"
                  aria-invalid={Boolean(fieldErrors.dateOfBirth)}
                  aria-describedby={
                    fieldErrors.dateOfBirth ? 'dateOfBirth-error' : 'dateOfBirth-hint'
                  }
                  className={getFieldInputClassName(Boolean(fieldErrors.dateOfBirth))}
                />
                {fieldErrors.dateOfBirth ? (
                  <p id="dateOfBirth-error" role="alert" className="mt-1.5 text-xs text-red-600">
                    {fieldErrors.dateOfBirth}
                  </p>
                ) : (
                  <p id="dateOfBirth-hint" className="mt-1.5 text-xs text-ink-muted">
                    Must be 18 or older.
                  </p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="newsletterOptIn"
                    className="block text-xs font-semibold text-ink"
                  >
                    Newsletter opt-in
                  </label>
                  <FieldSaveBadge status={fieldSaveStatus.newsletterOptIn} />
                </div>
                <div className="relative mt-1.5">
                  <input
                    id="newsletterOptIn"
                    name="newsletterOptIn"
                    type="checkbox"
                    checked={profile.newsletterOptIn}
                    onChange={(event) => updateField('newsletterOptIn', event.target.checked)}
                    aria-describedby="newsletterOptIn-hint"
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
                <p id="newsletterOptIn-hint" className="mt-1.5 text-xs text-ink-muted">
                  Receive occasional product updates by email.
                </p>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <label htmlFor="bio" className="block text-xs font-semibold text-ink">
                    Bio
                  </label>
                  <FieldSaveBadge status={fieldSaveStatus.bio} />
                </div>
                <span
                  className={`text-xs font-medium ${
                    profile.bio.length > MAX_BIO_LENGTH ? 'text-red-600' : 'text-ink-muted'
                  }`}
                >
                  {profile.bio.length}/{MAX_BIO_LENGTH}
                </span>
              </div>
              <textarea
                id="bio"
                name="bio"
                rows={4}
                placeholder="Write a short introduction..."
                value={profile.bio}
                onChange={(event) => updateField('bio', event.target.value)}
                onBlur={() => markFieldTouched('bio')}
                aria-invalid={Boolean(fieldErrors.bio)}
                aria-describedby={fieldErrors.bio ? 'bio-error' : undefined}
                className={getFieldInputClassName(Boolean(fieldErrors.bio))}
              />
              {fieldErrors.bio ? (
                <p id="bio-error" role="alert" className="mt-1.5 text-xs text-red-600">
                  {fieldErrors.bio}
                </p>
              ) : null}
            </div>

            <SkillListEditor
              skills={profile.skills}
              saveStatus={fieldSaveStatus.skills}
              onChange={(nextSkills) => updateField('skills', nextSkills)}
            />
          </form>
        </section>
      </main>

      <NetworkSimulatorBar />
    </div>
  );
}
