import { useState } from 'react';
import {
  CalendarClock,
  CheckSquare,
  Database,
  FolderKanban,
  HardHat,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Users,
  X,
} from 'lucide-react';
import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../../features/auth/useAuth';
import { ROLE_META, type AppRole } from '../../types/auth';

const NAV_LINK_BASE =
  'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors';

export function AppShell() {
  const { user, health, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const primaryRole = (user?.roles[0] ?? 'Worker') as AppRole;
  const roleMeta = ROLE_META[primaryRole] ?? ROLE_META.Worker;
  const isAdmin = user?.roles.includes('CompanyAdmin') ?? false;
  const dbConnected = health?.database === 'connected';

  const navContent = (
    <div className="flex h-full flex-col justify-between bg-slate-900 text-slate-100">
      <div>
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-500 text-slate-950 shadow-sm">
              <HardHat className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-bold tracking-tight text-white">WorkForceHub</div>
              <div className="text-[11px] font-medium uppercase tracking-wider text-amber-400">
                Field Operations
              </div>
            </div>
          </div>
          <button
            type="button"
            className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="space-y-1 px-3 py-4">
          <div className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Active Phase 1
          </div>
          <NavLink
            to="/dashboard"
            end
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `${NAV_LINK_BASE} ${
                isActive
                  ? 'bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`
            }
          >
            <LayoutDashboard className="h-4 w-4 shrink-0" />
            {primaryRole === 'Client' ? 'Client Portal' : `${roleMeta.label} Dashboard`}
          </NavLink>

          {isAdmin && (
            <NavLink
              to="/users"
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `${NAV_LINK_BASE} ${
                  isActive
                    ? 'bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`
              }
            >
              <Users className="h-4 w-4 shrink-0" />
              Workforce Access
            </NavLink>
          )}

          <NavLink
            to="/security"
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `${NAV_LINK_BASE} ${
                isActive
                  ? 'bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`
            }
          >
            <KeyRound className="h-4 w-4 shrink-0" />
            Account Security
          </NavLink>

          <div className="px-3 pt-5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Next Blueprint Phases
          </div>
          <div className="space-y-1 px-3 py-1 text-xs text-slate-500">
            <div className="flex items-center justify-between py-1.5">
              <span className="flex items-center gap-2.5">
                <FolderKanban className="h-3.5 w-3.5" />
                Projects &amp; Sites
              </span>
              <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px]">Phase 3</span>
            </div>
            <div className="flex items-center justify-between py-1.5">
              <span className="flex items-center gap-2.5">
                <CheckSquare className="h-3.5 w-3.5" />
                Field Tasks
              </span>
              <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px]">Phase 4</span>
            </div>
            <div className="flex items-center justify-between py-1.5">
              <span className="flex items-center gap-2.5">
                <CalendarClock className="h-3.5 w-3.5" />
                Attendance &amp; Leave
              </span>
              <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px]">Phase 5</span>
            </div>
          </div>
        </nav>
      </div>

      <div className="border-t border-slate-800 p-4">
        <div className="mb-3 flex items-center justify-between rounded-lg bg-slate-950/70 px-3 py-2 text-xs">
          <span className="flex items-center gap-2 text-slate-300">
            <Database className="h-3.5 w-3.5 text-amber-400" />
            Supabase DB
          </span>
          <span
            className={`inline-flex items-center gap-1.5 font-medium ${
              dbConnected ? 'text-emerald-400' : 'text-amber-300'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                dbConnected ? 'bg-emerald-400' : 'bg-amber-400'
              }`}
            />
            {health?.database ?? 'checking'}
          </span>
        </div>

        <button
          type="button"
          onClick={() => void logout()}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-700 hover:text-white"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 lg:flex">
      <aside className="hidden w-64 shrink-0 border-r border-slate-800 lg:block">
        <div className="sticky top-0 h-screen">{navContent}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-72 max-w-[85vw]">{navContent}</div>
          <button
            type="button"
            className="flex-1 bg-slate-950/60"
            onClick={() => setMobileOpen(false)}
            aria-label="Dismiss navigation overlay"
          />
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-amber-700">
                WorkForceHub Control Center
              </span>
            </div>
          </div>

          {user && (
            <div className="flex items-center gap-3">
              <div className="hidden text-right sm:block">
                <div className="text-sm font-semibold text-slate-900">{user.fullName}</div>
                <div className="text-xs text-slate-500">{user.email}</div>
              </div>
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${roleMeta.badgeClass}`}
              >
                {roleMeta.label}
              </span>
            </div>
          )}
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
