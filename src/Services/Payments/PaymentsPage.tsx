import { Alert, Button, Chip, List, ListItem, ListItemText, Paper, Stack, Typography } from '@mui/material';
import { Link, useOutletContext } from 'react-router-dom';
import type { UserSchoolInfo } from '@/Endpoints/schools/schools.contract.type';
import { useHeader } from '@/Services/AppShell/hooks/useHeader';
import { usePayments } from './hooks/usePayments';
import { PAID_SERVICES } from './payments.const';
import type { PaymentsPageProps } from './PaymentsPage.type';

export default function PaymentsPage() {
  const school = useOutletContext<UserSchoolInfo>();
  return <PaymentsPageContent key={school.schoolPublicId} school={school} />;
}

export function PaymentsPageContent({ school, lockedService }: PaymentsPageProps) {
  const { canPay, hasPaid, pay, paymentFailed } = usePayments(school);
  useHeader({ title: lockedService?.name ?? 'Оплата сервисов', padded: true });

  return (
    <Stack spacing={2} sx={{ maxWidth: 720 }}>
      <Typography color="text.secondary">
        {canPay
          ? 'Тестовая оплата открывает сервис для этой школы в текущем браузере. Деньги не списываются.'
          : 'Оплачивать сервисы может владелец школы.'}
      </Typography>
      {paymentFailed && <Alert severity="error">Не удалось сохранить оплату. Повторите попытку.</Alert>}
      <Paper variant="outlined">
        <List disablePadding>
          {(lockedService ? [lockedService] : PAID_SERVICES).map(({ id, name }, index) => {
            const paid = hasPaid(id);
            return (
              <ListItem key={id} divider={index > 0} sx={{ flexWrap: 'wrap', gap: 1.5, py: 1.5 }}>
                <ListItemText primary={name} secondary={paid ? undefined : 'Требуется оплата'} />
                {paid
                  ? <Chip size="small" color="success" label="Оплачено" />
                  : canPay && <Button variant="contained" onClick={() => pay(id)} aria-label={`Тестовая оплата: ${name}`}>
                    Тестовая оплата
                  </Button>}
              </ListItem>
            );
          })}
        </List>
      </Paper>
      {lockedService && (
        <Button component={Link} to="/app/payments" sx={{ alignSelf: 'flex-start' }}>
          Все сервисы
        </Button>
      )}
    </Stack>
  );
}
