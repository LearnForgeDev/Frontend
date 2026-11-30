import { useId, useState } from 'react';
import { Box, Button, Checkbox, Divider, FormControlLabel, Popover, Stack, TextField, Typography } from '@mui/material';
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import { GROUP_COLORS, groupColor, WITHOUT_GROUP } from '../../utils/groupColor.utils';
import type { RosterGroupFilterProps } from './RosterGroupFilter.type';

export default function RosterGroupFilter({ groups, selected, onChange, onManage }: RosterGroupFilterProps) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [search, setSearch] = useState('');
  const id = useId();
  const options = (groups ?? []).map(group => ({ id: group.publicId, name: group.name, color: GROUP_COLORS[groupColor(group)].value }));
  options.push({ id: WITHOUT_GROUP, name: 'Без группы', color: 'var(--app-text-muted)' });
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
      <Stack id={id} role="group" aria-label="Фильтр по группам" sx={{ width: 280, maxWidth: '90vw', p: 1.5, gap: 1 }}>
        <TextField size="small" autoFocus label="Найти группу" value={search} onChange={e => setSearch(e.target.value)} />
        <Stack sx={{ maxHeight: 280, overflowY: 'auto' }}>
          {visible.map(option => <FormControlLabel key={option.id} sx={{ m: 0 }}
            control={<Checkbox checked={selected.includes(option.id)} onChange={(_, checked) =>
              onChange(checked ? [...selected, option.id] : selected.filter(id => id !== option.id))} />}
            label={<Box component="span"><span aria-hidden="true" style={{ color: option.color }}>●</span>  {option.name}</Box>} />)}
          {!visible.length && <Typography sx={{ p: 1 }}>Группа не найдена</Typography>}
        </Stack>
        <Divider />
        {selected.length > 0 && <Button onClick={() => onChange([])}>Сбросить фильтр</Button>}
        <Button onClick={() => {
          close();
          onManage();
        }}>Управление группами</Button>
      </Stack>
    </Popover>
  </>;
}
