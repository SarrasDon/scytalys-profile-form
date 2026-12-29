import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  EMPTY_PROFILE,
  PROFILE_FIELDS,
  type FieldRevisions,
  type PartialUpdate,
  type Profile,
  type ProfileField,
} from '../../../types/profile';
import { fetchProfile, patchProfile, profileKeys } from '../api/profile-api';
import { clearDraft, readDraft, writeDraft } from '../model/draft-storage';
import {
  applyProfileOverrides,
  areProfileFieldValuesEqual,
  buildPartialUpdate,
  confirmSavedRevisions,
  createZeroFieldRevisions,
  pruneConfirmedOverrides,
  pruneMatchingOverrides,
} from '../model/sync-state';
import { validateProfileField } from '../model/validation';

export type SaveStatus = 'idle' | 'saving' | 'retrying' | 'saved' | 'error';

const TEXT_DEBOUNCE_MS = 500;
const DISCRETE_DEBOUNCE_MS = 150;
export const RETRY_COUNT = 3;

const TEXT_FIELDS = new Set<ProfileField>(['fullName', 'email', 'phone', 'bio']);

interface PatchRequest {
  readonly patch: PartialUpdate;
  readonly generation: number;
  readonly signal: AbortSignal;
}

function createInitialEditRevisions(draft: PartialUpdate): FieldRevisions {
  const revisions = createZeroFieldRevisions();
  for (const field of PROFILE_FIELDS) {
    if (field in draft) {
      revisions[field] = 1;
    }
  }
  return revisions;
}

