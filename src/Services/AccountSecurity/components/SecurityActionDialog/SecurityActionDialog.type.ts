import type { AccountMethods } from '@/Endpoints/AccountSecurity/accountSecurity.type';
import type { useSecurityMethods } from '../../hooks/useSecurityMethods';
import type { SecurityDialogState } from '../../hooks/useSecurityMethods.type';

export interface SecurityActionDialogProps {
  state: SecurityDialogState;
  methods: AccountMethods;
  flow: ReturnType<typeof useSecurityMethods>;
}
