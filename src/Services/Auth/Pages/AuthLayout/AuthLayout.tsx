import AuthFrame from '../../components/AuthFrame/AuthFrame';
import { Navigate, Outlet, useLocation, useSearchParams } from 'react-router-dom';
import { useHasValidSession } from '../../hooks/useHasValidSession';
import { AuthFlowProvider } from '../../contexts/AuthFlowContext';
import { getRedirectPath } from './AuthLayout.utils';
import { AUTH_RETURN_PARAM } from './AuthLayout.const';

export default function AuthLayout() {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const hasValidSession = useHasValidSession();

  if (hasValidSession) {
    return <Navigate to={getRedirectPath({ fromLocation: searchParams.get(AUTH_RETURN_PARAM) })} replace />;
  }

  return (
    <AuthFlowProvider key={location.pathname}>
      <AuthFrame>
        <Outlet />
      </AuthFrame>
    </AuthFlowProvider>
  );
}
