import AllInclusiveRoundedIcon from '@mui/icons-material/AllInclusiveRounded';
import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded';
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded';
import { Alert, Box, Button, LinearProgress, Typography, useMediaQuery, useTheme } from '@mui/material';
import { Link, useNavigate } from 'react-router-dom';
import { useCurrentSchool } from '@/Services/AppShell/hooks/useCurrentSchool';
import { useHeader } from '@/Services/AppShell/hooks/useHeader';
import type { SchoolSubscription } from '@/Endpoints/Subscriptions/subscriptions.type';
import { useSubscription, useSubscriptionEditor } from '../hooks/useSubscription';
import QuotaEditor from './components/QuotaEditor/QuotaEditor';
import type { SubscriptionEditorProps } from './SubscriptionPage.type';
import { formatPrice, paymentLink } from './SubscriptionPage.utils';
import * as S from './SubscriptionPage.styles';

function PaymentReview({ orderId }: { orderId: string }) {
  return <Alert severity="warning" sx={{ overflowWrap: 'anywhere' }}>
    Проверяем платёж. Не платите повторно. Сообщите поддержке номер заказа {orderId}.
  </Alert>;
}

function PlanTitle({ state }: { state: SchoolSubscription }) {
  const active = state.status === 'active';
  const date = state.expiresAt && new Date(state.expiresAt).toLocaleDateString('ru-RU', { dateStyle: 'long' });
  const color = state.status === 'expired' ? 'var(--app-warning)' : 'var(--app-success)';
  return <Box>
    <Typography component="h2" sx={{ fontSize: { xs: 18, md: 22 }, fontWeight: 800, letterSpacing: '-0.02em' }}>
      {active ? `Тариф «${state.planName}»` : 'Бесплатный тариф'}
    </Typography>
    <Box sx={{ ...S.status, color }}>
      {date ? `${active ? 'Действует до' : 'Подписка закончилась'} ${date}` : 'Без ограничения срока'}
    </Box>
  </Box>;
}

function UsageSummary({ state, pending }: { state: SchoolSubscription; pending?: boolean }) {
  const { usage, limits } = state;
  const disk = (usage.storageBytes + usage.reservedBytes) / 1_000_000_000;
  return <Box sx={{ px: 2, pb: 2 }}>
    {!pending && <Alert severity="warning">Для текущего расхода нет подходящего тарифа. Обратитесь в поддержку.</Alert>}
    <div>Ученики — {usage.students} из {limits.students}</div>
    <div>Преподаватели — {usage.moderators} из {limits.moderators}</div>
    <div>Диск с учётом резервов — {disk.toLocaleString('ru-RU')} из {limits.storageGb} ГБ</div>
  </Box>;
}

function SubscriptionEditor({ schoolId, state, plan, blocked }: SubscriptionEditorProps) {
  const editor = useSubscriptionEditor(schoolId, state, plan, blocked);
  const compact = useMediaQuery(useTheme().breakpoints.down('md'));
  const { price } = editor;
  const period = plan.periodMonths === 1 ? 'За месяц' : `За ${plan.periodMonths} мес.`;
  return <>
    <Box sx={S.heading}>
      <PlanTitle state={state} />
      {editor.dirty && <Button disabled={editor.disabled} onClick={() => editor.change()}>Сбросить</Button>}
    </Box>
    {!editor.possible ? <UsageSummary state={state} /> : <>
      <QuotaEditor plan={plan} limits={state.limits} usage={state.usage} minimum={editor.minimum}
        selection={editor.limits} onChange={editor.change} disabled={editor.disabled} />
      <Box sx={{ px: 2 }}>
        {editor.adjusted && <Alert severity="info">Расход вырос. Мы подняли минимальные лимиты. Проверьте сумму перед оплатой.</Alert>}
        {editor.quoteFailed && <Alert severity="error" action={<Button onClick={() => void editor.retry()}>Повторить</Button>}>
          Не удалось рассчитать стоимость.
        </Alert>}
        {editor.paymentReview && !state.paymentReviewOrderId && <PaymentReview orderId={editor.paymentReview} />}
        {editor.priceChanged && <Alert severity="warning">Условия изменились. Проверьте новую сумму и подтвердите покупку ещё раз.</Alert>}
        {editor.unavailable && !state.paymentReviewOrderId && <Alert severity="warning">Оплата временно недоступна. Попробуйте позже.</Alert>}
        {editor.checkoutFailed && !editor.paymentReview && !editor.unavailable &&
          <Alert severity="error">Не удалось перейти к оплате. Попробуйте ещё раз.</Alert>}
        {price?.amount === 0 && <Alert severity="info">Увеличьте лимит, чтобы подключить платный тариф.</Alert>}
      </Box>
      <Box sx={S.footer}>
        <Box>
          {plan.basePrice > 0 && <div>Базовая стоимость — {formatPrice(plan.basePrice, plan.currency)}.</div>}
          {state.status === 'active'
            ? 'Новые лимиты начнут действовать после окончания оплаченного периода.'
            : 'Новые лимиты начнут действовать сразу после оплаты.'}
          {state.status === 'active' && <Box component="span" sx={{ display: { md: 'block' } }}>
            {' '}К оставшемуся сроку добавится {plan.periodMonths === 1 ? 'месяц' : `${plan.periodMonths} мес.`}.
          </Box>}
        </Box>
        <Box sx={S.payment}>
          <Box sx={S.amount} aria-live="polite" aria-atomic="true">
            {period}
            <strong>{price ? formatPrice(price.amount, price.currency) : editor.quoteFailed ? '—' : '…'}</strong>
          </Box>
          <Button variant="contained" disableElevation sx={S.pay} disabled={!editor.canPay}
            onClick={() => void editor.pay()} endIcon={<ArrowForwardRoundedIcon />}>
            {compact ? 'К оплате' : 'Перейти к оплате'}
          </Button>
        </Box>
      </Box>
    </>}
  </>;
}

