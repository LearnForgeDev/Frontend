import type { AuthCredentialsStepProps } from './CommonAuthStepComponents.type';
import type { ChangeEvent } from 'react';
import { Box, Button, TextField } from '@mui/material';
import { visuallyHidden } from '@mui/utils';
import { useMethodAvailability } from '@/Services/AccountSecurity/hooks/useMethodAvailability';

import LoginField from './LoginField';
import PasswordField from './PasswordField';
import * as S from '../AuthSteps.styles';
import { useAuthFlow } from '../hooks/useAuthFlow';
import { AUTH_VALIDATION_MESSAGES } from '../hooks/useAuthForm/useAuthForm.const';
import { getPasswordRequirements, MIN_PASSWORD_LENGTH } from '../validation/auth.validation';

export function AuthCredentialsStep({
    name,
    password,
    confirmPassword,
    isLoading,
    onNameChange,
    onPasswordChange,
    onConfirmPasswordChange,
}: AuthCredentialsStepProps) {
    const { confirmationError } = useAuthFlow();
    const { data: availability } = useMethodAvailability();
    const canCompare = Boolean(password && confirmPassword);
    const passwordsMatch = password === confirmPassword;
    const { length, hasLetter, hasDigit } = getPasswordRequirements(password);
    const requirements = [
        {
            id: 'length',
            label: `Не менее ${MIN_PASSWORD_LENGTH} символов${password ? ` (сейчас ${length})` : ''}`,
            met: length >= MIN_PASSWORD_LENGTH,
        },
        { id: 'letter', label: 'Хотя бы одна буква', met: hasLetter },
        { id: 'digit', label: 'Хотя бы одна цифра', met: hasDigit },
    ];

    return (
        <>
            <LoginField
                label="Имя пользователя"
                name="name"
                autoComplete="username"
                value={name}
                onChange={(event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onNameChange(event.target.value)}
            />

            {availability?.email?.enroll && <TextField
                type="email"
                name="email"
                autoComplete="email"
                label="Электронная почта"
                helperText="Необязательно. Подтвердите адрес после регистрации, чтобы входить по коду из письма."
                disabled={isLoading}
                fullWidth
            />}

            <PasswordField
                label="Пароль"
                name="password"
                autoComplete="new-password"
                helperText={
                    <Box component="span" sx={{ display: 'grid', gap: 0.25 }}>
                        {requirements.map(({ id, label, met }) => (
                            <Box component="span" key={id} sx={{ display: 'flex', alignItems: 'baseline', gap: 0.75 }}>
                                <Box component="span" aria-hidden="true" sx={{ color: met ? 'success.main' : 'text.secondary' }}>
                                    {met ? '✓' : '○'}
                                </Box>
                                <span>
                                    {label}
                                    {password && <Box component="span" sx={visuallyHidden}>
                                        {met ? ' (выполнено)' : ' (ещё не выполнено)'}
                                    </Box>}
                                </span>
                            </Box>
                        ))}
                    </Box>
                }
                toggleTestId="auth-register-password-toggle"
                value={password}
                onChange={(event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onPasswordChange(event.target.value)}
            />

            <PasswordField
                label="Подтвердите пароль"
                name="confirmPassword"
                autoComplete="new-password"
                error={canCompare && !passwordsMatch}
                helperText={
                    <Box
                        component="span"
                        role={confirmationError ? 'alert' : 'status'}
                        sx={{ display: 'block', minHeight: '1lh', color: passwordsMatch ? 'success.main' : 'inherit' }}
                    >
                        {canCompare && (passwordsMatch ? 'Пароли совпадают' : AUTH_VALIDATION_MESSAGES.mismatch)}
                    </Box>
                }
                toggleTestId="auth-register-confirmation-toggle"
                value={confirmPassword}
                onChange={(event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onConfirmPasswordChange(event.target.value)}
            />

            <Button
                data-testid="auth-register-submit" type="submit"
                variant="contained"
                color="primary"
                size="large"
                fullWidth
                disabled={isLoading}
                sx={S.submitButton}
            >
                {isLoading ? 'Регистрация...' : 'Зарегистрироваться'}
            </Button>
        </>
    );
}
