import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDebounceCallback, useLocalStorage } from 'usehooks-ts';
import {
  EMPTY_PROFILE,
  PROFILE_FIELDS,
  type PartialUpdate,
  type Profile,
  type ProfileField,
} from '../../../types/profile';
import { fetchProfile, patchProfile, profileKeys } from '../api/profile-api';
import {
  DRAFT_STORAGE_KEY,
  buildPartialUpdate,
  commitSavedPatch,
  createSyncState,
  mergeProfile,
  pruneMatchingOverrides,
  recordFieldEdit,
  type SyncState,
} from '../model/sync-state';
import { validateProfileField } from '../model/validation';

export type SaveState =
  | { readonly status: 'idle' }
  | { readonly status: 'saving' }
  | { readonly status: 'retrying'; readonly retryAttempt: number }
  | { readonly status: 'saved' }
  | { readonly status: 'error' };

export type FieldSaveStatus = 'unsaved' | 'error';

const TEXT_DEBOUNCE_MS = 500;
const DISCRETE_DEBOUNCE_MS = 150;
export const RETRY_COUNT = 3;

const TEXT_FIELDS = new Set<ProfileField>(['fullName', 'email', 'phone', 'bio']);

function getInvalidDraftFields(overrides: PartialUpdate): Partial<Record<ProfileField, boolean>> {
  const invalid: Partial<Record<ProfileField, boolean>> = {};
  for (const field of PROFILE_FIELDS) {
    if (field in overrides) {
      const value = overrides[field];
      if (
        value !== undefined &&
        validateProfileField(field, value as Profile[typeof field]) !== null
      ) {
        invalid[field] = true;
      }
    }
  }
  return invalid;
}

