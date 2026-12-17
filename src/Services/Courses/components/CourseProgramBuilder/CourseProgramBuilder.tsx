import { useId, useRef, useState } from 'react';
import type { DragEvent, KeyboardEvent } from 'react';
import {
  Add, ArrowDownward, ArrowUpward, ArticleOutlined, AssignmentOutlined, Close, DescriptionOutlined,
  DragIndicator, HelpOutlined, InfoOutlined, VideocamOutlined,
} from '@mui/icons-material';
import { Alert, Box, Button, ButtonBase, IconButton, NativeSelect, OutlinedInput, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import type { CourseBlock, CourseResourceOption } from '../../Courses.type';
import { useCourseProgramReorder } from '../../hooks/useCourseProgramReorder';
import { COURSE_COMPLETION_OPTIONS, OPTIONAL_COMPLETION } from '../../utils/courseCompletion.const';
import { courseBlockTitle, fromLocalDateTime, toLocalDateTime } from '../../utils/courseProgram.conversion';
import CourseProgramPicker from '../CourseProgramPicker/CourseProgramPicker';
import type { CourseBlockFieldsProps, CourseProgramBuilderProps } from './CourseProgramBuilder.type';
import { styles } from './CourseProgramBuilder.styles';

const BLOCK_KINDS = {
  0: { label: 'Файл', icon: DescriptionOutlined },
  1: { label: 'Занятие', icon: VideocamOutlined },
  2: { label: 'Статья', icon: ArticleOutlined },
  3: { label: 'Домашнее задание', icon: AssignmentOutlined },
  unsupported: { label: 'Другой блок', icon: HelpOutlined },
};

function getBlockKind(block: CourseBlock) {
  return BLOCK_KINDS[block.kind === 'supported' ? block.input.itemType : 'unsupported'];
}

function getOutlineTitle(block: CourseBlock) {
  return courseBlockTitle(block).trim() || 'Без названия';
}

function CourseBlockFields({ input, disabled, onChange }: CourseBlockFieldsProps) {
  const id = useId();
  const options = [...COURSE_COMPLETION_OPTIONS[input.itemType], OPTIONAL_COMPLETION];
  const setCompletion = (value: string) => {
    const rule = options.find(option => option.value === Number(value));
    if (rule) {
      onChange({
        ...input,
        completionRule: rule.value,
        isRequired: rule.value !== 0,
        requiredSeconds: rule.value === 2 ? input.requiredSeconds ?? 60 : null,
        completeAfterUtc: rule.value === 6 ? input.completeAfterUtc : null,
      });
    }
  };
  return <Box sx={styles.fields}>
    <Box sx={styles.field}>
      <Typography component="label" htmlFor={`${id}-title`} variant="body2" sx={styles.fieldLabel}>Название блока</Typography>
      <OutlinedInput id={`${id}-title`} size="small" required value={input.title} disabled={disabled}
        onChange={event => onChange({ ...input, title: event.target.value })} />
    </Box>
    <Box sx={styles.field}>
      <Typography component="label" htmlFor={`${id}-description`} variant="body2" sx={styles.fieldLabel}>Описание блока</Typography>
      <OutlinedInput id={`${id}-description`} size="small" multiline minRows={2} value={input.description ?? ''} disabled={disabled}
        onChange={event => onChange({ ...input, description: event.target.value || null })} />
    </Box>
    <Box sx={input.completionRule === 2 || input.completionRule === 6 ? styles.completionFields : styles.fields}>
      <Box sx={styles.field}>
        <Typography component="label" htmlFor={`${id}-completion`} variant="body2" sx={styles.fieldLabel}>Условие прохождения</Typography>
        <NativeSelect input={<OutlinedInput size="small" />} inputProps={{ id: `${id}-completion` }}
          value={input.completionRule} disabled={disabled}
          onChange={event => setCompletion(event.target.value)}>
          {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
        </NativeSelect>
      </Box>
      {input.completionRule === 2 && <Box sx={styles.field}>
        <Typography component="label" htmlFor={`${id}-duration`} variant="body2" sx={styles.fieldLabel}>Время в статье, минут</Typography>
        <OutlinedInput id={`${id}-duration`} size="small" type="number" value={(input.requiredSeconds ?? 60) / 60} disabled={disabled}
          inputProps={{ min: 1, max: 1440, step: 1, 'aria-describedby': `${id}-duration-help` }}
          onChange={event => onChange({ ...input, requiredSeconds: Number(event.target.value) * 60 })} />
      </Box>}
      {input.completionRule === 6 && <Box sx={styles.field}>
        <Typography component="label" htmlFor={`${id}-complete-after`} variant="body2" sx={styles.fieldLabel}>Засчитать после</Typography>
        <OutlinedInput id={`${id}-complete-after`} size="small" type="datetime-local" value={toLocalDateTime(input.completeAfterUtc)} required disabled={disabled}
          onChange={event => onChange({ ...input, completeAfterUtc: fromLocalDateTime(event.target.value) })} />
      </Box>}
    </Box>
    {input.completionRule === 2 && <Typography id={`${id}-duration-help`} variant="caption" color="text.secondary">
      Считаем время, пока статья открыта во вкладке. Время разных посещений складывается.
    </Typography>}
    {input.completionRule === 0 && <Typography variant="caption" color="text.secondary">
      Этот блок можно пропустить. Он не влияет на прогресс курса и не задерживает открытие следующих блоков.
    </Typography>}
    {input.completionRule === 4 && <Typography variant="caption" color="text.secondary">
      Задание должно быть проверено с проходным баллом.
    </Typography>}
    <Box component="fieldset" sx={styles.availability}>
      <Typography component="legend" variant="body2" sx={styles.availabilityLabel}>Доступность блока</Typography>
      <Box sx={styles.field}>
        <Typography component="label" htmlFor={`${id}-available-from`} variant="body2" sx={styles.fieldLabel}>Доступен с</Typography>
        <OutlinedInput id={`${id}-available-from`} size="small" type="datetime-local" value={toLocalDateTime(input.availableFromUtc)} disabled={disabled}
          onChange={event => onChange({ ...input, availableFromUtc: fromLocalDateTime(event.target.value) })} />
      </Box>
      <Box sx={styles.field}>
        <Typography component="label" htmlFor={`${id}-available-until`} variant="body2" sx={styles.fieldLabel}>Доступен до</Typography>
        <OutlinedInput id={`${id}-available-until`} size="small" type="datetime-local" value={toLocalDateTime(input.availableUntilUtc)} disabled={disabled}
          onChange={event => onChange({ ...input, availableUntilUtc: fromLocalDateTime(event.target.value) })} />
      </Box>
    </Box>
  </Box>;
}

export default function CourseProgramBuilder({
  blocks, resources, disabled, onChange, onOpenCreator, onCreateArticle, isCreatingArticle,
}: CourseProgramBuilderProps) {
  const programId = useId();
  const inspectorId = useId();
  const inspectorRef = useRef<HTMLDivElement>(null);
  const theme = useTheme();
  const addButtonRef = useRef<HTMLButtonElement>(null);
  const draggedId = useRef<string | null>(null);
  const [activeBlockId, setActiveBlockId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const { listRef, capturePositions } = useCourseProgramReorder(blocks);
  const activeBlock = blocks.find(block => block.clientId === activeBlockId) ?? blocks[0];
  const activeKind = activeBlock ? getBlockKind(activeBlock) : BLOCK_KINDS.unsupported;
  const addBlock = (input: CourseResourceOption['reference']) => {
    const block: CourseBlock = { kind: 'supported', clientId: crypto.randomUUID(), publicId: null, input: { ...input } };
    onChange([...blocks, block]);
    setAnnouncement(`«${getOutlineTitle(block)}» добавлен на позицию ${blocks.length + 1}`);
  };
  const removeBlock = (index: number) => {
    if (blocks[index].clientId === activeBlock?.clientId) {
      setActiveBlockId(blocks[index + 1]?.clientId ?? blocks[index - 1]?.clientId ?? null);
    }
    const block = blocks[index];
    setAnnouncement(`«${getOutlineTitle(block)}» убран из программы`);
    onChange(blocks.filter(item => item.clientId !== block.clientId));
  };
  const moveBlock = (index: number, destination: number) => {
    if (disabled || index < 0 || destination < 0 || destination >= blocks.length || index === destination) {
      return;
    }
    const next = [...blocks];
    const [block] = next.splice(index, 1);
    next.splice(destination, 0, block);
    capturePositions();
    setActiveBlockId(activeBlock?.clientId ?? null);
    onChange(next);
    setAnnouncement(`«${getOutlineTitle(block)}» перемещён на позицию ${destination + 1} из ${next.length}`);
  };
  const focusInspector = () => {
    const query = theme.breakpoints.down('md').replace('@media ', '');
    if (window.matchMedia?.(query).matches) {
      inspectorRef.current?.focus({ preventScroll: true });
      inspectorRef.current?.scrollIntoView?.({ block: 'start' });
    }
  };
  const selectBlock = (id: string) => {
    setPickerOpen(false);
    setActiveBlockId(id);
    focusInspector();
  };
  const openPicker = () => {
    setPickerOpen(true);
    focusInspector();
  };
  const closePicker = () => {
    setPickerOpen(false);
    addButtonRef.current?.focus();
  };
  const startDrag = (event: DragEvent<HTMLButtonElement>, id: string) => {
    if (disabled) {
      event.preventDefault();
      return;
    }
    draggedId.current = id;
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', id);
  };
  const clearDrag = () => {
    draggedId.current = null;
    setDropTargetId(null);
  };
  const dragOverBlock = (event: DragEvent<HTMLLIElement>, id: string) => {
    if (disabled || !draggedId.current) {
      return;
    }
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    setDropTargetId(draggedId.current === id ? null : id);
  };
  const dropBlock = (event: DragEvent<HTMLLIElement>, index: number) => {
    if (!draggedId.current) {
      return;
    }
    event.preventDefault();
    moveBlock(blocks.findIndex(block => block.clientId === draggedId.current), index);
    clearDrag();
  };
  const reorderFromKeyboard = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      moveBlock(index, index + (event.key === 'ArrowUp' ? -1 : 1));
    }
  };
  return <Box sx={styles.layout}>
    <Box component="section" aria-labelledby={programId} sx={styles.panel}>
      <Box>
        <Typography id={programId} component="h2" sx={styles.heading}>Программа курса</Typography>
        <Typography variant="body2" sx={styles.summary}>
          Следующий блок откроется после прохождения предыдущих обязательных блоков.
        </Typography>
      </Box>
      {!blocks.length && <Alert severity="info">
        В программе пока нет блоков. Курс можно сохранить и заполнить позже.
      </Alert>}
      {!!blocks.length && <Box component="ol" role="list" ref={listRef} sx={styles.list}>
        {blocks.map((block, index) => {
          const title = getOutlineTitle(block);
          const kind = getBlockKind(block);
          const selected = !pickerOpen && activeBlock?.clientId === block.clientId;
          return <Box component="li" key={block.clientId} data-block-id={block.clientId} data-selected={selected}
            data-drop-target={dropTargetId === block.clientId} sx={styles.block}
            onDragOver={event => dragOverBlock(event, block.clientId)} onDrop={event => dropBlock(event, index)}>
            <IconButton title="Перетащите блок или используйте стрелки вверх и вниз"
              aria-label={`Изменить позицию блока «${title}»`} disabled={disabled || blocks.length < 2}
              data-reorder-handle aria-keyshortcuts="ArrowUp ArrowDown" draggable={!disabled && blocks.length > 1} onDragStart={event => startDrag(event, block.clientId)}
              onDragEnd={clearDrag} onKeyDown={event => reorderFromKeyboard(event, index)} sx={styles.dragHandle}>
              <DragIndicator fontSize="small" />
            </IconButton>
            <Typography aria-hidden="true" variant="caption" sx={styles.index}>{index + 1}</Typography>
            <Box sx={styles.iconTile}><kind.icon fontSize="small" /></Box>
            <ButtonBase aria-label={`${title}, ${kind.label.toLocaleLowerCase('ru')}, блок ${index + 1}`}
              aria-current={selected || undefined} disabled={disabled}
              onClick={() => selectBlock(block.clientId)} sx={styles.blockButton}>
              <Typography component="span" variant="body2" sx={styles.blockTitle}>{title}</Typography>
              <Typography variant="caption" sx={styles.blockType}>{kind.label}</Typography>
            </ButtonBase>
            <Box sx={styles.blockActions}>
              <IconButton aria-label={`Переместить «${title}» выше`} disabled={disabled || index === 0}
                onClick={() => moveBlock(index, index - 1)} data-direction="up" sx={styles.action}><ArrowUpward fontSize="small" /></IconButton>
              <IconButton aria-label={`Переместить «${title}» ниже`} disabled={disabled || index === blocks.length - 1}
                onClick={() => moveBlock(index, index + 1)} data-direction="down" sx={styles.action}><ArrowDownward fontSize="small" /></IconButton>
              <IconButton aria-label={`Убрать «${title}» из курса`} disabled={disabled} onClick={() => removeBlock(index)}
                sx={styles.action}><Close fontSize="small" /></IconButton>
            </Box>
          </Box>;
        })}
      </Box>}
      <Button ref={addButtonRef} type="button" variant="outlined" startIcon={<Add />} disabled={disabled}
        aria-expanded={pickerOpen} aria-controls={inspectorId} onClick={openPicker} sx={styles.add}>
        Добавить блок
      </Button>
      <Box role="status" sx={styles.live}>{announcement}</Box>
    </Box>
    <Box ref={inspectorRef} id={inspectorId} role="region" aria-label="Панель блока" tabIndex={-1} sx={styles.inspector}>
      {pickerOpen && <CourseProgramPicker resources={resources} disabled={disabled} onAdd={addBlock} onClose={closePicker}
        onOpenCreator={onOpenCreator} onCreateArticle={onCreateArticle} isCreatingArticle={isCreatingArticle} />}
      {!pickerOpen && activeBlock && <Box component="section" aria-label="Настройки блока" sx={styles.panel}>
        <Box sx={styles.inspectorHeading}>
          <Box sx={styles.inspectorIcon}><activeKind.icon fontSize="small" /></Box>
          <Box>
            <Typography component="h2" sx={styles.heading}>Настройки блока</Typography>
            <Typography variant="body2" color="text.secondary">{activeKind.label}</Typography>
          </Box>
        </Box>
        {activeBlock.kind === 'unsupported'
          ? <Alert severity="info">{activeBlock.original.title}. Настройки этого типа сохранятся без изменений.</Alert>
          : <CourseBlockFields key={activeBlock.clientId} input={activeBlock.input} disabled={disabled}
            onChange={input => onChange(blocks.map(block => block.clientId === activeBlock.clientId ? { ...activeBlock, input } : block))} />}
        <Typography variant="caption" color="text.secondary" sx={styles.note}>
          <InfoOutlined sx={{ fontSize: 16, mt: '2px' }} />
          Доступ к исходным статьям, занятиям и заданиям настраивается отдельно. Добавление блока в курс не меняет их аудиторию.
        </Typography>
      </Box>}
    </Box>
  </Box>;
}
