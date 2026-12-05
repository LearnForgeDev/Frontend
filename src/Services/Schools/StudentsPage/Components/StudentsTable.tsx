import type { StudentsTableProps } from './StudentsTable.type';
import { useEffect, useRef } from 'react';
import { Alert, Avatar, Box, Button, Chip, IconButton, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography, useMediaQuery, useTheme } from '@mui/material';
import ChatBubbleOutlineRoundedIcon from '@mui/icons-material/ChatBubbleOutlineRounded';
import { ClipLoader } from 'react-spinners';
import { useStudents } from '../hooks/useStudents';
import { rosterRows } from '../../utils/roster.utils';
import { GROUP_COLORS, groupColor } from '../../utils/groupColor.utils';
import StudentGroupMenu from '../../components/StudentGroupMenu/StudentGroupMenu';
import { getStudentInitials } from './StudentsTable.utils';
import * as S from './StudentsTable.styles';

export function StudentsTable({
  schoolPublicId, groups, search = '', filters = [], onToggleMembership, isGroupWriting = false, onGroupMenuRemoved, onOpenChat,
}: StudentsTableProps) {
  const compact = useMediaQuery(useTheme().breakpoints.down('sm'));
  const studentsQuery = useStudents(schoolPublicId);
  const menuStudentId = useRef<string | null>(null);
  const students = studentsQuery.data ?? [];
  const rows = rosterRows(students, groups, search, filters);

  useEffect(() => {
    const activeId = menuStudentId.current;
    if (activeId && !rows.some(row => row.id === activeId && row.assigned)) {
      menuStudentId.current = null;
      onGroupMenuRemoved();
    }
  }, [rows, onGroupMenuRemoved]);

  if (studentsQuery.isLoading) {
    return (
      <Box role="status" sx={S.loadingSx}>
        <ClipLoader color="var(--app-primary)" size={30} />
      </Box>
    );
  }

  if (studentsQuery.isError) {
    return (
      <Alert
        severity="error"
        action={<Button color="inherit" onClick={() => void studentsQuery.refetch()}>Повторить</Button>}
      >
        Не удалось загрузить учеников.
      </Alert>
    );
  }

  if (students.length === 0) {
    return <Typography sx={S.emptySx}>В школе пока нет учеников.</Typography>;
  }

  if (!rows.length) {
    return <Typography sx={S.emptySx}>Ученики не найдены.</Typography>;
  }
  return (
    <TableContainer sx={S.cardSx}>
      <Table aria-label="Ученики школы" sx={S.tableSx}>
        <TableHead>
          <TableRow>
            <TableCell>Ученик</TableCell>
            {!compact && <TableCell>Группы</TableCell>}
            <TableCell align="right" sx={S.actionCellSx}>Действия</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map(({ student, name: displayName, id: studentPublicId, assigned }) => {
            const groupLabels = assigned?.length ? assigned.map(group => <Chip key={group.publicId} component="span" size="small" sx={S.groupChipSx}
              label={<><span aria-hidden="true" style={{ color: GROUP_COLORS[groupColor(group)].value }}>●</span> {group.name}</>} />)
              : assigned ? 'Без группы' : student.groupNames?.join(', ') || '—';
            const groupCell = groups && assigned && studentPublicId && onToggleMembership
              ? <StudentGroupMenu studentName={displayName} groups={groups} assigned={assigned} isWriting={isGroupWriting}
                onToggle={group => onToggleMembership(group, studentPublicId)}
                onOpenChange={open => { menuStudentId.current = open ? studentPublicId : null; }}>{groupLabels}</StudentGroupMenu>
              : groupLabels;
            return (
              <TableRow key={studentPublicId ?? `${displayName}-${student.email ?? ''}`} hover>
                <TableCell>
                  <Box sx={S.studentCellSx}>
                    <Avatar sx={S.avatarSx}>{getStudentInitials(displayName)}</Avatar>
                    <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                      <Typography sx={S.studentNameSx}>{displayName}</Typography>
                      {student.email && (
                        <Typography variant="body2" color="text.secondary">{student.email}</Typography>
                      )}
                      {compact && <Box sx={S.compactGroupsSx}>{groupCell}</Box>}
                    </Box>
                  </Box>
                </TableCell>
                {!compact && <TableCell>{groupCell}</TableCell>}
                <TableCell align="right">
                  <IconButton sx={{ width: 44, height: 44 }}
                    aria-label={`Написать: ${displayName}`}
                    disabled={!studentPublicId}
                    onClick={() => studentPublicId && onOpenChat(studentPublicId)}
                  >
                    <ChatBubbleOutlineRoundedIcon />
                  </IconButton>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
