import type { UserIdentity } from '@/Assets/Types/commonTypes';

export type OAuthProvider = 'yandex' | 'vk';
export type AccountMethod = OAuthProvider | 'email';

export type MethodAvailability = Record<AccountMethod, { signIn: boolean; enroll: boolean }>;

export interface AccountMethods {
  password: boolean;
  yandex: boolean;
  vk: boolean;
  email: string | null;
}

export type AccountAction =
  | { kind: 'link'; method: OAuthProvider }
  | { kind: 'setEmail'; method: 'email'; email: string }
  | { kind: 'setPassword'; method: 'password' }
  | { kind: 'remove'; method: AccountMethod };

export type OAuthStart =
  | { intent: 'signIn'; returnTo: string }
  | { intent: 'link' | 'reauth'; actionId: string };

export type EmailStart =
  | { purpose: 'signIn'; email: string; returnTo: string }
  | { purpose: 'setEmail' | 'reauth'; actionId: string };

export interface EmailChallenge {
  challengeId: string;
  retryAfterSeconds: number;
}

export type SignedIn = {
  kind: 'signedIn';
  session: Pick<UserIdentity, 'jwtToken' | 'refreshToken' | 'userPublicId' | 'userName' | 'userRoles'>;
  returnTo: string;
};

export type AccountActionResult = { kind: 'methodsUpdated' } | { kind: 'confirmed'; actionId: string };

export type OAuthCompletion =
  | SignedIn
  | AccountActionResult
  | { kind: 'signupRequired' | 'cancelled'; returnTo: string };

export type EmailCompletion = SignedIn | AccountActionResult;

export interface AccountSecurityProblem {
  code: string;
}
