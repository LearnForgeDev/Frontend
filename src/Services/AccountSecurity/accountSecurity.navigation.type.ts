import type { AccountAction, AccountMethod } from '@/Endpoints/AccountSecurity/accountSecurity.type';

export interface SecurityAction {
  kind: AccountAction['kind'];
  method: AccountMethod;
  actionId: string;
}

export type OAuthAttempt = { flowId: string } & (
  | { kind: 'guest'; returnTo: string; accountId: string | null }
  | { kind: 'profile'; accountId: string; action: SecurityAction }
);

export type SecurityReturn =
  | { kind: 'updated' | 'cancelled'; accountId: string }
  | { kind: 'confirmed'; accountId: string; action: SecurityAction };
