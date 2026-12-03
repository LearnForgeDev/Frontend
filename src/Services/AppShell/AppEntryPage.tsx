import { Alert, Box, Button } from '@mui/material';
import { ClipLoader } from 'react-spinners';
import { Navigate } from 'react-router-dom';
import { useSchoolSelection } from '@/Services/Schools/hooks/useSchoolSelection';

export default function AppEntryPage() {
  const { school, schoolsQuery } = useSchoolSelection();

  if (schoolsQuery.isLoading) {
    return (
      <Box role="status" sx={{ minHeight: 360, display: 'grid', placeItems: 'center' }}>
        <ClipLoader color="var(--app-primary)" size={32} />
      </Box>
    );
  }

  if (schoolsQuery.isError) {
    return (
      <Box sx={{ maxWidth: 560, mx: 'auto', py: 8 }}>
        <Alert
          severity="error"
          action={<Button color="inherit" onClick={() => void schoolsQuery.refetch()}>Повторить</Button>}
        >
          Не удалось загрузить список школ.
        </Alert>
      </Box>
    );
  }

  if (!school) {
    return <Navigate to="/onboarding" replace />;
  }

  return <Navigate to="/app/today" replace />;
}
