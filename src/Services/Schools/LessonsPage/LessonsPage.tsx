import { useNavigate } from 'react-router-dom';
import LessonsMainPage from '@/Services/Lessons/LessonsMainPage';
import { Box } from '@mui/material';
import { getIsPhoneDevice } from '@/Assets/device.utils';
import { useCurrentSchool } from '@/Services/AppShell/hooks/useCurrentSchool';

export default function LessonsPage() {
  const navigate = useNavigate();
  const { capabilities } = useCurrentSchool();

  const handleOpenLesson = (id: string, title: string) => {
    navigate(`/app/lessons/${id}?edit=${capabilities.canTeach}`, {
      state: { id, title },
    });
  };

  return (
    <Box sx={{ height: '100%' }}>
      <LessonsMainPage
        onOpenLesson={handleOpenLesson}
        canManageLessons={capabilities.canTeach && !getIsPhoneDevice()}
      />
    </Box>
  );
}
