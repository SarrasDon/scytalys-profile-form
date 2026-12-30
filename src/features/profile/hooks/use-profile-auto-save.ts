import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { EMPTY_PROFILE, type Profile } from '../../../types/profile';
import { fetchProfile, patchProfile, profileKeys } from '../api/profile-api';
import {
  createLocalStorageDraftStorage,
  createProfileSync,
  selectProfileView,
} from '../model/profile-sync';

export const RETRY_COUNT = 3;

export function useProfileAutoSave() {
  const queryClient = useQueryClient();
  const onRetryRef = useRef<((retryAttempt: number) => void) | null>(null);

  const profileQuery = useQuery({
    queryKey: profileKeys.detail(),
    queryFn: fetchProfile,
  });

  const { mutateAsync } = useMutation({
    mutationFn: patchProfile,
    retry: (failureCount) => {
      if (failureCount >= RETRY_COUNT) {
        return false;
      }
      onRetryRef.current?.(failureCount + 1);
      return true;
    },
    retryDelay: (attemptIndex) => 1000 * 2 ** attemptIndex,
    onSuccess: (updatedProfile) => {
      queryClient.setQueryData(profileKeys.detail(), updatedProfile);
    },
  });

  const [sync] = useState(() =>
    createProfileSync({
      storage: createLocalStorageDraftStorage(),
      getServerProfile: () =>
        queryClient.getQueryData<Profile>(profileKeys.detail()) ?? EMPTY_PROFILE,
      savePatch: async (patch, { onRetry }) => {
        onRetryRef.current = onRetry;
        try {
          return await mutateAsync(patch);
        } finally {
          if (onRetryRef.current === onRetry) {
            onRetryRef.current = null;
          }
        }
      },
    }),
  );

  const snapshot = useSyncExternalStore(sync.subscribe, sync.getSnapshot, sync.getSnapshot);

  useEffect(() => {
    if (profileQuery.isSuccess) {
      sync.restoreDraft();
    }
  }, [profileQuery.isSuccess, sync]);

  useEffect(
    () => () => {
      onRetryRef.current = null;
      sync.dispose();
    },
    [sync],
  );

  const serverProfile = profileQuery.data ?? EMPTY_PROFILE;
  const { profile, fieldErrors, fieldSaveStatus } = useMemo(
    () => selectProfileView(snapshot, serverProfile),
    [snapshot, serverProfile],
  );

  return {
    profile,
    fieldErrors,
    fieldSaveStatus,
    saveState: snapshot.saveState,
    isLoading: profileQuery.isLoading,
    isLoadError: profileQuery.isError,
    isRestoringDraft: snapshot.isRestoringDraft,
    updateField: sync.editField,
    markFieldTouched: sync.blurField,
    retryNow: sync.retryNow,
  };
}
