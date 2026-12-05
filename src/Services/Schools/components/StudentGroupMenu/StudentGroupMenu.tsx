import { useId, useRef, useState } from 'react';
import { Box, ButtonBase, ListItemIcon, ListSubheader, Menu, MenuItem, Typography } from '@mui/material';
import CheckRoundedIcon from '@mui/icons-material/CheckRounded';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import type { ManagedStudentGroup } from '@/Endpoints/students/students.contract.type';
import { GROUP_COLORS, groupColor } from '../../utils/groupColor.utils';
import type { StudentGroupMenuProps } from './StudentGroupMenu.type';

export default function StudentGroupMenu({ studentName, groups, assigned, isWriting, onToggle, onOpenChange, children }: StudentGroupMenuProps) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [error, setError] = useState('');
  const writing = useRef(false);
  const menuId = useId();
  const label = `Группы ученика ${studentName}`;
  const currentGroups = assigned.map(group => group.name).join(', ') || 'Без группы';

  const close = () => {
    if (writing.current || isWriting) {
      return;
    }
    setAnchor(null);
    setError('');
    onOpenChange(false);
  };

  const toggle = async (group: ManagedStudentGroup) => {
    if (writing.current || isWriting) {
      return;
    }
    writing.current = true;
    setError('');
    try {
      if (!await onToggle(group)) {
        setError('Состав группы изменился. Проверьте список и попробуйте ещё раз.');
      }
    } catch {
      setError('Не удалось изменить группу. Попробуйте ещё раз.');
    } finally {
      writing.current = false;
    }
  };

  return <>
    <ButtonBase
      aria-label={`${label}: ${currentGroups}`}
      aria-haspopup="menu"
      aria-expanded={Boolean(anchor)}
      aria-controls={anchor ? menuId : undefined}
      onClick={event => {
        setAnchor(event.currentTarget);
        onOpenChange(true);
      }}
      sx={{ minHeight: 32, maxWidth: '100%', gap: 0.5, borderRadius: 1, '&.Mui-focusVisible': { outline: '2px solid var(--app-focus)' } }}
    >
      <Box component="span" sx={{ display: 'flex', flexWrap: 'wrap', minWidth: 0 }}>{children}</Box>
      <ExpandMoreRoundedIcon fontSize="small" sx={{ flexShrink: 0 }} />
    </ButtonBase>
    <Menu
      open={Boolean(anchor)}
      anchorEl={anchor}
      onClose={close}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
      slotProps={{ list: { id: menuId, 'aria-label': label, 'aria-busy': isWriting }, paper: { sx: { minWidth: 200 } } }}
    >
      {error && <ListSubheader disableSticky sx={{ py: 1.5 }}>
        <Typography role="alert" variant="body2" color="error">{error}</Typography>
      </ListSubheader>}
      {!groups.length && <MenuItem disabled>В школе пока нет групп</MenuItem>}
      {[...groups].sort((left, right) => left.name.localeCompare(right.name, 'ru')).map(group => {
        const checked = assigned.some(item => item.publicId === group.publicId);
        return <MenuItem key={group.publicId} role="menuitemcheckbox" aria-checked={checked} aria-disabled={isWriting}
          onClick={() => void toggle(group)} sx={{ whiteSpace: 'normal', overflowWrap: 'anywhere' }}>
          <ListItemIcon>{checked && <CheckRoundedIcon fontSize="small" />}</ListItemIcon>
          <span><span aria-hidden="true" style={{ color: GROUP_COLORS[groupColor(group)].value }}>●</span> {group.name}</span>
        </MenuItem>;
      })}
    </Menu>
  </>;
}
