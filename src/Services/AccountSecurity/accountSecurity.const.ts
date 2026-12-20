export const OAUTH_PROVIDERS = ['yandex', 'vk'] as const;
export const PROVIDER_NAMES = { yandex: 'Яндекс ID', vk: 'VK ID' };
export const SECURITY_PROFILE_PATH = '/app/profile#security';
export const OTP_PATTERN = /^[0-9]{6}$/;
export const SECURITY_UNAVAILABLE = 'Сервис входа временно недоступен. Попробуйте позже.';
export const SECURITY_EXPIRED = 'Время подтверждения истекло. Начните снова.';
export const ACCOUNT_METHOD_NAMES = { ...PROVIDER_NAMES, email: 'Электронная почта', password: 'Добавить пароль' };
