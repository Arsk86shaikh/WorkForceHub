import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { AuthPage } from './features/auth/AuthPage';
import { SecuritySettingsPage } from './features/auth/SecuritySettingsPage';
import { UserDirectoryPage } from './features/auth/UserDirectoryPage';
import { OverviewPage } from './features/dashboard/OverviewPage';
import { ProtectedRoute } from './routes/ProtectedRoute';

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<AuthPage />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route path="/" element={<OverviewPage />} />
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
