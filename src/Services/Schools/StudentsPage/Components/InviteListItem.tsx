import { useEffect, useId, useRef, useState } from 'react';
import { Box, Button, Chip, Dialog, DialogActions, DialogTitle, TableBody, TableCell, TableRow, TextField, Typography } from '@mui/material';
import { EditOutlined, KeyboardArrowDown, KeyboardArrowUp, LinkOutlined } from '@mui/icons-material';
import { useInviteEditor } from '../hooks/useInviteEditor';
import { MAX_INVITE_USES, MIN_INVITE_USES } from './InviteWidget.const';
import { formatInviteDate, getInviteRole, getInviteStatus } from './InviteWidget.utils';
import type { EditorProps, Props } from './InviteListItem.type';
import * as S from './InviteWidget.styles';

function InviteEditor({ invite, pending, onSave, onClose, onDelete, onRotate }: EditorProps) {
  const editor = useInviteEditor(invite, (input) => {
    void onSave(input).then(onClose, () => undefined);
  });
  return (
    <Box component="form" onSubmit={pending ? event => event.preventDefault() : editor.submit} sx={S.editorSx}>
      <Box sx={S.editorFieldsSx}>
        <TextField size="small" label="Лимит использований" type="number" value={editor.maxUses}
          onChange={event => editor.setMaxUses(Number(event.target.value))}
          slotProps={{ htmlInput: { min: Math.max(MIN_INVITE_USES, invite.usedCount), max: MAX_INVITE_USES, readOnly: pending } }} required />
        <TextField size="small" label="Действует до" type="datetime-local" value={editor.expiresAt}
          onChange={event => editor.setExpiresAt(event.target.value)}
          slotProps={{ htmlInput: { readOnly: pending }, inputLabel: { shrink: true } }} required />
      </Box>
      <Box sx={S.editorActionsSx}>
        <Button data-testid="invite-save" type="submit" variant="contained" aria-disabled={pending} sx={S.saveButtonSx}>Сохранить</Button>
        <Button onClick={onClose} disabled={pending}>Отмена</Button>
        <Box sx={S.linkActionsSx}>
          <Button data-testid="invite-rotate" onClick={onRotate} disabled={pending}>Заменить ссылку</Button>
          <Button data-testid="invite-revoke" color="error" onClick={onDelete} disabled={pending}>Удалить</Button>
        </Box>
      </Box>
    </Box>
  );
}

