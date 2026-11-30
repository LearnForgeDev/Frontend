import { useEffect, useRef } from 'react';
import { Alert, Button } from '@mui/material';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useMySchools } from '@/Services/Schools/hooks/useMySchools';
import { getSchoolCapabilities } from '@/Services/AppShell/utils/getSchoolCapabilities';
import { useGlobalContext } from '@/Storage/useGlobalContext/useGlobalContext';
import { readStoredSchool } from '@/Services/Schools/schools.storage';
import RouteLoadingFallback from './RouteLoadingFallback';

export default function LegacySchoolRedirect() {
  const { schoolPublicId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const schools = useMySchools();
  const redirect = useRef<string | null>(null);
  const user = useGlobalContext(state => state.auth.user);
  const allowed = schools.data?.some(item => item.schoolPublicId === schoolPublicId && getSchoolCapabilities(item.roles).canAccessSchool);
  useEffect(() => {
    if (!allowed || !schoolPublicId || !user) {
      return;
    }
    const parts = location.pathname.split('/');
    const leaf = parts.slice(4).join('/') || 'today';
    const section = parts[1] === 'admin' && leaf === 'calls' ? 'schedule' : parts[1] === 'admin' && leaf === 'settings' ? 'today' : leaf;
    const path = `/app/${section}${location.search}${location.hash}`;
    const signature = `${user.userPublicId}/${schoolPublicId}${path}`;
    if (redirect.current === signature) {
      return;
    }
    redirect.current = signature;
    const switching = user.activeSchoolPublicId && user.activeSchoolPublicId !== schoolPublicId;
    useGlobalContext.getState().auth.setActiveSchoolPublicId(schoolPublicId);
    if (switching && readStoredSchool(user.userPublicId) === schoolPublicId) {
      window.location.replace(path);
    } else {
      void navigate(path, { replace: true, state: location.state });
    }
  }, [allowed, location, navigate, schoolPublicId, user]);
  if (schools.isError) {
    return <Alert severity="error" action={<Button onClick={() => void schools.refetch()}>Повторить</Button>}>Не удалось проверить доступ к школе.</Alert>;
  }
  if (schools.data && !allowed) {
    return <Navigate to="/app/schools" replace />;
  }
  return <RouteLoadingFallback />;
}
