import type { InviteTokenWidgetProps } from './InviteTokenWidget.type';
import { useState } from 'react';
import { Alert, AppBar, Box, Button, Dialog, IconButton, MenuItem, TextField, Toolbar, Typography } from '@mui/material';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import ContentCopyRoundedIcon from '@mui/icons-material/ContentCopyRounded';
import LinkRoundedIcon from '@mui/icons-material/LinkRounded';
import { useInviteCreationForm } from '@/Services/Schools/StudentsPage/hooks/useInviteCreationForm';
import { QRCodeSVG } from 'qrcode.react';
import { AuthRole } from '@/Assets/Types/commonTypes';
import { useCurrentSchool } from '@/Services/AppShell/hooks/useCurrentSchool';
import { MAX_INVITE_EXPIRATION_HOURS, MAX_INVITE_USES, MIN_INVITE_EXPIRATION_HOURS, MIN_INVITE_USES } from '@/Services/Schools/StudentsPage/Components/InviteWidget.const';
import * as S from '@/Services/Schools/StudentsPage/Components/InviteWidget.styles';

export function InviteTokenWidget({ schoolPublicId }: InviteTokenWidgetProps) {
  const { capabilities } = useCurrentSchool();
  const [dialog, setDialog] = useState<'closed' | 'editing' | 'submitted'>('closed');
  const { fields, change, submit, createInvite, copy, inviteUrl } = useInviteCreationForm(schoolPublicId);
  const { role, maxUses, expirationHours } = fields;
  const token = dialog === 'submitted' ? createInvite.data : undefined;
  const close = () => setDialog('closed');

  return (
    <>
      <Button
        data-testid="invite-open"
        variant="contained"
        startIcon={<AddRoundedIcon />}
        onClick={() => setDialog('editing')}
      >
        Пригласить
      </Button>

      <Dialog fullScreen open={dialog !== 'closed'} onClose={close}>
        <AppBar position="sticky" color="inherit" elevation={0} sx={S.appBarSx}>
          <Toolbar sx={S.toolbarSx}>
            <IconButton data-testid="invite-close" edge="start" onClick={close} aria-label="Закрыть">
              <CloseRoundedIcon />
            </IconButton>
            <Typography component="h2" sx={S.dialogTitleSx}>Пригласить в школу</Typography>
          </Toolbar>
        </AppBar>

        <Box sx={S.dialogContentSx}>
          <Box component="section" sx={S.cardSx}>
            <Box sx={S.headerSx}>
              <Typography sx={S.subtitleSx}>
                Создайте ссылку или покажите QR-код. Срок и лимит помогут контролировать доступ.
              </Typography>
            </Box>

            <Box component="form" onSubmit={event => {
              if (createInvite.isPending) {
                event.preventDefault();
                return;
              }
              submit(event);
              setDialog('submitted');
            }} sx={S.fieldsSx}>
              <TextField
                select
                label="Роль"
                disabled={createInvite.isPending}
                value={role}
                onChange={(event) => change({ role: Number(event.target.value) })}
              >
                <MenuItem value={AuthRole.STUDENT}>Ученик</MenuItem>
                {capabilities.canManageSchool && <MenuItem value={AuthRole.TEACHER}>Преподаватель</MenuItem>}
              </TextField>
              <TextField
                type="number"
                required
                label="Лимит использований"
                disabled={createInvite.isPending}
                value={maxUses}
                onChange={(event) => change({ maxUses: Number(event.target.value) })}
                slotProps={{ htmlInput: { min: MIN_INVITE_USES, max: MAX_INVITE_USES } }}
              />
              <TextField
                type="number"
                required
                label="Срок, часов"
                disabled={createInvite.isPending}
                value={expirationHours}
                onChange={(event) => change({ expirationHours: Number(event.target.value) })}
                slotProps={{ htmlInput: { min: MIN_INVITE_EXPIRATION_HOURS, max: MAX_INVITE_EXPIRATION_HOURS } }}
              />
              <Button
                data-testid="invite-create"
                type="submit"
                variant="contained"
                startIcon={<LinkRoundedIcon />}
                disabled={createInvite.isPending}
                sx={S.submitButtonSx}
              >
                {createInvite.isPending ? 'Создаём приглашение…' : 'Создать приглашение'}
              </Button>
            </Box>

            {dialog === 'submitted' && createInvite.isError && (
              <Alert severity="error" sx={S.errorSx}>
                Не удалось создать приглашение. Попробуйте ещё раз.
              </Alert>
            )}

            {token && (
              <Box sx={S.resultSx}>
                <Box sx={S.qrSx}>
                  <QRCodeSVG data-testid="invite-qr" value={inviteUrl} size={136} level="M" title="QR-код приглашения" />
                </Box>
                <Box>
                  <Typography sx={S.resultTitleSx}>Приглашение готово</Typography>
                  <Typography sx={S.tokenSx}>{inviteUrl}</Typography>
                  <Button data-testid="invite-copy" startIcon={<ContentCopyRoundedIcon />} onClick={() => token && void copy(token)} sx={S.copyButtonSx}>
                    Скопировать ссылку
                  </Button>
                </Box>
              </Box>
            )}
          </Box>
        </Box>
      </Dialog>
    </>
  );
}