export function useProfileAutoSave() {
  const queryClient = useQueryClient();

  const [initialDraft] = useState<PartialUpdate>(() => readDraft() ?? {});
  const [localOverrides, setLocalOverrides] = useState<PartialUpdate>(initialDraft);
  const [touched, setTouched] = useState<Partial<Record<ProfileField, boolean>>>({});
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [retryAttempt, setRetryAttempt] = useState(0);
  const [isRestoringDraft, setIsRestoringDraft] = useState(
    () => Object.keys(initialDraft).length > 0,
  );

  const editRevisionsRef = useRef<FieldRevisions>(createInitialEditRevisions(initialDraft));
  const savedRevisionsRef = useRef<FieldRevisions>(createZeroFieldRevisions());
  const localOverridesRef = useRef<PartialUpdate>(localOverrides);
  const inFlightRef = useRef(false);
  const pendingFlushRef = useRef(false);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const restoredOnceRef = useRef(false);
  const resetGenerationRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);

  const profileQuery = useQuery({
    queryKey: profileKeys.detail(),
    queryFn: fetchProfile,
  });

  const serverProfile = profileQuery.data ?? EMPTY_PROFILE;
  const serverProfileRef = useRef<Profile>(serverProfile);
  serverProfileRef.current = serverProfile;
  localOverridesRef.current = localOverrides;

  const profile = useMemo<Profile>(
    () => applyProfileOverrides(serverProfile, localOverrides),
    [serverProfile, localOverrides],
  );

  const patchMutation = useMutation({
    mutationFn: ({ patch, signal }: PatchRequest) => patchProfile(patch, signal),
    retry: (failureCount, error) => {
      if (
        typeof error === 'object' &&
        error !== null &&
        'name' in error &&
        error.name === 'AbortError'
      ) {
        return false;
      }
      if (failureCount < RETRY_COUNT) {
        setRetryAttempt(failureCount + 1);
        setSaveStatus('retrying');
        return true;
      }
      return false;
    },
    retryDelay: (attemptIndex) => 1000 * 2 ** attemptIndex,
    onSuccess: (updatedProfile, variables) => {
      if (variables.generation !== resetGenerationRef.current) {
        return;
      }
      queryClient.setQueryData(profileKeys.detail(), updatedProfile);
    },
  });

  const mutateAsyncRef = useRef(patchMutation.mutateAsync);
  mutateAsyncRef.current = patchMutation.mutateAsync;

  const computeCurrentProfile = useCallback(
    (): Profile => applyProfileOverrides(serverProfileRef.current, localOverridesRef.current),
    [],
  );

  const flush = useCallback(async (): Promise<void> => {
    if (inFlightRef.current) {
      pendingFlushRef.current = true;
      return;
    }

    const { patch, sentRevisions } = buildPartialUpdate({
      current: computeCurrentProfile(),
      serverProfile: serverProfileRef.current,
      editRevisions: editRevisionsRef.current,
      savedRevisions: savedRevisionsRef.current,
    });

    if (Object.keys(patch).length === 0) {
      const remainingOverrides = pruneMatchingOverrides(
        localOverridesRef.current,
        serverProfileRef.current,
      );
      if (Object.keys(remainingOverrides).length !== Object.keys(localOverridesRef.current).length) {
        localOverridesRef.current = remainingOverrides;
        setLocalOverrides(remainingOverrides);
        writeDraft(remainingOverrides);
      }
      if (Object.keys(remainingOverrides).length === 0) {
        setRetryAttempt(0);
        setSaveStatus('idle');
      }
      return;
    }

    const generation = resetGenerationRef.current;
    const controller = new AbortController();
    abortControllerRef.current = controller;

    inFlightRef.current = true;
    setRetryAttempt(0);
    setSaveStatus('saving');

    try {
      const updated = await mutateAsyncRef.current({
        patch,
        generation,
        signal: controller.signal,
      });

      if (generation !== resetGenerationRef.current) {
        return;
      }

      abortControllerRef.current = null;
      serverProfileRef.current = updated;
      savedRevisionsRef.current = confirmSavedRevisions(savedRevisionsRef.current, sentRevisions);

      // Keep local overrides for any field edited again while this request was in flight.
      const remainingOverrides = pruneConfirmedOverrides(
        localOverridesRef.current,
        editRevisionsRef.current,
        savedRevisionsRef.current,
      );

      localOverridesRef.current = remainingOverrides;
      setLocalOverrides(remainingOverrides);
      writeDraft(remainingOverrides);

      inFlightRef.current = false;

      const nextCheck = buildPartialUpdate({
        current: computeCurrentProfile(),
        serverProfile: serverProfileRef.current,
        editRevisions: editRevisionsRef.current,
        savedRevisions: savedRevisionsRef.current,
      });

      if (pendingFlushRef.current || Object.keys(nextCheck.patch).length > 0) {
        pendingFlushRef.current = false;
        void flush();
      } else {
        setRetryAttempt(0);
        setSaveStatus('saved');
      }
    } catch {
      if (generation !== resetGenerationRef.current) {
        return;
      }
      abortControllerRef.current = null;
      inFlightRef.current = false;
      pendingFlushRef.current = false;
      setRetryAttempt(0);
      setSaveStatus('error');
    }
  }, [computeCurrentProfile]);

  useEffect(() => {
    if (!profileQuery.isSuccess || restoredOnceRef.current) {
      return;
    }
    restoredOnceRef.current = true;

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

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current !== null) {
        clearTimeout(debounceTimerRef.current);
      }
      abortControllerRef.current?.abort();
    };
  }, []);

  const scheduleFlush = useCallback(
    (delayMs: number) => {
      if (debounceTimerRef.current !== null) {
        clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = setTimeout(() => {
        debounceTimerRef.current = null;
        void flush();
      }, delayMs);
    },
    [flush],
  );

  const updateField = useCallback(
    <K extends ProfileField>(field: K, value: Profile[K]) => {
      editRevisionsRef.current = {
        ...editRevisionsRef.current,
        [field]: editRevisionsRef.current[field] + 1,
      };

      const nextOverrides: PartialUpdate = { ...localOverridesRef.current };
      if (
        !inFlightRef.current &&
        areProfileFieldValuesEqual(field, value, serverProfileRef.current[field])
      ) {
        delete nextOverrides[field];
      } else {
        nextOverrides[field] = value;
      }
      localOverridesRef.current = nextOverrides;
      setLocalOverrides(nextOverrides);
      writeDraft(nextOverrides);

      const delayMs = TEXT_FIELDS.has(field) ? TEXT_DEBOUNCE_MS : DISCRETE_DEBOUNCE_MS;
      scheduleFlush(delayMs);
    },
    [scheduleFlush],
  );

  const markFieldTouched = useCallback((field: ProfileField) => {
    setTouched((prev) => (prev[field] ? prev : { ...prev, [field]: true }));
  }, []);

  const retryNow = useCallback(() => {
    if (debounceTimerRef.current !== null) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    void flush();
  }, [flush]);

  const resetLocalState = useCallback(async () => {
    resetGenerationRef.current += 1;
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    if (debounceTimerRef.current !== null) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    inFlightRef.current = false;
    pendingFlushRef.current = false;
    editRevisionsRef.current = createZeroFieldRevisions();
    savedRevisionsRef.current = createZeroFieldRevisions();
    localOverridesRef.current = {};
    setLocalOverrides({});
    setTouched({});
    setSaveStatus('idle');
    setRetryAttempt(0);
    setIsRestoringDraft(false);
    clearDraft();
    await queryClient.invalidateQueries({ queryKey: profileKeys.detail() });
  }, [queryClient]);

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

  return {
    profile,
    fieldErrors,
    saveStatus,
    retryAttempt,
    isLoading: profileQuery.isLoading,
    isLoadError: profileQuery.isError,
    isRestoringDraft,
    updateField,
    markFieldTouched,
    retryNow,
    resetLocalState,
  };
}
