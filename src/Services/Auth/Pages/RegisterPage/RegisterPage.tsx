import { Alert, Box, Link as MuiLink, Typography } from '@mui/material';
import { Link } from 'react-router-dom';
import { createElement, useMemo } from 'react';

import { AlternateSignIn } from '@/Services/AccountSecurity/components/AlternateSignIn/AlternateSignIn';
import * as S from './RegisterPage.styles';

import { getRegisterSteps } from '../../AuthSteps';
import { useAuthFlow } from '../../hooks/useAuthFlow';

export default function RegisterPage() {
  const {
    name,
    password,
    confirmPassword,
    error,
    isLoading,
    setField,
    handleSubmit,
    alternatePath,
  } = useAuthFlow();

  const formData = useMemo(
    () => ({
      name,
      password,
      confirmPassword,
    }),
    [confirmPassword, name, password],
  );

  const registerSteps = useMemo(
    () =>
      getRegisterSteps({
        formData,
        isLoading,
        onNameChange: (value) => setField("name", value),
        onPasswordChange: (value) => setField("password", value),
        onConfirmPasswordChange: (value) => setField("confirmPassword", value),
      }),
    [formData, isLoading, setField],
  );

  const currentStep = registerSteps[0];

  const visibleComponents = currentStep?.components ?? [];

  return (
    <>
    <Box component="form" method="post" onSubmit={handleSubmit} noValidate sx={S.formContainer}>
      <Typography variant="h5" component="h1" align="center" sx={S.title}>
        {currentStep?.title ?? "Регистрация"}
      </Typography>
      <Typography align="center" sx={S.subtitle}>
        Создайте аккаунт — школу можно выбрать после регистрации.
      </Typography>

      {error && <Alert severity="error">{error}</Alert>}

      {visibleComponents.map((componentConfig) => {
        const componentProps = {
          ...(componentConfig.props ?? {}),
          ...(componentConfig.value !== undefined
            ? { value: componentConfig.value }
            : {}),
          ...(componentConfig.onChangeOnValue
            ? { onChange: componentConfig.onChangeOnValue }
            : {}),
        };

        return createElement(componentConfig.component, {
          key: componentConfig.componentKey,
          ...componentProps,
        });
      })}

      <Typography variant="body2" align="center" sx={S.linkText}>
        Уже есть аккаунт?{' '}
        <MuiLink component={Link} to={alternatePath} underline="hover">
          Войти
        </MuiLink>
      </Typography>
    </Box>
    <AlternateSignIn mode="register" disabled={isLoading} />
    </>
  );
}
