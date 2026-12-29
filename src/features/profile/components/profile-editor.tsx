import { RefreshIcon } from '../../../components/ui/icons';
import { Select } from '../../../components/ui/select';
import { COUNTRIES } from '../../../types/profile';
import { RETRY_COUNT, useProfileAutoSave, type SaveStatus } from '../hooks/use-profile-auto-save';
import { MAX_BIO_LENGTH } from '../model/validation';
import { NetworkSimulatorBar } from './network-simulator-bar';
import { SkillListEditor } from './skill-list-editor';

function formatSaveStatus(status: SaveStatus, retryAttempt: number): string {
  switch (status) {
    case 'idle':
      return 'All changes saved';
    case 'saving':
      return 'Saving...';
    case 'retrying':
      return `Retrying save (${retryAttempt}/${RETRY_COUNT})...`;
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
    : 'border-[#DCDCE4] focus:border-[#4945FF] focus:ring-[#4945FF]/20';
  return `mt-1.5 block w-full rounded-md border bg-white px-3 py-2 text-sm text-[#32324D] placeholder:text-[#8E8EA9] transition-shadow focus:outline-none focus:ring-2 ${borderClass}`;
}

export function ProfileEditor() {
  const {
    profile,
    fieldErrors,
    saveStatus,
    retryAttempt,
    isLoading,
    isLoadError,
    isRestoringDraft,
    updateField,
    markFieldTouched,
    retryNow,
    resetLocalState,
  } = useProfileAutoSave();

  if (isLoading) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-12">
        <p role="status" className="text-sm text-[#666687]">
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
        <p role="status" className="text-base font-medium text-[#32324D]">
          Restoring your unsaved changes...
        </p>
      </main>
    );
  }

  const statusTone =
    saveStatus === 'error'
      ? {
          pill: 'border-red-200 bg-red-50 text-red-700',
          dot: 'bg-red-600',
        }
      : saveStatus === 'saving' || saveStatus === 'retrying'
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
            <h1 className="text-2xl font-bold tracking-tight text-[#32324D]">Profile</h1>
            <p className="mt-0.5 text-sm text-[#666687]">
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
              {formatSaveStatus(saveStatus, retryAttempt)}
            </span>

            {saveStatus === 'error' ? (
              <button
                type="button"
                onClick={retryNow}
                className="inline-flex items-center gap-1.5 rounded-md bg-red-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-600/30"
              >
                <RefreshIcon className="h-3.5 w-3.5" />
                Retry now
              </button>
            ) : null}
          </div>
        </header>

        <section className="rounded-lg border border-[#EAEAEF] bg-white p-6 shadow-xs">
          <form onSubmit={(event) => event.preventDefault()} noValidate className="space-y-6">
            <div className="grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2">
              <div>
                <label htmlFor="fullName" className="block text-xs font-semibold text-[#32324D]">
                  Full name{' '}
                  <span aria-hidden="true" className="text-red-600">
                    *
                  </span>
                </label>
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
                  <p id="fullName-hint" className="mt-1.5 text-xs text-[#666687]">
                    At least 2 characters.
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="email" className="block text-xs font-semibold text-[#32324D]">
                  Email{' '}
                  <span aria-hidden="true" className="text-red-600">
                    *
                  </span>
                </label>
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
                  <p id="email-hint" className="mt-1.5 text-xs text-[#666687]">
                    Used for account notifications.
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="phone" className="block text-xs font-semibold text-[#32324D]">
                  Phone
                </label>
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
                  <p id="phone-hint" className="mt-1.5 text-xs text-[#666687]">
                    Optional. Include country code if outside your region.
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="country" className="block text-xs font-semibold text-[#32324D]">
                  Country{' '}
                  <span aria-hidden="true" className="text-red-600">
                    *
                  </span>
                </label>
                <Select
                  id="country"
                  value={profile.country}
                  placeholder="Select a country"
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
                <label
                  htmlFor="dateOfBirth"
                  className="block text-xs font-semibold text-[#32324D]"
                >
                  Date of birth{' '}
                  <span aria-hidden="true" className="text-red-600">
                    *
                  </span>
                </label>
                <input
                  id="dateOfBirth"
                  name="dateOfBirth"
                  type="date"
                  value={profile.dateOfBirth}
                  onChange={(event) => updateField('dateOfBirth', event.target.value)}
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
                  <p id="dateOfBirth-hint" className="mt-1.5 text-xs text-[#666687]">
                    Must be 18 or older.
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="newsletterOptIn"
                  className="block text-xs font-semibold text-[#32324D]"
                >
                  Newsletter opt-in
                </label>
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
                    className="grid h-[38px] w-full grid-cols-2 rounded-md border border-[#DCDCE4] bg-[#F6F6F9] p-0.5 text-xs font-semibold transition-shadow peer-focus-visible:border-[#4945FF] peer-focus-visible:ring-2 peer-focus-visible:ring-[#4945FF]/20"
                  >
                    <span
                      className={`flex items-center justify-center rounded-sm transition-colors ${
                        !profile.newsletterOptIn
                          ? 'bg-white text-red-600 shadow-2xs'
                          : 'text-[#666687]'
                      }`}
                    >
                      Off
                    </span>
                    <span
                      className={`flex items-center justify-center rounded-sm transition-colors ${
                        profile.newsletterOptIn
                          ? 'bg-white text-[#4945FF] shadow-2xs'
                          : 'text-[#666687]'
                      }`}
                    >
                      On
                    </span>
                  </div>
                </div>
                <p id="newsletterOptIn-hint" className="mt-1.5 text-xs text-[#666687]">
                  Receive occasional product updates by email.
                </p>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="bio" className="block text-xs font-semibold text-[#32324D]">
                  Bio
                </label>
                <span
                  className={`text-xs font-medium ${
                    profile.bio.length > MAX_BIO_LENGTH ? 'text-red-600' : 'text-[#666687]'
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
              onChange={(nextSkills) => updateField('skills', nextSkills)}
            />
          </form>
        </section>
      </main>

      <NetworkSimulatorBar onResetAll={resetLocalState} />
    </div>
  );
}