function SchoolSubscriptionView({ schoolId }: { schoolId: string }) {
  const { state, order, checking, orderFailed, checkOrder, dismiss, paymentReview,
    confirmPayment, confirmationFailed } = useSubscription(schoolId);
  const current = state.currentData;
  const review = paymentReview || current?.paymentReviewOrderId;
  const pending = !review && order?.status === 'pending';
  const link = pending && order.paymentMode === current?.paymentMode &&
    (order.paymentMode === 'yookassa' || order.paymentMode === 'yookassa-test') && paymentLink(order.paymentUrl);
  const plan = current?.plans.find(item => item.code === current.planCode) ?? current?.plans[0];

  if (state.isError) {
    return <Alert severity="error" action={<Button onClick={() => void state.refetch()}>Повторить</Button>}>
      {state.error?.code === 'denied' ? 'Управлять подпиской может только владелец школы.' : 'Не удалось загрузить подписку.'}
    </Alert>;
  }
  if (!current) {
    return <LinearProgress aria-label="Загружаем подписку" />;
  }
  return <Box sx={S.page}>
    {(current.paymentMode === 'mock' || current.paymentMode === 'yookassa-test') &&
      <Alert severity="info">Тестовая оплата. Деньги не списываются.</Alert>}
    {current.upcoming?.map(period => <Alert key={period.startsAt} severity="info">
      С {new Date(period.startsAt).toLocaleDateString('ru-RU')} начнут действовать оплаченные лимиты.
      {' '}Ученики — {period.limits.students}, преподаватели — {period.limits.moderators}, диск — {period.limits.storageGb} ГБ.
    </Alert>)}
    {review ? <PaymentReview orderId={review} /> : orderFailed && <Alert severity="warning" action={<>
      {checkOrder && <Button disabled={checking} onClick={() => void checkOrder()}>Проверить ещё раз</Button>}
      {!current.pendingOrderId && <Button onClick={dismiss}>Закрыть</Button>}
    </>}>
      Не удалось проверить платёж. Убедитесь, что выбрана нужная школа.
    </Alert>}
    {!orderFailed && pending && <Alert severity="info" action={<>
      <Button disabled={checking} onClick={() => void checkOrder?.()}>Проверить статус</Button>
      {confirmPayment && <Button disabled={checking} onClick={() => void confirmPayment()}>Я оплатил</Button>}
      {link && <Button href={link}>Продолжить оплату</Button>}
    </>}>
      Ожидаем подтверждения оплаты на сумму {formatPrice(order.quote.amount, order.quote.currency)}.
      <div>Ученики — {order.quote.limits.students}, преподаватели — {order.quote.limits.moderators}, диск — {order.quote.limits.storageGb} ГБ.</div>
    </Alert>}
    {confirmationFailed && <Alert severity="warning">Не удалось подтвердить тестовую оплату. Проверьте статус заказа.</Alert>}
    {!review && !orderFailed && order?.status === 'paid' && !checking && <Alert severity="success" onClose={dismiss}>
      Оплата прошла. Подписка обновлена.
    </Alert>}
    {!review && !orderFailed && order?.status === 'declined' && <Alert severity="warning" onClose={dismiss}>
      Платёж отклонён. Действующий тариф сохранён.
    </Alert>}
    <Box component="section" sx={S.panel}>
      {plan && !pending ? <SubscriptionEditor schoolId={schoolId} state={current} plan={plan} blocked={Boolean(review) || checking || orderFailed} />
        : <><Box sx={S.heading}><PlanTitle state={current} /></Box><UsageSummary state={current} pending={pending} /></>}
    </Box>
    <Box sx={S.groups}>
      <AllInclusiveRoundedIcon fontSize="small" /> Группы без ограничений на всех тарифах
    </Box>
  </Box>;
}

export default function SubscriptionPage() {
  const { school, capabilities } = useCurrentSchool();
  const navigate = useNavigate();
  const mobile = useMediaQuery(useTheme().breakpoints.down('md'));
  useHeader({
    padded: true,
    title: <>{!mobile && <Box component="span" sx={S.parent}>Настройки школы <ChevronRightRoundedIcon fontSize="small" /></Box>}Подписка</>,
    back: mobile ? { label: 'К разделу «Сегодня»', onClick: () => navigate('/app/today') } : undefined,
    actions: mobile && <Typography noWrap sx={{ color: 'var(--app-text-muted)', fontSize: 12, maxWidth: '36vw' }}>
      {school?.schoolName}
    </Typography>,
  });

  return school && capabilities.canManageSchool
    ? <>
      <Button component={Link} to="/app/settings" sx={{ alignSelf: 'flex-start', mb: 2 }}>Видеозвонки</Button>
      <SchoolSubscriptionView key={school.schoolPublicId} schoolId={school.schoolPublicId} />
    </>
    : null;
}
