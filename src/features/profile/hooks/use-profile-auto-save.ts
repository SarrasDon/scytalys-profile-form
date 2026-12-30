import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { EMPTY_PROFILE, type PartialUpdate, type Profile } from '../../../types/profile';
import { fetchProfile, patchProfile, profileKeys } from '../api/profile-api';
import { createLocalStorageDraftStorage, createProfileSync } from '../model/profile-sync';

export const RETRY_COUNT = 3;

interface SaveMutationVariables {
  readonly patch: PartialUpdate;
  readonly mountGeneration: number;
}

class StaleSaveError extends Error {}

export function useProfileAutoSave() {
  const queryClient = useQueryClient();
  const mountGenerationRef = useRef(0);
  const onRetryRef = useRef<((retryAttempt: number) => void) | null>(null);

  const profileQuery = useQuery({
    queryKey: profileKeys.detail(),
    queryFn: fetchProfile,
  });

  const { mutateAsync } = useMutation({
    mutationFn: async ({ patch, mountGeneration }: SaveMutationVariables) => {
      if (mountGeneration !== mountGenerationRef.current) {
        throw new StaleSaveError();
      }
      try {
        return await patchProfile(patch);
      } catch (error) {
        if (mountGeneration !== mountGenerationRef.current) {
          throw new StaleSaveError();
        }
        throw error;
      }
    },
    retry: (failureCount, error) => {
      if (error instanceof StaleSaveError || failureCount >= RETRY_COUNT) {
        return false;
      }
      onRetryRef.current?.(failureCount + 1);
      return true;
    },
    retryDelay: (attemptIndex) => 1000 * 2 ** attemptIndex,
    onSuccess: (updatedProfile, { mountGeneration }) => {
      if (mountGeneration !== mountGenerationRef.current) {
        return;
      }
      queryClient.setQueryData(profileKeys.detail(), updatedProfile);
    },
  });

  const [sync] = useState(() =>
    createProfileSync({
      storage: createLocalStorageDraftStorage(),
      getServerProfile: () =>
        queryClient.getQueryData<Profile>(profileKeys.detail()) ?? EMPTY_PROFILE,
      savePatch: async (patch, { onRetry }) => {
        const mountGeneration = mountGenerationRef.current;
        onRetryRef.current = onRetry;
        try {
          return await mutateAsync({ patch, mountGeneration });
        } finally {
          if (onRetryRef.current === onRetry) {
            onRetryRef.current = null;
          }
        }
      },
    }),
  );

  const serverProfile = profileQuery.data ?? EMPTY_PROFILE;
  useSyncExternalStore(sync.subscribe, sync.getVersion, sync.getVersion);
  const snapshot = sync.getSnapshot(serverProfile);

  // Advance mount generation before restoreDraft runs so disposed StrictMode passes cannot clobber retries or cache.
  useEffect(() => {
    const generation = mountGenerationRef.current + 1;
    mountGenerationRef.current = generation;
    return () => {
      mountGenerationRef.current = generation + 1;
      onRetryRef.current = null;
      sync.dispose();
    };
  }, [sync]);

  useEffect(() => {
    if (profileQuery.isSuccess) {
      sync.restoreDraft();
    }
  }, [profileQuery.isSuccess, sync]);

  return {
    profile: snapshot.profile,
    fieldErrors: snapshot.fieldErrors,
    fieldSaveStatus: snapshot.fieldSaveStatus,
    saveState: snapshot.saveState,
    isLoading: profileQuery.isLoading,
    isLoadError: profileQuery.isError,
    isRestoringDraft: snapshot.isRestoringDraft,
    updateField: sync.editField,
    markFieldTouched: sync.blurField,
    retryNow: sync.retryNow,
  };
}
