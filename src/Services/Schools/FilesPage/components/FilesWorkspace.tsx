import { Box, Button, Typography } from '@mui/material';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import FileUploadProgress from '@/Assets/Components/FileUploadProgress/FileUploadProgress';
import { useFilesPage } from '../hooks/useFilesPage';
import { formatQuotaSize } from '../FilesPage.utils';
import { styles } from '../FilesPage.styles';
import FilesToolbar from './FilesToolbar';
import FilesList from './FilesList';
import FileDeleteDialog from './FileDeleteDialog';
import FilePreviewDialog from './FilePreviewDialog/FilePreviewDialog';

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
  const free = Math.max(0, limits.storageBytes - usage.storageBytes - usage.reservedBytes);
  return <Typography variant="body2" color={free ? 'text.secondary' : 'error.main'}>
    Диск школы — {formatQuotaSize(limits.storageBytes)} · Файлы — {formatQuotaSize(usage.storageBytes)}
    {usage.reservedBytes > 0 && ` · В резерве — ${formatQuotaSize(usage.reservedBytes)}`}
    {' · '}Свободно — {formatQuotaSize(free)}
  </Typography>;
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
