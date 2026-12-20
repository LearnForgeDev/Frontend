import type { EmailChallenge, EmailCompletion, EmailStart } from '@/Endpoints/AccountSecurity/accountSecurity.type';

export type EmailCodeFormProps = {
  startInput: (email: string) => EmailStart;
  onComplete: (result: EmailCompletion, accountId: string | null) => void;
  onCancel: () => void;
  onPendingChange?: (pending: boolean) => void;
  initialChallenge?: EmailChallenge;
  cancelLabel?: string;
} & (
  | { kind: 'signIn' }
  | { kind: 'fixedAddress'; sendLabel: string }
);
