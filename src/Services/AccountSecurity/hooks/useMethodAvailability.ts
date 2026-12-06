import { useQuery } from '@tanstack/react-query';
import { accountSecurity } from '@/Endpoints/AccountSecurity/accountSecurity';

export function useMethodAvailability() {
  return useQuery({
    queryKey: ['account-security', 'availability'],
    queryFn: ({ signal }) => accountSecurity.getAvailability(signal),
    staleTime: 30_000,
    retry: false,
  });
}
