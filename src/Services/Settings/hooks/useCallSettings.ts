import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getCallSettings, saveCallSettings } from '@/Endpoints/Settings/settings';
import { useGlobalContext } from '@/Storage/useGlobalContext/useGlobalContext';

function useSettingsScope(schoolPublicId: string) {
  const account = useGlobalContext(state => state.auth.user?.userPublicId);
  return { queryKey: ['call-settings', account, schoolPublicId], enabled: Boolean(account && schoolPublicId) };
}

export function useCallSettings(schoolPublicId: string, live = false) {
  const scope = useSettingsScope(schoolPublicId);
  return useQuery({
    ...scope,
    queryFn: () => getCallSettings(schoolPublicId),
    gcTime: 0,
    retry: false,
    networkMode: 'always',
    refetchInterval: live ? 30_000 : false,
  });
}

export function useSaveCallSettings(schoolPublicId: string) {
  const { queryKey } = useSettingsScope(schoolPublicId);
  const client = useQueryClient();
  return useMutation({
    mutationKey: queryKey,
    mutationFn: (allowGifs: boolean) => saveCallSettings({ schoolPublicId, allowGifs }),
    networkMode: 'always',
    retry: false,
    onSuccess: async settings => {
      await client.cancelQueries({ queryKey });
      client.setQueryData(queryKey, settings);
    },
    onError: () => client.invalidateQueries({ queryKey }),
  });
}
