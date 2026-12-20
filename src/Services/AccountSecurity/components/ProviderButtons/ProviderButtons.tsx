import { PROVIDER_NAMES } from '../../accountSecurity.const';
import type { ProviderButtonsProps } from './ProviderButtons.type';
import styles from './ProviderButtons.module.css';

const purposes = {
  login: '',
  register: ' для регистрации',
  link: ' для привязки к аккаунту',
  reauth: ' для подтверждения действия',
};

export function ProviderButtons({ providers, intent, disabled, onSelect }: ProviderButtonsProps) {
  if (!providers.length) {
    return null;
  }

  return (
    <div className={styles.providers}>
      {providers.map((provider) => (
        <button
          key={provider}
          type="button"
          className={styles[provider]}
          aria-label={'Войти с ' + PROVIDER_NAMES[provider] + purposes[intent]}
          disabled={disabled}
          onClick={() => onSelect(provider)}
        >
          {provider === 'vk' && <span aria-hidden="true"><span className={styles.prefix}>Войти с </span>VK ID</span>}
        </button>
      ))}
    </div>
  );
}
