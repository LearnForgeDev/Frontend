import { useId } from 'react';
import { Alert, Box, Button, Skeleton, Stack, Table, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material';
import { useInviteManagement } from '../hooks/useInviteManagement';
import InviteListItem from './InviteListItem';
import { getInviteUrl } from './InviteWidget.utils';
import * as S from './InviteWidget.styles';

export default function InviteList({ schoolPublicId }: { schoolPublicId: string }) {
  return <SchoolInviteList key={schoolPublicId} schoolPublicId={schoolPublicId} />;
}

function SchoolInviteList({ schoolPublicId }: { schoolPublicId: string }) {
  const titleId = useId();
  const { invites, update, revoke, rotate, rotatedToken, copy } = useInviteManagement(schoolPublicId);
  const pending = update.isPending || revoke.isPending || rotate.isPending;
  return (
    <Stack component="section" aria-labelledby={titleId} sx={S.sectionSx}>
      <Typography id={titleId} component="h2" variant="titleS" sx={S.headingSx}>Приглашения</Typography>
      {invites.isPending && (
        <Stack role="status" aria-label="Загрузка приглашений" spacing={1} sx={S.noticeSx}>
          <Skeleton variant="rounded" width="38%" height={20} />
          <Skeleton variant="rounded" height={40} />
          <Skeleton variant="rounded" height={40} />
        </Stack>
      )}
      {invites.isError && (
        <Alert severity="error" action={<Button onClick={() => void invites.refetch()}>Повторить</Button>}>
          Не удалось загрузить приглашения.
        </Alert>
      )}
      {!invites.isError && invites.data?.length === 0 && (
        <Box sx={S.noticeSx}>
          <Typography sx={{ fontWeight: 750 }}>Приглашений пока нет</Typography>
          <Typography variant="body2" color="text.secondary">
            Нажмите «Пригласить», чтобы создать ссылку для вступления в школу.
          </Typography>
        </Box>
      )}
      {rotatedToken && (
        <Stack role="status" spacing={1} sx={S.noticeSx}>
          <Typography sx={{ fontWeight: 750 }}>Новая ссылка готова</Typography>
          <Typography sx={S.tokenSx}>{getInviteUrl(rotatedToken)}</Typography>
          <Button sx={{ alignSelf: 'flex-start' }} onClick={() => void copy(rotatedToken)}>
            Скопировать новую ссылку
          </Button>
        </Stack>
      )}
      {!!invites.data?.length && (
        <TableContainer sx={S.tableContainerSx}>
          <Table aria-labelledby={titleId} role="table" sx={S.tableSx}>
            <TableHead sx={S.tableHeadSx}>
              <TableRow>
                <TableCell scope="col">Роль</TableCell>
                <TableCell scope="col">Статус</TableCell>
                <TableCell scope="col">Использовано</TableCell>
                <TableCell scope="col">Действует до</TableCell>
                <TableCell scope="col">Вступившие</TableCell>
                <TableCell scope="col" align="right">Действия</TableCell>
              </TableRow>
            </TableHead>
            {invites.data.map(invite => (
              <InviteListItem key={invite.id} invite={invite} pending={pending}
                onSave={input => update.mutateAsync({ id: invite.id, input })}
                onDelete={() => revoke.mutate(invite.id)} onRotate={() => rotate.mutate(invite.id)} />
            ))}
          </Table>
        </TableContainer>
      )}
    </Stack>
  );
}
