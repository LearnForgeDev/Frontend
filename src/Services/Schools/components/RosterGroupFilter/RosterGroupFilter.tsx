import { useId, useState } from 'react';
import { Box, Button, Checkbox, Divider, FormControlLabel, IconButton, Popover, Stack, TextField, Typography } from '@mui/material';
import EditOutlined from '@mui/icons-material/EditOutlined';
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import type { ManagedStudentGroup } from '@/Endpoints/students/students.contract.type';
import StudentGroupDialog from '../StudentGroupDialog/StudentGroupDialog';
import { GROUP_COLORS, groupColor, WITHOUT_GROUP } from '../../utils/groupColor.utils';
import type { RosterGroupFilterProps } from './RosterGroupFilter.type';

export default function RosterGroupFilter({ directory, selected, onChange, onManage }: RosterGroupFilterProps) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<ManagedStudentGroup | null>(null);
  const groups = directory.data?.groups;
  const id = useId();
  const options = [...(groups ?? []), null].map(group => ({
    group, id: group?.publicId ?? WITHOUT_GROUP, name: group?.name ?? 'Без группы',
    color: group ? GROUP_COLORS[groupColor(group)].value : 'var(--app-text-muted)',
  }));
  const visible = options.filter(option => option.name.toLocaleLowerCase('ru').includes(search.trim().toLocaleLowerCase('ru')));
  const close = () => {
    setAnchor(null);
    setSearch('');
  };
  return <>
    <Button variant="outlined" color="inherit" disabled={!groups} endIcon={<ExpandMoreRounded />} aria-expanded={Boolean(anchor)}
      aria-controls={anchor ? id : undefined} onClick={event => setAnchor(event.currentTarget)}>
      {selected.length ? `Группы · ${selected.length}` : 'Все группы'}
    </Button>
    <Popover open={Boolean(anchor)} anchorEl={anchor} onClose={close} anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}>
      <Stack id={id} role="group" aria-label="Фильтр по группам" sx={{ width: 320, maxWidth: 'calc(100vw - 32px)', p: 1.5, gap: 1 }}>
        <TextField size="small" autoFocus label="Найти группу" value={search} onChange={e => setSearch(e.target.value)} />
        <Stack sx={{ maxHeight: 280, overflowY: 'auto' }}>
          {visible.map(({ id, name, color, group }) => <Stack key={id} direction="row" sx={{ alignItems: 'center' }}>
            <FormControlLabel sx={{ m: 0, flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}
              control={<Checkbox checked={selected.includes(id)} onChange={(_, checked) =>
                onChange(checked ? [...selected, id] : selected.filter(value => value !== id))} />}
              label={<Box component="span"><span aria-hidden="true" style={{ color }}>●</span> {name}</Box>} />
            {group && onManage && <IconButton aria-label={`Изменить группу ${name}`} aria-haspopup="dialog" disabled={directory.isWriting}
              onClick={() => {
                close();
                setEditing(group);
              }}>
              <EditOutlined fontSize="small" />
            </IconButton>}
          </Stack>)}
          {!visible.length && <Typography sx={{ p: 1 }}>Группа не найдена</Typography>}
        </Stack>
        {(selected.length > 0 || onManage) && <Divider />}
        {selected.length > 0 && <Button onClick={() => onChange([])}>Сбросить фильтр</Button>}
        {onManage && <Button aria-haspopup="dialog" disabled={directory.isWriting} onClick={() => {
          close();
          onManage();
        }}>Управление группами</Button>}
      </Stack>
    </Popover>
    {editing && onManage && <StudentGroupDialog action={{ kind: 'edit', group: editing }} members={directory.data?.members ?? []}
      isWriting={directory.isWriting} onSave={directory.save} onDelete={directory.remove} onClose={() => setEditing(null)} />}
  </>;
}
