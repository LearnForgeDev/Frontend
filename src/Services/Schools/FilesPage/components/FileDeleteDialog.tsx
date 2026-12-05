import { useState } from 'react';
import type { Props } from './FileDeleteDialog.type';
import { Dialog, DialogTitle, DialogContent, DialogActions, Typography, Button } from '@mui/material';

export default function FileDeleteDialog({ deleteConfirmFile, setDeleteConfirmFile, handleDeleteConfirm }: Props) {
  const [lastFileName, setLastFileName] = useState('');
  return (
      <Dialog
        open={!!deleteConfirmFile}
        onClose={() => setDeleteConfirmFile(null)}
        slotProps={{ transition: {
          onEnter: () => setLastFileName(deleteConfirmFile?.fileName ?? ''),
          onExited: () => setLastFileName(''),
        } }}
      >
        <DialogTitle>Удаление файла</DialogTitle>
        <DialogContent>
          <Typography>
            Вы действительно хотите удалить файл <strong>{deleteConfirmFile?.fileName ?? lastFileName}</strong>?
            Это действие нельзя будет отменить.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button data-testid="file-delete-cancel" onClick={() => setDeleteConfirmFile(null)}>Отмена</Button>
          <Button data-testid="file-delete-confirm" onClick={() => { void handleDeleteConfirm(); }} color="error" variant="contained">
            Удалить
          </Button>
        </DialogActions>
      </Dialog>

  );
}
