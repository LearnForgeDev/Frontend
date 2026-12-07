import { useRef, useState } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Tab, Tabs, TextField } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { useCurrentSchool } from '@/Services/AppShell/hooks/useCurrentSchool';
import { useHeader } from '@/Services/AppShell/hooks/useHeader';
import { InviteTokenWidget } from '../SchoolOverview/Components/InviteTokenWidget';
import StudentGroups from '../components/StudentGroups/StudentGroups';
import RosterGroupFilter from '../components/RosterGroupFilter/RosterGroupFilter';
import { useStudentGroups } from '../hooks/useStudentGroups';
import { WITHOUT_GROUP } from '../utils/groupColor.utils';
import InviteList from './Components/InviteList';
import { StudentsTable } from './Components/StudentsTable';

export default function StudentsPage() {
  const { schoolPublicId, capabilities } = useCurrentSchool();
  const navigate = useNavigate();
  const directory = useStudentGroups(schoolPublicId ?? '');
  const [view, setView] = useState('students');
  const [search, setSearch] = useState('');
  const searchInput = useRef<HTMLInputElement>(null);
  const [filters, setFilters] = useState<string[]>([]);
  const [manage, setManage] = useState(false);
  const groups = directory.data?.groups;
  const selection = groups ? filters.filter(id => id === WITHOUT_GROUP || groups.some(group => group.publicId === id)) : [];
  useHeader({ title: 'Ученики', padded: true, actions: schoolPublicId && <InviteTokenWidget key={schoolPublicId} schoolPublicId={schoolPublicId} /> });

  return <Stack sx={{ minWidth: 0, gap: 2 }}>
    <Tabs value={view} onChange={(_, value: string) => setView(value)} aria-label="Ученики и приглашения">
      <Tab value="students" label="Все ученики" /><Tab value="invites" label="Приглашения" />
    </Tabs>
    {view === 'invites' ? <InviteList key={schoolPublicId} schoolPublicId={schoolPublicId ?? ''} /> : <>
      <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
        <TextField size="small" label="Найти ученика" type="search" inputRef={searchInput} value={search}
          onChange={event => setSearch(event.target.value)} />
        <RosterGroupFilter groups={groups} selected={selection} onChange={setFilters} onManage={() => setManage(true)} />
      </Stack>
      {directory.isError && <Alert severity="warning" action={
        <Button onClick={() => void directory.refetch()}>Повторить</Button>}>
        Не удалось загрузить группы.
      </Alert>}
      <StudentsTable schoolPublicId={schoolPublicId ?? ''} groups={groups} search={search} filters={selection}
        onToggleMembership={capabilities.canTeach ? directory.toggleMembership : undefined} isGroupWriting={directory.isWriting}
        onGroupMenuRemoved={() => searchInput.current?.focus()}
        onOpenChat={id => navigate('/app/chats?user=' + encodeURIComponent(id))} />
    </>}
    <Dialog open={manage} onClose={() => setManage(false)} fullWidth maxWidth="md" aria-labelledby="manage-groups-title">
      <DialogTitle id="manage-groups-title">Управление группами</DialogTitle>
      <DialogContent><StudentGroups directory={directory} /></DialogContent>
      <DialogActions><Button onClick={() => setManage(false)}>Готово</Button></DialogActions>
    </Dialog>
  </Stack>;
}
