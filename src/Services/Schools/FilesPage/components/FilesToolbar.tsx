import type { ChangeEvent } from 'react';
import { useHeader } from '@/Services/AppShell/hooks/useHeader';
import type { Props } from './FilesToolbar.type';
import { Box, Button, TextField, CircularProgress, FormControl, InputLabel, Select, MenuItem, ToggleButtonGroup, ToggleButton, InputAdornment } from '@mui/material';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import SearchIcon from '@mui/icons-material/Search';
import GridViewIcon from '@mui/icons-material/GridView';
import ViewListIcon from '@mui/icons-material/ViewList';
import PhotoCameraRoundedIcon from '@mui/icons-material/PhotoCameraRounded';

import { styles } from '../FilesPage.styles';

export default function FilesToolbar({ fileInputRef, cameraInputRef, handleUploadFiles, isMobile, isUploading, search, setSearch, filterType, setFilterType, viewMode, setViewMode }: Props) {
  const handleFileChange = ({ currentTarget }: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(currentTarget.files ?? []);
    currentTarget.value = '';
    void handleUploadFiles(files);
  };

  useHeader({
    title: 'Файлы',
    padded: true,
    actions: <>
      {isMobile && <Button
        variant="outlined"
        startIcon={<PhotoCameraRoundedIcon />}
        data-testid="files-camera" onClick={() => cameraInputRef.current?.click()}
        disabled={isUploading}
      >
        Снять
      </Button>}
      <Button
        variant="contained"
        startIcon={isUploading ? <CircularProgress size={20} color="inherit" /> : <CloudUploadIcon />}
        data-testid="files-upload" onClick={() => fileInputRef.current?.click()}
        disabled={isUploading}
      >
        {isUploading ? 'Загрузка...' : 'Загрузить файл'}
      </Button>
    </>,
  });
  return (
    <>
      <input data-testid="files-input" type="file" multiple hidden ref={fileInputRef} onChange={handleFileChange} />
      <input type="file" accept="image/*" data-testid="files-camera-input" capture="environment" hidden ref={cameraInputRef} onChange={handleFileChange} />
      <Box sx={styles.toolbar}>
        <Box sx={styles.searchAndFilter}>
          <TextField
            size="small"
            placeholder="Поиск файлов..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            sx={styles.searchInput}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon fontSize="small" />
                  </InputAdornment>
                ),
              },
            }}
          />

          <FormControl size="small" sx={styles.filterControl}>
            <InputLabel id="filter-type-label">Тип файла</InputLabel>
            <Select
              labelId="filter-type-label"
              value={filterType}
              label="Тип файла"
              onChange={(e) => setFilterType(e.target.value)}
            >
              <MenuItem value="all">Все форматы</MenuItem>
              <MenuItem value="document">Документы</MenuItem>
              <MenuItem value="image">Изображения</MenuItem>
              <MenuItem value="archive">Архивы</MenuItem>
              <MenuItem value="audio">Аудио</MenuItem>
              <MenuItem value="video">Видео</MenuItem>
            </Select>
          </FormControl>
        </Box>

        <ToggleButtonGroup
          value={viewMode}
          exclusive
          onChange={(_, nextView) => nextView && setViewMode(nextView)}
          size="small"
          aria-label="Режим отображения"
        >
          <ToggleButton data-testid="files-view-grid" value="grid" aria-label="Сетка">
            <GridViewIcon />
          </ToggleButton>
          <ToggleButton data-testid="files-view-list" value="list" aria-label="Список">
            <ViewListIcon />
          </ToggleButton>
        </ToggleButtonGroup>
      </Box>

    </>
  );
}
