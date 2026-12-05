export const INITIAL_AUTH_FORM = { name: '', password: '', confirmPassword: '' };
export const AUTH_FORM_MUTATION_KEY = ['auth-form-submission'];
export const AUTH_VALIDATION_MESSAGES = {
  name: 'Введите имя пользователя.',
  password: 'Введите пароль.',
  passwordRequirements: 'Пароль должен содержать не менее 12 символов, включая буквы и цифры.',
  confirmation: 'Подтвердите пароль.',
  mismatch: 'Пароли не совпадают',
};
