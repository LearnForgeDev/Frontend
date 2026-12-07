import { lazy, Suspense, useEffect, useEffectEvent } from 'react';
import { Alert, Box, Button } from '@mui/material';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Navigate, Outlet, useLocation, useMatch, useNavigate } from 'react-router-dom';
import { ClipLoader } from 'react-spinners';
import { createSchoolLink, resolveSchoolLink } from '@/Endpoints/SchoolLinks/schoolLinks';
import { useSchoolSelection } from '@/Services/Schools/hooks/useSchoolSelection';
import { getSchoolCapabilities } from '@/Services/AppShell/utils/getSchoolCapabilities';
import { createSchoolLinkQueryKey, schoolLinkQueryKey, schoolLinkTarget, withSchoolLink } from '@/Services/Schools/schools.links';
import { readStoredSchool } from '@/Services/Schools/schools.storage';
import { useGlobalContext } from '@/Storage/useGlobalContext/useGlobalContext';
import { ChatProvider } from '@/Services/Chat/components/ChatProvider/ChatProvider';
import RouteLoadingFallback from './RouteLoadingFallback';

const ChatWidget = lazy(() => import('@/Services/Chat/components/ChatWidget/ChatWidget'));

export default function SchoolAccessGuard() {
  const isChatsPage = useMatch('/app/chats');
  const location = useLocation();
  const navigate = useNavigate();
  const client = useQueryClient();
  const { school, schoolsQuery } = useSchoolSelection();
  const user = useGlobalContext(state => state.auth.user);
  const remember = useGlobalContext(state => state.auth.setActiveSchoolPublicId);
  const params = new URLSearchParams(location.search);
  const token = params.get('share');
  const target = schoolLinkTarget(location.pathname, params);
  const member = schoolsQuery.data?.find(item => item.schoolPublicId === user?.activeSchoolPublicId && getSchoolCapabilities(item.roles).canAccessSchool);
  const singleSchool = schoolsQuery.data?.filter(item => getSchoolCapabilities(item.roles).canAccessSchool).length === 1;
  const active = member ?? (!target || (!user?.activeSchoolPublicId && singleSchool) ? school : undefined);
  const requiresTeacher = target?.startsWith('homework-edit/') || target?.startsWith('review/');
  const deniedTeacherPage = !token && active && requiresTeacher && !getSchoolCapabilities(active.roles).canTeach;
  const incoming = useQuery({
    queryKey: schoolLinkQueryKey(user?.userPublicId, token),
    enabled: token !== null && Boolean(target && user),
    queryFn: () => resolveSchoolLink(token!),
    retry: false,
    staleTime: 0,
    gcTime: 0,
  });
  const counterpart = token !== null && incoming.data?.target.startsWith('direct/') && target === `direct/${user?.userPublicId}`
    ? incoming.data.target.slice('direct/'.length) : null;
  const expected = token === null ? active : schoolsQuery.data?.find(item => item.schoolPublicId === incoming.data?.schoolPublicId &&
    (incoming.data?.target === target || counterpart !== null) && getSchoolCapabilities(item.roles).canAccessSchool);
  const issue = useQuery({
    queryKey: createSchoolLinkQueryKey(user?.userPublicId, active?.schoolPublicId, target),
    enabled: token === null && !deniedTeacherPage && Boolean(active && target && !target.startsWith('call/')),
    queryFn: () => createSchoolLink(active!.schoolPublicId, target!),
    retry: false,
    staleTime: 0,
    gcTime: 0,
  });
  const activateSchool = useEffectEvent((schoolPublicId: string) => {
    if (user && user.activeSchoolPublicId !== schoolPublicId) {
      remember(schoolPublicId);
      if (user.activeSchoolPublicId && readStoredSchool(user.userPublicId) === schoolPublicId) {
        window.location.replace(location.pathname + location.search + location.hash);
      }
    }
  });
  useEffect(() => {
    if (expected?.schoolPublicId) {
      activateSchool(expected.schoolPublicId);
    }
  }, [expected?.schoolPublicId, location.pathname, location.search, user?.userPublicId]);
  useEffect(() => {
    if (counterpart && user && expected?.schoolPublicId === user.activeSchoolPublicId) {
      const next = new URLSearchParams(location.search);
      next.set('user', counterpart);
      void navigate(`${location.pathname}?${next}${location.hash}`, { replace: true, state: location.state });
    }
  }, [counterpart, expected, location, navigate, user]);
  useEffect(() => {
    if (token === null && issue.data && issue.data.schoolPublicId === active?.schoolPublicId && issue.data.target === target) {
      client.setQueryData(schoolLinkQueryKey(user?.userPublicId, issue.data.id), issue.data);
      void navigate(withSchoolLink(location.pathname, location.search, location.hash, issue.data.id), { replace: true, state: location.state });
    }
  }, [active, client, issue.data, location, navigate, target, token, user?.userPublicId]);
  if (deniedTeacherPage) {
    return <Navigate to="/app/today" replace />;
  }
  if (token === null && issue.isError) {
    return <Alert severity="error" action={<Button onClick={() => void issue.refetch()}>Повторить</Button>}>
      {target?.startsWith('lesson/') ? 'Не удалось открыть статью.' : 'Не удалось открыть материал.'} Проверьте доступ и повторите попытку.
    </Alert>;
  }
  if (schoolsQuery.isError || (token !== null && incoming.isError)) {
    const retry = schoolsQuery.isError ? schoolsQuery.refetch : incoming.refetch;
    return <Alert severity="error" action={<Button onClick={() => void retry()}>Повторить</Button>}>
      {schoolsQuery.isError ? 'Не удалось проверить доступ к школе.' : 'Ссылка недоступна или у вас нет доступа.'}
    </Alert>;
  }
  if (schoolsQuery.isLoading || (expected && counterpart) || (token !== null && target && incoming.isPending) ||
    (token === null && active && target && !target.startsWith('call/') && !issue.data) ||
    (expected && expected.schoolPublicId !== user?.activeSchoolPublicId)) {
    return <Box role="status" sx={{ minHeight: 240, display: 'grid', placeItems: 'center' }}><ClipLoader size={32} color="var(--app-primary)" /></Box>;
  }
  if (!expected) {
    if (token !== null) {
      return <Alert severity="error">Ссылка не соответствует выбранному материалу или у вас нет доступа.</Alert>;
    }
    return <Navigate to={schoolsQuery.data?.length ? '/app/schools' : '/onboarding'} replace />;
  }
  return <>
    <Suspense fallback={<RouteLoadingFallback inWorkspace />}>
      <Outlet key={expected.schoolPublicId} />
    </Suspense>
    {!isChatsPage && (
      <Suspense fallback={null}>
        <ChatProvider key={expected.schoolPublicId}>
          <ChatWidget schoolPublicId={expected.schoolPublicId} />
        </ChatProvider>
      </Suspense>
    )}
  </>;
}