export function useProfileAutoSave() {
  const queryClient = useQueryClient();

  const [overrides, setStoredOverrides, removeStoredOverrides] = useLocalStorage<PartialUpdate>(
    DRAFT_STORAGE_KEY,
    {},
  );
  const [initialSyncState] = useState<SyncState>(() => createSyncState(overrides));
  const [touched, setTouched] = useState<Partial<Record<ProfileField, boolean>>>(() =>
    getInvalidDraftFields(initialSyncState.overrides),
  );
  const [saveState, setSaveState] = useState<SaveState>({ status: 'idle' });
  const [isRestoringDraft, setIsRestoringDraft] = useState(
    () => Object.keys(initialSyncState.overrides).length > 0,
  );

  const syncStateRef = useRef<SyncState>(initialSyncState);
  const flightRef = useRef({ inFlight: false, queued: false });
  const hasRestoredRef = useRef(false);

  const profileQuery = useQuery({
    queryKey: profileKeys.detail(),
    queryFn: fetchProfile,
  });

  const serverProfile = profileQuery.data ?? EMPTY_PROFILE;
  const serverProfileRef = useRef<Profile>(serverProfile);
  serverProfileRef.current = serverProfile;

  const profile = useMemo<Profile>(
    () => mergeProfile(serverProfile, overrides),
    [serverProfile, overrides],
  );

  const { mutateAsync } = useMutation({
    mutationFn: patchProfile,
    retry: (failureCount) => {
      if (failureCount >= RETRY_COUNT) {
        return false;
      }
      setSaveState({ status: 'retrying', retryAttempt: failureCount + 1 });
      return true;
    },
    retryDelay: (attemptIndex) => 1000 * 2 ** attemptIndex,
    onSuccess: (updatedProfile) => {
      queryClient.setQueryData(profileKeys.detail(), updatedProfile);
    },
  });

  const applySyncState = useCallback(
    (next: SyncState) => {
      syncStateRef.current = next;
      if (Object.keys(next.overrides).length === 0) {
        removeStoredOverrides();
      } else {
        setStoredOverrides(next.overrides);
      }
    },
    [removeStoredOverrides, setStoredOverrides],
  );

  const flush = useCallback(async (): Promise<void> => {
    const flight = flightRef.current;
    if (flight.inFlight) {
      flight.queued = true;
      return;
    }

    const { patch, sentRevisions } = buildPartialUpdate(
      syncStateRef.current,
      serverProfileRef.current,
    );

    if (Object.keys(patch).length === 0) {
      const pruned = pruneMatchingOverrides(syncStateRef.current, serverProfileRef.current);
      if (pruned !== syncStateRef.current) {
        applySyncState(pruned);
      }
      const hasDrafts = Object.keys(pruned.overrides).length > 0;
      setSaveState((prev) => {
        if (!hasDrafts) {
          return { status: 'idle' };
        }
        return prev.status === 'saving' ? { status: 'saved' } : prev;
      });
      return;
    }

    flight.inFlight = true;
    setSaveState({ status: 'saving' });

    try {
      const updated = await mutateAsync(patch);
      flight.inFlight = false;
      serverProfileRef.current = updated;
      applySyncState(commitSavedPatch(syncStateRef.current, sentRevisions));

      const hasMoreToSend =
        flight.queued ||
        Object.keys(buildPartialUpdate(syncStateRef.current, updated).patch).length > 0;

      if (hasMoreToSend) {
        flight.queued = false;
        void flush();
      } else {
        setSaveState({ status: 'saved' });
      }
    } catch {
      flight.inFlight = false;
      flight.queued = false;
      setSaveState({ status: 'error' });
    }
  }, [applySyncState, mutateAsync]);

  useEffect(() => {
    if (!profileQuery.isSuccess || hasRestoredRef.current) {
      return;
    }
    hasRestoredRef.current = true;

    if (!isRestoringDraft) {
      return;
    }

    let cancelled = false;
    void flush().finally(() => {
      if (!cancelled) {
        setIsRestoringDraft(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [profileQuery.isSuccess, isRestoringDraft, flush]);

  const scheduleTextSave = useDebounceCallback(flush, TEXT_DEBOUNCE_MS);
  const scheduleDiscreteSave = useDebounceCallback(flush, DISCRETE_DEBOUNCE_MS);

  const updateField = useCallback(
    <K extends ProfileField>(field: K, value: Profile[K]) => {
      applySyncState(
        recordFieldEdit(
          syncStateRef.current,
          field,
          value,
          serverProfileRef.current,
          flightRef.current.inFlight,
        ),
      );

      if (TEXT_FIELDS.has(field)) {
        scheduleDiscreteSave.cancel();
        scheduleTextSave();
      } else {
        scheduleTextSave.cancel();
        scheduleDiscreteSave();
      }
    },
    [applySyncState, scheduleDiscreteSave, scheduleTextSave],
  );

  const markFieldTouched = useCallback((field: ProfileField) => {
    setTouched((prev) => (prev[field] ? prev : { ...prev, [field]: true }));
  }, []);

  const retryNow = useCallback(() => {
    scheduleTextSave.cancel();
    scheduleDiscreteSave.cancel();
    void flush();
  }, [flush, scheduleDiscreteSave, scheduleTextSave]);

  const fieldErrors = useMemo(() => {
    const errors: Partial<Record<ProfileField, string>> = {};
    for (const field of PROFILE_FIELDS) {
      if (!touched[field]) {
        continue;
      }
      const message = validateProfileField(field, profile[field]);
      if (message !== null) {
        errors[field] = message;
      }
    }
    return errors;
  }, [profile, touched]);

  const fieldSaveStatus = useMemo(() => {
    const status: Partial<Record<ProfileField, FieldSaveStatus>> = {};
    const pendingStatus: FieldSaveStatus = saveState.status === 'error' ? 'error' : 'unsaved';
    for (const field of PROFILE_FIELDS) {
      if (!(field in overrides)) {
        continue;
      }
      if (validateProfileField(field, profile[field]) !== null) {
        continue;
      }
      status[field] = pendingStatus;
    }
    return status;
  }, [overrides, profile, saveState.status]);

  return {
    profile,
    fieldErrors,
    fieldSaveStatus,
    saveState,
    isLoading: profileQuery.isLoading,
    isLoadError: profileQuery.isError,
    isRestoringDraft,
    updateField,
    markFieldTouched,
    retryNow,
  };
}
