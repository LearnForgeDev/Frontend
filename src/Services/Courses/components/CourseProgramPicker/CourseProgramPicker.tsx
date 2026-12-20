import { useId, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { Add, ArticleOutlined, AssignmentOutlined, Close, InsertDriveFileOutlined, Search, VideocamOutlined } from '@mui/icons-material';
import { Box, Button, FormControlLabel, IconButton, InputAdornment, Radio, RadioGroup, TextField, ToggleButton, Typography } from '@mui/material';
import type { CourseResourceOption } from '../../Courses.type';
import { styles } from './CourseProgramPicker.styles';
import type { CourseProgramPickerProps } from './CourseProgramPicker.type';

const RESOURCE_TYPES = {
  0: { label: 'Файл', search: 'Поиск файлов', Icon: InsertDriveFileOutlined },
  1: { label: 'Занятие', search: 'Поиск занятий', Icon: VideocamOutlined },
  2: { label: 'Статья', search: 'Поиск статей', Icon: ArticleOutlined },
  3: { label: 'Домашнее задание', search: 'Поиск заданий', Icon: AssignmentOutlined },
};

const RESOURCE_TYPE_IDS = [0, 1, 2, 3] satisfies CourseResourceOption['reference']['itemType'][];

export default function CourseProgramPicker({ resources, disabled, onAdd, onClose, onOpenCreator, onRefreshEvents, isRefreshingEvents, onCreateArticle, isCreatingArticle }: CourseProgramPickerProps) {
  const headingId = useId();
  const [type, setType] = useState<CourseResourceOption['reference']['itemType']>(2);
  const [search, setSearch] = useState('');
  const [selectedKey, setSelectedKey] = useState('');
  const currentType = RESOURCE_TYPES[type];
  const options = resources.filter(option => option.reference.itemType === type);
  const query = search.trim().toLocaleLowerCase('ru');
  const matches = options.filter(option => option.title.toLocaleLowerCase('ru').includes(query));
  const selected = matches.find(option => option.key === selectedKey);
  const emptyLabel = query && options.length ? 'Ничего не найдено' : type === 3 ? 'Нет опубликованных заданий с доступом для вас' : 'Нет доступных ресурсов';
  const selectType = (next: CourseResourceOption['reference']['itemType']) => {
    setType(next);
    setSearch('');
    setSelectedKey('');
  };
  return (
    <Box component="section" aria-labelledby={headingId} sx={styles.panel}>
      <Box sx={styles.header}>
        <Typography id={headingId} component="h3" variant="h6" sx={styles.title}>Добавить блок</Typography>
        <IconButton type="button" aria-label="Закрыть выбор блока" onClick={onClose}><Close /></IconButton>
      </Box>
      <Box role="group" aria-label="Тип нового блока" sx={styles.types}>
        {RESOURCE_TYPE_IDS.map(id => {
          const { Icon, label } = RESOURCE_TYPES[id];
          return <ToggleButton key={id} type="button" value={id} selected={type === id} disabled={disabled} onClick={() => selectType(id)} sx={styles.typeButton}>
            <Icon fontSize="small" />{label}
          </ToggleButton>;
        })}
      </Box>
      <Box sx={styles.toolbar}>
        <TextField
          type="search"
          size="small"
          placeholder={currentType.search}
          value={search}
          onChange={event => {
            setSearch(event.target.value);
            setSelectedKey('');
          }}
          disabled={disabled}
          sx={styles.search}
          slotProps={{
            htmlInput: {
              'aria-label': currentType.search,
              onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => {
                if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                }
              },
            },
            input: { startAdornment: <InputAdornment position="start"><Search fontSize="small" /></InputAdornment> },
          }}
        />
        {(type === 1 || type === 3) && onOpenCreator && (
          <Button type="button" variant="outlined" startIcon={<Add />} disabled={disabled} title="Открыть в новой вкладке" onClick={() => {
            if (onOpenCreator(type)) {
              selectType(type);
            }
          }}>
            {type === 1 ? 'Создать занятие' : 'Создать задание'}
          </Button>
        )}
        {type === 1 && onRefreshEvents && (
          <Button type="button" disabled={disabled || isRefreshingEvents} onClick={onRefreshEvents}>
            {isRefreshingEvents ? 'Обновляем список…' : 'Обновить список'}
          </Button>
        )}
        {type === 2 && onCreateArticle && (
          <Button type="button" variant="outlined" startIcon={<Add />} disabled={disabled || isCreatingArticle} title="Открыть редактор в новой вкладке" onClick={onCreateArticle}>
            {isCreatingArticle ? 'Создаём статью…' : 'Создать статью'}
          </Button>
        )}
      </Box>
      {(type === 1 || type === 3) && onOpenCreator && (
        <Typography variant="caption" color="text.secondary">
          {type === 1 ? 'Создайте занятие' : 'Создайте и опубликуйте задание'} в новой вкладке, затем вернитесь и выберите его в списке.
        </Typography>
      )}
      {matches.length > 0 ? (
        <RadioGroup aria-label="Ресурсы школы" value={selected?.key ?? ''} onChange={(_, key) => setSelectedKey(key)} sx={styles.list}>
          {matches.map(option => <FormControlLabel
            key={option.key}
            value={option.key}
            disabled={disabled}
            control={<Radio size="small" />}
            labelPlacement="start"
            sx={styles.resource}
            label={<Box component="span" sx={styles.resourceLabel}>
              <Box component="span" sx={styles.resourceIcon}><currentType.Icon fontSize="small" /></Box>
              {option.title}
            </Box>}
          />)}
        </RadioGroup>
      ) : <Typography role="status" variant="body2" color="text.secondary">{emptyLabel}</Typography>}
      <Typography variant="caption" color="text.secondary">Доступ к исходным статьям, занятиям и заданиям настраивается отдельно. Добавление блока не меняет их аудиторию.</Typography>
      <Box sx={styles.actions}>
        <Button type="button" variant="contained" disabled={disabled || !selected} onClick={() => {
          if (selected) {
            onAdd(selected.reference);
          }
        }}>Добавить в программу</Button>
      </Box>
    </Box>
  );
}
