import { ShieldAlert } from 'lucide-react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Card } from '../components/ui/Card';
import { useAuth } from '../features/auth/useAuth';
import type { AppRole } from '../types/auth';

interface ProtectedRouteProps {
  requiredRoles?: AppRole[];
}

export function ProtectedRoute({ requiredRoles }: ProtectedRouteProps) {
  const { isAuthenticated, isBootstrapping, user } = useAuth();
  const location = useLocation();

  if (isBootstrapping) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] text-[#172B4D]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#0D9488] border-t-transparent" />
          <p className="text-sm text-[#64748B]">Verifying workspace session...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (requiredRoles && requiredRoles.length > 0) {
    const hasRole = requiredRoles.some((role) => user.roles.includes(role));
    if (!hasRole) {
      return (
        <Card className="mx-auto max-w-lg p-8 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-700">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-[#172B4D]">Access Restricted</h2>
          <p className="mt-1.5 text-sm text-[#64748B]">
            Your role ({user.roles.join(', ')}) does not have permission to open this module.
          </p>
        </Card>
      );
    }
  }

  return <Outlet />;
}
