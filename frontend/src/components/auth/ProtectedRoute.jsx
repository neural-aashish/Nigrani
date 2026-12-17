import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { ROLE_HOME_PATHS, useAuth } from '../../context/AuthContext';
import { LoadingState } from '../common/StateBlocks';

export function ProtectedRoute({ allowedRoles }) {
  const { user, isAuthenticated, isBootstrapping } = useAuth();
  const location = useLocation();

  if (isBootstrapping) {
    return (
      <div className="min-h-screen bg-[#F7FAF8] flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <LoadingState label="Verifying active session..." />
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const targetPath = ROLE_HOME_PATHS[user.role] || '/';
    return <Navigate to={targetPath} replace />;
  }

  return <Outlet />;
}

export function PublicOnlyRoute() {
  const { user, isAuthenticated, isBootstrapping } = useAuth();

  if (isBootstrapping) {
    return (
      <div className="min-h-screen bg-[#F6FAF8] flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <LoadingState label="Checking session..." />
        </div>
      </div>
    );
  }

  if (isAuthenticated && user) {
    const defaultTarget = user.demoAccessId?.startsWith('AUTHOR-')
      ? '/admin/demo-users'
      : ROLE_HOME_PATHS[user.role] || '/profile';
    return <Navigate to={defaultTarget} replace />;
  }

  return <Outlet />;
}
