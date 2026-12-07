import type { EmailCompletion, EmailStart } from '@/Endpoints/AccountSecurity/accountSecurity.type';

export type EmailCodeFormProps = {
  startInput: (email: string) => EmailStart;
  onComplete: (result: EmailCompletion) => void;
  onCancel: () => void;
  onPendingChange: (pending: boolean) => void;
} & (
  | { kind: 'signIn' }
  | { kind: 'fixedAddress'; sendLabel: string }
);
