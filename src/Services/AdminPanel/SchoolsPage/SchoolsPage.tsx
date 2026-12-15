import { useHeader } from '@/Services/AppShell/hooks/useHeader';
import { Alert, Box, Button } from '@mui/material';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import { useNavigate } from 'react-router-dom';
import { useSchoolSelection } from '@/Services/Schools/hooks/useSchoolSelection';
import ActiveSchoolsList from './Components/ActiveSchoolsList';
import * as S from './SchoolsPage.styles';

export default function SchoolsPage() {
  const navigate = useNavigate();
  const { school, schoolsQuery, selectSchool } = useSchoolSelection();

  useHeader({
    title: 'Мои школы',
    actions: <Button data-testid="school-add" variant="contained" startIcon={<AddRoundedIcon />} onClick={() => navigate('/onboarding')}>Добавить школу</Button>,
  });

  return (
    <Box sx={S.pageSx}>
      {schoolsQuery.isError && (
        <Alert
          severity="error"
          action={<Button color="inherit" onClick={() => void schoolsQuery.refetch()}>Повторить</Button>}
        >
          Не удалось загрузить список школ.
        </Alert>
      )}

      <ActiveSchoolsList
        schools={schoolsQuery.data ?? []}
        isLoading={schoolsQuery.isLoading}
        activeSchoolPublicId={school?.schoolPublicId}
        onNavigateToSchool={selected => selectSchool(selected, { openCurrent: true })}
      />
    </Box>
  );
}
