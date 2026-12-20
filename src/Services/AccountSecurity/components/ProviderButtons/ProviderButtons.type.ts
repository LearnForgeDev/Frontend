import type { OAuthProvider } from '@/Endpoints/AccountSecurity/accountSecurity.type';

export interface ProviderButtonsProps {
  providers: readonly OAuthProvider[];
  intent: 'login' | 'register' | 'link' | 'reauth';
  disabled: boolean;
  onSelect: (provider: OAuthProvider) => void;
}
