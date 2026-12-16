import type { useFilesPage } from '../hooks/useFilesPage';

export type Props = Pick<ReturnType<typeof useFilesPage>,
  | 'files' | 'isLibraryEmpty' | 'isLoading' | 'isError' | 'isSuccess' | 'errorMessage' | 'retryFiles'
  | 'search' | 'filterType' | 'viewMode' | 'handleOpenPreview' | 'handleDownloadFile' | 'setDeleteConfirmFile'
>;
