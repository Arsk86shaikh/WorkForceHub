import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { AuthPage } from './features/auth/AuthPage';
import { SecuritySettingsPage } from './features/auth/SecuritySettingsPage';
import { UserDirectoryPage } from './features/auth/UserDirectoryPage';
import { useAuth } from './features/auth/useAuth';
import { OverviewPage } from './features/dashboard/OverviewPage';
import { ProtectedRoute } from './routes/ProtectedRoute';

function HomePortalRoute() {
  const { isAuthenticated, isBootstrapping } = useAuth();

  if (isBootstrapping) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-200">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-amber-500 border-t-transparent" />
          <p className="text-sm text-slate-400">Loading WorkForceHub...</p>
        </div>
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  return <AuthPage />;
}

export function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePortalRoute />} />
      <Route path="/login" element={<AuthPage initialMode="login" />} />
      <Route path="/register" element={<AuthPage initialMode="register" />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route path="/dashboard" element={<OverviewPage />} />
          <Route path="/security" element={<SecuritySettingsPage />} />

          <Route element={<ProtectedRoute requiredRoles={['CompanyAdmin']} />}>
            <Route path="/users" element={<UserDirectoryPage />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
