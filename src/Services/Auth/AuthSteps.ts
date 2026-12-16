import type { RegisterSteps, RegisterStepsOptions } from './AuthSteps.type';
export type { RegisterFormData, RegisterFormFieldName, AuthStepComponent, AuthFlowStep, RegisterFlowStep, RegisterSteps } from './AuthSteps.type';

import { AuthCredentialsStep } from './Components/CommonAuthStepComponents.tsx';

export function getRegisterSteps({
  formData,
  isLoading,
  onNameChange,
  onPasswordChange,
  onConfirmPasswordChange,
}: RegisterStepsOptions): RegisterSteps {
  return [
    {
      title: "Регистрация",
      components: [
        {
          formFieldName: "credentials",
          componentKey: "register-credentials",
          component: AuthCredentialsStep,
          props: {
            name: formData.name,
            password: formData.password,
            confirmPassword: formData.confirmPassword,
            isLoading,
            onNameChange,
            onPasswordChange,
            onConfirmPasswordChange,
          },
        },
      ],
    },
  ];
}
