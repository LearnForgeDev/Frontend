import type { CallsInviteDialogProps } from './CallsInviteDialog.type';
import { useState } from 'react';
import { Button, Checkbox, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, List, ListItemButton, ListItemIcon, ListItemText, Typography } from '@mui/material';

import { CALLS_INVITE_DIALOG_ALL_TEXT, CALLS_INVITE_DIALOG_CANCEL_TEXT, CALLS_INVITE_DIALOG_EMPTY_TEXT, CALLS_INVITE_DIALOG_SUBMIT_TEXT, CALLS_INVITE_DIALOG_TITLE } from './CallsInviteDialog.const';
import { styles } from './CallsInviteDialog.styles';

export default function CallsInviteDialog(props: CallsInviteDialogProps) {
  return props.open ? <InviteSelection {...props} /> : null;
}

function InviteSelection({
  recipients,
  isPending,
  onClose,
  onInvite,
}: CallsInviteDialogProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const availableIds = new Set(recipients.map(recipient => recipient.userPublicId));
  const isAllSelected = availableIds.size > 0 && selectedIds.length === availableIds.size;

  if (selectedIds.some(id => !availableIds.has(id))) {
    setSelectedIds(selectedIds.filter(id => availableIds.has(id)));
  }

  const toggleRecipient = (userPublicId: string) => {
    setSelectedIds((prev) => (
      prev.includes(userPublicId)
        ? prev.filter((selectedId) => selectedId !== userPublicId)
        : [...prev, userPublicId]
    ));
  };

  const toggleAll = () => {
    setSelectedIds(isAllSelected ? [] : [...availableIds]);
  };

  const handleInvite = () => {
    onInvite(selectedIds);
  };

  return (
    <Dialog container={() => document.fullscreenElement ?? document.body} open onClose={isPending ? undefined : onClose} maxWidth="xs" fullWidth>
      <DialogTitle>{CALLS_INVITE_DIALOG_TITLE}</DialogTitle>
      <DialogContent sx={styles.content}>
        {recipients.length === 0 ? (
          <Typography variant="body2" color="text.secondary" sx={styles.emptyText}>
            {CALLS_INVITE_DIALOG_EMPTY_TEXT}
          </Typography>
        ) : (
          <List sx={styles.list} disablePadding>
            <ListItemButton data-testid="call-recipients-all" onClick={toggleAll} disabled={isPending}>
              <ListItemIcon>
                <Checkbox edge="start" checked={isAllSelected} indeterminate={selectedIds.length > 0 && !isAllSelected} tabIndex={-1} />
              </ListItemIcon>
              <ListItemText primary={CALLS_INVITE_DIALOG_ALL_TEXT} />
            </ListItemButton>
            {recipients.map((recipient) => (
              <ListItemButton key={recipient.userPublicId} data-testid={`call-recipient-${recipient.userPublicId}`} onClick={() => toggleRecipient(recipient.userPublicId)} disabled={isPending}>
                <ListItemIcon>
                  <Checkbox edge="start" checked={selectedIds.includes(recipient.userPublicId)} tabIndex={-1} />
                </ListItemIcon>
                <ListItemText primary={recipient.displayName} />
              </ListItemButton>
            ))}
          </List>
        )}
      </DialogContent>
      <DialogActions>
        <Button data-testid="call-invite-cancel" onClick={onClose} disabled={isPending}>
          {CALLS_INVITE_DIALOG_CANCEL_TEXT}
        </Button>
        <Button
          variant="contained"
          data-testid="call-invite-submit" onClick={handleInvite}
          disabled={isPending || selectedIds.length === 0}
          startIcon={isPending ? <CircularProgress size={16} color="inherit" /> : undefined}
        >
          {CALLS_INVITE_DIALOG_SUBMIT_TEXT}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
