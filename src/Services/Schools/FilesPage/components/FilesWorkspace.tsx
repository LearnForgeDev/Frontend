import { useId, useState } from 'react';
import { Box, Button, IconButton, Popover, Typography } from '@mui/material';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import FileUploadProgress from '@/Assets/Components/FileUploadProgress/FileUploadProgress';
import { useFilesPage } from '../hooks/useFilesPage';
import { formatQuotaSize } from '../FilesPage.utils';
import { styles } from '../FilesPage.styles';
import FilesToolbar from './FilesToolbar';
import FilesList from './FilesList';
import FileDeleteDialog from './FileDeleteDialog';
import FilePreviewDialog from './FilePreviewDialog/FilePreviewDialog';

function StorageDetails({ files, reserved, free }: { files: number; reserved: number; free: string }) {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const id = useId();
  return <>
    <IconButton
      aria-label="Как учитывается место на диске" aria-haspopup="dialog"
      aria-expanded={Boolean(anchor)} aria-controls={anchor ? id : undefined}
      onClick={event => setAnchor(event.currentTarget)} sx={styles.quotaInfo}
    >
      <InfoOutlinedIcon fontSize="inherit" />
    </IconButton>
    <Popover
      open={Boolean(anchor)} anchorEl={anchor} onClose={() => setAnchor(null)}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      transformOrigin={{ vertical: 'top', horizontal: 'center' }}
      slotProps={{ paper: { id, role: 'dialog', 'aria-label': 'Место на диске школы' } }}
    >
      <Box component="dl" sx={styles.quotaDetails}>
        <dt>Файлы</dt><dd>{formatQuotaSize(files)}</dd>
        <dt>В резерве</dt><dd>{formatQuotaSize(reserved)}</dd>
        <dt>Свободно</dt><dd>{free}</dd>
      </Box>
    </Popover>
  </>;
}

function StorageQuota({ quota }: Pick<ReturnType<typeof useFilesPage>, 'quota'>) {
  if (!quota) {
    return <Typography variant="body2" color="text.secondary">Лимит диска можно уточнить у владельца школы.</Typography>;
  }
  const { usage, limits } = quota.currentData ?? {};
  if (quota.isError || (!quota.isFetching && (!usage || !limits))) {
    return <Typography variant="body2" color="text.secondary">
      Не удалось узнать лимит диска. <Button size="small" onClick={() => void quota.refetch()}>Обновить лимит</Button>
    </Typography>;
  }
  if (!usage || !limits) {
    return <Typography variant="body2" color="text.secondary">Проверяем свободное место…</Typography>;
  }
  const used = usage.storageBytes + usage.reservedBytes;
  const free = Math.max(0, limits.storageBytes - used);
  const percent = used === 0 ? 0 : free === 0 ? 100 : used * 100 / limits.storageBytes;
  const limitLabel = formatQuotaSize(limits.storageBytes);
  const usedLabel = formatQuotaSize(used);
  const remaining = formatQuotaSize(free);
  const freeLabel = used > 0 && free > 0 && remaining === limitLabel ? `≈ ${remaining}` : remaining;
  return <Box sx={styles.quota}>
    <Box sx={styles.quotaTitle}>
      Диск школы
      <StorageDetails files={usage.storageBytes} reserved={usage.reservedBytes} free={freeLabel} />
    </Box>
    <Box
      role="meter" aria-label="Диск школы" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}
      aria-valuetext={`${usedLabel} из ${limitLabel}. Свободно ${freeLabel}`} sx={styles.quotaTrack}
    >
      <Box sx={{ height: '100%', borderRadius: 'inherit', bgcolor: free ? 'primary.main' : 'error.main' }}
        style={{ width: `${percent}%`, minWidth: used ? 6 : 0 }} />
    </Box>
    <Box sx={{ ...styles.quotaAmount, color: free ? 'var(--app-text-muted)' : 'error.main' }}>
      <Box component="b" sx={{ color: free ? 'var(--app-text)' : 'inherit' }}>{usedLabel}</Box> из {limitLabel}
    </Box>
  </Box>;
}

export default function FilesWorkspace({ schoolPublicId }: { schoolPublicId: string }) {
  const page = useFilesPage(schoolPublicId);
  return (
    <Box data-testid="files-dropzone" sx={styles.container} onDragEnter={page.handleDrag} onDragOver={page.handleDrag} onDragLeave={page.handleDrag} onDrop={page.handleDrop}>
      <FilesToolbar {...page} />
      <StorageQuota quota={page.quota} />
      {page.dragActive && (
        <Box sx={styles.dropZone}>
          <CloudUploadIcon sx={styles.dropZoneIcon} />
          <Typography variant="body1" sx={styles.dropZoneTitle}>Перетащите файлы сюда для быстрой загрузки</Typography>
        </Box>
      )}
      <FilesList {...page} />
      <FileDeleteDialog {...page} />
      {page.previewFile && (
        <FilePreviewDialog key={page.previewFile.publicId} schoolPublicId={schoolPublicId} file={page.previewFile} onClose={page.handleClosePreview} onDownload={file => { void page.handleDownloadFile(file); }} />
      )}
      <FileUploadProgress items={page.uploadItems} onCancel={page.handleCancelUpload} />
    </Box>
  );
}
