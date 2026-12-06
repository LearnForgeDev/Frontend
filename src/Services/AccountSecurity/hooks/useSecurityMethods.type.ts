import type { SecurityAction } from '../accountSecurity.navigation.type';

export interface SecurityDialogState {
  phase: 'proof' | 'apply';
  action: SecurityAction;
}
