import { useGlobalContext } from '@/Storage/useGlobalContext/useGlobalContext';

export function useSchoolId(): string {
  return useGlobalContext(state => state.auth.user?.activeSchoolPublicId ?? '');
}
