import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { AttendancePage } from './features/attendance/AttendancePage';
import { AuthPage } from './features/auth/AuthPage';
import { SecuritySettingsPage } from './features/auth/SecuritySettingsPage';
import { UserDirectoryPage } from './features/auth/UserDirectoryPage';
import { useAuth } from './features/auth/useAuth';
import { OverviewPage } from './features/dashboard/OverviewPage';
import { DocumentsPage } from './features/documents/DocumentsPage';
import { WorkforcePage } from './features/employees/WorkforcePage';
import { ExpensesPage } from './features/expenses/ExpensesPage';
import { LandingPage } from './features/landing/LandingPage';
import { getDashboardRouteForRole } from './features/landing/roleRouting';
import { LeavesPage } from './features/leaves/LeavesPage';
import { ProjectsPage } from './features/projects/ProjectsPage';
import { ReportsPage } from './features/reports/ReportsPage';
import { SettingsPage } from './features/settings/SettingsPage';
import { SubscriptionPage } from './features/subscription/SubscriptionPage';
import { TasksPage } from './features/tasks/TasksPage';
import { TeamsPage } from './features/teams/TeamsPage';
import { ProtectedRoute } from './routes/ProtectedRoute';

function HomePortalRoute() {
  const { isAuthenticated, isBootstrapping, user } = useAuth();

  if (isBootstrapping) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F8FB] text-[#0F172A]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#0D9488] border-t-transparent" />
          <p className="text-sm font-medium text-[#64748B]">Loading WorkAxis...</p>
        </div>
      </div>
    );
  }

  if (isAuthenticated && user) {
    return <Navigate to={getDashboardRouteForRole(user.roles[0])} replace />;
  }

  return <LandingPage />;
}

function DashboardRoleRedirect() {
  const { user } = useAuth();
  return <Navigate to={getDashboardRouteForRole(user?.roles[0])} replace />;
}

export function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePortalRoute />} />
      <Route path="/login" element={<AuthPage initialMode="login" />} />
      <Route path="/register" element={<AuthPage initialMode="register" />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route path="/dashboard" element={<DashboardRoleRedirect />} />

          <Route element={<ProtectedRoute requiredRoles={['CompanyAdmin']} />}>
            <Route path="/dashboard/admin" element={<OverviewPage roleView="CompanyAdmin" />} />
          </Route>

          <Route element={<ProtectedRoute requiredRoles={['ProjectManager']} />}>
            <Route
              path="/dashboard/manager"
              element={<OverviewPage roleView="ProjectManager" />}
            />
          </Route>

          <Route element={<ProtectedRoute requiredRoles={['Supervisor']} />}>
            <Route
              path="/dashboard/supervisor"
              element={<OverviewPage roleView="Supervisor" />}
            />
          </Route>

          <Route element={<ProtectedRoute requiredRoles={['Worker']} />}>
            <Route path="/dashboard/worker" element={<OverviewPage roleView="Worker" />} />
          </Route>

          <Route element={<ProtectedRoute requiredRoles={['Client']} />}>
            <Route path="/dashboard/client" element={<OverviewPage roleView="Client" />} />
          </Route>

          <Route path="/projects" element={<ProjectsPage />} />
          <Route path="/documents" element={<DocumentsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/security" element={<SecuritySettingsPage />} />

          <Route
            element={
              <ProtectedRoute
                requiredRoles={['CompanyAdmin', 'ProjectManager', 'Supervisor', 'Worker']}
              />
            }
          >
            <Route path="/tasks" element={<TasksPage />} />
            <Route path="/attendance" element={<AttendancePage />} />
            <Route path="/leaves" element={<LeavesPage />} />
          </Route>

          <Route
            element={
              <ProtectedRoute requiredRoles={['CompanyAdmin', 'ProjectManager', 'Supervisor']} />
            }
          >
            <Route path="/workforce" element={<WorkforcePage />} />
            <Route path="/teams" element={<TeamsPage />} />
          </Route>

          <Route
            element={<ProtectedRoute requiredRoles={['CompanyAdmin', 'ProjectManager']} />}
          >
            <Route path="/expenses" element={<ExpensesPage />} />
          </Route>

          <Route
            element={
              <ProtectedRoute requiredRoles={['CompanyAdmin', 'ProjectManager', 'Client']} />
            }
          >
            <Route path="/reports" element={<ReportsPage />} />
          </Route>

          <Route element={<ProtectedRoute requiredRoles={['CompanyAdmin', 'ProjectManager']} />}>
            <Route path="/subscription" element={<SubscriptionPage />} />
          </Route>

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