export default function InviteListItem({ invite, pending, onSave, onDelete, onRotate }: Props) {
  const editorId = useId();
  const historyId = useId();
  const confirmTitleId = useId();
  const editButton = useRef<HTMLButtonElement>(null);
  const historyButton = useRef<HTMLButtonElement>(null);
  const editorCell = useRef<HTMLTableCellElement>(null);
  const [editing, setEditing] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [confirm, setConfirm] = useState<'delete' | 'rotate' | null>(null);
  const status = getInviteStatus(invite);
  const historyCount = invite.uses.length;
  const showEditor = editing && !invite.revokedAt;
  useEffect(() => {
    if (editing && invite.revokedAt && document.activeElement === document.body) {
      historyButton.current?.focus();
    }
  }, [editing, invite.revokedAt]);
  const closeEditor = () => {
    const activeElement = document.activeElement;
    if (activeElement === document.body || editorCell.current?.contains(activeElement)) {
      editButton.current?.focus();
    }
    setEditing(false);
  };
  return (
    <TableBody role="rowgroup" data-testid={`invite-${invite.id}`}>
      <TableRow role="row" sx={S.summarySx}>
        <TableCell component="th" scope="row" role="rowheader">
          <Box sx={S.roleSx}>
            <Box component="span" sx={S.iconSx}><LinkOutlined fontSize="small" /></Box>
            {getInviteRole(invite.role)}
          </Box>
        </TableCell>
        <TableCell role="cell">
          <Chip label={status} size="small" sx={S.statusSx(status)} />
        </TableCell>
        <TableCell role="cell">
          <Box component="span" className="invite-field-label" aria-hidden="true">Использовано</Box>
          <span>{invite.usedCount} из {invite.maxUses}</span>
        </TableCell>
        <TableCell role="cell">
          <Box component="span" className="invite-field-label" aria-hidden="true">Действует до</Box>
          <Box component="time" dateTime={invite.expiresAt} sx={S.dateSx}>{formatInviteDate(invite.expiresAt)}</Box>
        </TableCell>
        <TableCell role="cell">
          <Box component="span" className="invite-field-label" aria-hidden="true">Вступившие</Box>
          <Button ref={historyButton} size="small" aria-label={`Вступившие: ${historyCount}`} aria-expanded={showHistory}
            aria-controls={showHistory ? historyId : undefined} onClick={() => setShowHistory(!showHistory)}
            endIcon={showHistory ? <KeyboardArrowUp /> : <KeyboardArrowDown />} sx={S.historyButtonSx}>
            {historyCount}
          </Button>
        </TableCell>
        <TableCell role="cell" align="right" className="invite-edit-cell">
          {!invite.revokedAt && (
            <Button ref={editButton} size="small" startIcon={<EditOutlined />} aria-expanded={showEditor}
              aria-controls={showEditor ? editorId : undefined} data-testid="invite-edit"
              aria-disabled={pending} onClick={pending ? undefined : () => setEditing(!editing)} sx={S.editButtonSx}>
              Изменить
            </Button>
          )}
        </TableCell>
      </TableRow>
      {showEditor && (
        <TableRow role="row" sx={S.detailRowSx}>
          <TableCell role="cell" colSpan={6} id={editorId} ref={editorCell}>
            <InviteEditor key={`${invite.expiresAt}-${invite.maxUses}`} invite={invite} pending={pending}
              onSave={onSave} onClose={closeEditor}
              onDelete={() => setConfirm('delete')} onRotate={() => setConfirm('rotate')} />
          </TableCell>
        </TableRow>
      )}
      {showHistory && (
        <TableRow role="row" sx={S.detailRowSx}>
          <TableCell role="cell" colSpan={6} id={historyId}>
            <Typography variant="body2" sx={{ fontWeight: 750 }}>История вступлений</Typography>
            {historyCount === 0 && invite.usedCount === 0 && <Typography variant="body2" color="text.secondary">Пока никто не вступил</Typography>}
            {historyCount > 0 && (
              <Box component="ul" sx={S.historySx}>
                {invite.uses.map(use => (
                  <Box component="li" key={use.userPublicId}>
                    <Typography variant="body2">{use.userName}</Typography>
                    <Typography component="time" dateTime={use.joinedAt} variant="body2" color="text.secondary">
                      {formatInviteDate(use.joinedAt)}
                    </Typography>
                  </Box>
                ))}
              </Box>
            )}
            {invite.usedCount > historyCount && (
              <Typography variant="body2" color="text.secondary">История доступна для новых вступлений.</Typography>
            )}
          </TableCell>
        </TableRow>
      )}
      {confirm !== null && (
        <Dialog open onClose={() => setConfirm(null)} aria-labelledby={confirmTitleId}>
          <DialogTitle id={confirmTitleId}>{confirm === 'delete' ? 'Удалить приглашение?' : 'Заменить ссылку? Старая перестанет работать.'}</DialogTitle>
          <DialogActions>
            <Button data-testid="invite-action-cancel" onClick={() => setConfirm(null)} autoFocus>Отмена</Button>
            <Button data-testid="invite-action-confirm" color={confirm === 'delete' ? 'error' : 'primary'} onClick={() => {
              if (confirm === 'delete') {
                onDelete();
              } else {
                onRotate();
              }
              setConfirm(null);
            }} disabled={pending}>Подтвердить</Button>
          </DialogActions>
        </Dialog>
      )}
    </TableBody>
  );
}
