import { useState, type ComponentType } from 'react';
import {
  BarChart3,
  Bell,
  Building2,
  CalendarCheck2,
  CalendarOff,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  FileText,
  FolderKanban,
  HardHat,
  KanbanSquare,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Receipt,
  Settings,
  Users,
  UsersRound,
  X,
} from 'lucide-react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  INITIAL_NOTIFICATIONS,
  WORKSPACES,
  type SampleNotification,
} from '../../data/workforceSampleData';
import { useAuth } from '../../features/auth/useAuth';
import { getDashboardRouteForRole } from '../../features/landing/roleRouting';
import { APP_ROLES, ROLE_META, type AppRole } from '../../types/auth';

interface NavItem {
  label: string;
  to: string;
  icon: ComponentType<{ className?: string }>;
  roles: AppRole[];
}

const SIDEBAR_ITEMS: NavItem[] = [
  {
    label: 'Dashboard',
    to: '/dashboard',
    icon: LayoutDashboard,
    roles: [...APP_ROLES],
  },
  {
    label: 'Projects',
    to: '/projects',
    icon: FolderKanban,
    roles: [...APP_ROLES],
  },
  {
    label: 'Tasks',
    to: '/tasks',
    icon: KanbanSquare,
    roles: ['CompanyAdmin', 'ProjectManager', 'Supervisor', 'Worker'],
  },
  {
    label: 'Workforce',
    to: '/workforce',
    icon: Users,
    roles: ['CompanyAdmin', 'ProjectManager', 'Supervisor'],
  },
  {
    label: 'Teams',
    to: '/teams',
    icon: UsersRound,
    roles: ['CompanyAdmin', 'ProjectManager', 'Supervisor'],
  },
  {
    label: 'Attendance',
    to: '/attendance',
    icon: CalendarCheck2,
    roles: ['CompanyAdmin', 'ProjectManager', 'Supervisor', 'Worker'],
  },
  {
    label: 'Leave Management',
    to: '/leaves',
    icon: CalendarOff,
    roles: ['CompanyAdmin', 'ProjectManager', 'Supervisor', 'Worker'],
  },
  {
    label: 'Expenses',
    to: '/expenses',
    icon: Receipt,
    roles: ['CompanyAdmin', 'ProjectManager'],
  },
  {
    label: 'Reports',
    to: '/reports',
    icon: BarChart3,
    roles: ['CompanyAdmin', 'ProjectManager', 'Client'],
  },
  {
    label: 'Documents',
    to: '/documents',
    icon: FileText,
    roles: [...APP_ROLES],
  },
  {
    label: 'Settings',
    to: '/settings',
    icon: Settings,
    roles: [...APP_ROLES],
  },
];

const ROUTE_BREADCRUMBS: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/dashboard/admin': 'Company Admin Dashboard',
  '/dashboard/manager': 'Project Manager Dashboard',
  '/dashboard/supervisor': 'Supervisor Dashboard',
  '/dashboard/worker': 'Worker Dashboard',
  '/dashboard/client': 'Client Portal',
  '/projects': 'Projects',
  '/tasks': 'Tasks',
  '/workforce': 'Workforce',
  '/users': 'User Accounts',
  '/teams': 'Teams',
  '/attendance': 'Attendance',
  '/leaves': 'Leave Management',
  '/expenses': 'Expenses',
  '/reports': 'Reports',
  '/documents': 'Documents',
  '/settings': 'Settings',
  '/security': 'Settings / Security',
};

export function AppShell() {
  const { user, health, logout } = useAuth();
  const location = useLocation();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [workspaceId, setWorkspaceId] = useState(WORKSPACES[0].id);
  const [workspaceMenuOpen, setWorkspaceMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [notifications, setNotifications] = useState<SampleNotification[]>(INITIAL_NOTIFICATIONS);

  const primaryRole = (user?.roles[0] ?? 'Worker') as AppRole;
  const roleMeta = ROLE_META[primaryRole] ?? ROLE_META.Worker;
  const workspaceOnline = health?.database === 'connected';
  const dashboardRoute = getDashboardRouteForRole(primaryRole);

  const visibleNavItems = SIDEBAR_ITEMS.filter((item) => item.roles.includes(primaryRole)).map(
    (item) => (item.to === '/dashboard' ? { ...item, to: dashboardRoute } : item),
  );
  const activeWorkspace = WORKSPACES.find((w) => w.id === workspaceId) ?? WORKSPACES[0];
  const unreadCount = notifications.filter((n) => n.unread).length;

  const breadcrumbLabel = ROUTE_BREADCRUMBS[location.pathname] ?? 'Dashboard';
  const initials = (user?.fullName || 'WF')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  function markAllNotificationsRead() {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
  }

  function renderSidebar(isMobile = false) {
    const isCollapsed = !isMobile && collapsed;

    return (
      <div className="flex h-full flex-col justify-between bg-[#142D4E] text-white">
        <div>
          <div
            className={`flex items-center border-b border-white/10 px-4 py-3.5 ${
              isCollapsed ? 'justify-center' : 'justify-between'
            }`}
          >
            <Link to={dashboardRoute} className="flex items-center gap-2.5 overflow-hidden">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#0D9488] text-white">
                <HardHat className="h-4 w-4" />
              </div>
              {!isCollapsed && (
                <div className="truncate">
                  <div className="text-sm font-bold tracking-tight text-white">WorkForceHub</div>
                  <div className="text-[10px] font-medium text-slate-300">
                    {activeWorkspace.code}
                  </div>
                </div>
              )}
            </Link>

            {isMobile ? (
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-md p-1 text-slate-300 hover:bg-white/10 hover:text-white"
                aria-label="Close sidebar"
              >
                <X className="h-4 w-4" />
              </button>
            ) : (
              !isCollapsed && (
                <button
                  type="button"
                  onClick={() => setCollapsed(true)}
                  className="rounded-md p-1 text-slate-300 hover:bg-white/10 hover:text-white"
                  aria-label="Collapse sidebar"
                >
                  <PanelLeftClose className="h-4 w-4" />
                </button>
              )
            )}
          </div>

          {isCollapsed && !isMobile && (
            <div className="flex justify-center border-b border-white/10 py-2">
              <button
                type="button"
                onClick={() => setCollapsed(false)}
                className="rounded-md p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
                aria-label="Expand sidebar"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>
            </div>
          )}

          <nav className="space-y-0.5 px-2.5 py-3">
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  title={isCollapsed ? item.label : undefined}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                      isCollapsed ? 'justify-center px-2' : ''
                    } ${
                      isActive
                        ? 'bg-[#0D9488] text-white shadow-xs'
                        : 'text-slate-200 hover:bg-white/10 hover:text-white'
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {!isCollapsed && <span className="truncate">{item.label}</span>}
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-white/10 p-3">
          {!isCollapsed ? (
            <div className="mb-2.5 flex items-center justify-between rounded-md bg-black/20 px-2.5 py-2 text-[11px]">
              <span className="flex items-center gap-1.5 text-slate-300">
                <CheckCircle2 className="h-3.5 w-3.5 text-teal-300" />
                Workspace
              </span>
              <span
                className={`inline-flex items-center gap-1.5 font-medium ${
                  workspaceOnline ? 'text-emerald-300' : 'text-slate-300'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    workspaceOnline ? 'bg-emerald-400' : 'bg-teal-400'
                  }`}
                />
                {workspaceOnline ? 'Online' : 'Active'}
              </span>
            </div>
          ) : (
            <div title="Workspace Active" className="mb-2.5 flex justify-center">
              <span
                className={`h-2 w-2 rounded-full ${
                  workspaceOnline ? 'bg-emerald-400' : 'bg-teal-400'
                }`}
              />
            </div>
          )}

          <button
            type="button"
            onClick={() => void logout()}
            title="Sign Out"
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-white/10 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            {!isCollapsed && <span>Sign Out</span>}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#172B4D] lg:flex">
      <aside
        className={`hidden shrink-0 border-r border-[#142D4E] transition-all duration-150 lg:block ${
          collapsed ? 'w-16' : 'w-60'
        }`}
      >
        <div className="sticky top-0 h-screen">{renderSidebar(false)}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64 max-w-[82vw]">{renderSidebar(true)}</div>
          <button
            type="button"
            className="flex-1 bg-[#142D4E]/50"
            onClick={() => setMobileOpen(false)}
            aria-label="Dismiss navigation overlay"
          />
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white px-4 py-2.5 sm:px-6">
          <div className="flex items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="rounded-lg border border-[#E2E8F0] p-1.5 text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#172B4D] lg:hidden"
                aria-label="Open navigation"
              >
                <Menu className="h-4 w-4" />
              </button>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setWorkspaceMenuOpen((o) => !o);
                    setNotificationsOpen(false);
                    setProfileMenuOpen(false);
                  }}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-medium text-[#172B4D] hover:bg-white"
                >
                  <Building2 className="h-3.5 w-3.5 text-[#142D4E]" />
                  <span className="max-w-[160px] truncate sm:max-w-xs">
                    {activeWorkspace.name}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 text-[#64748B]" />
                </button>

                {workspaceMenuOpen && (
                  <div className="absolute left-0 z-40 mt-1.5 w-72 rounded-lg border border-[#E2E8F0] bg-white p-1.5 shadow-lg">
                    <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
                      Active Workspace
                    </div>
                    {WORKSPACES.map((ws) => (
                      <button
                        key={ws.id}
                        type="button"
                        onClick={() => {
                          setWorkspaceId(ws.id);
                          setWorkspaceMenuOpen(false);
                        }}
                        className="flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-xs hover:bg-[#F8FAFC]"
                      >
                        <div>
                          <div className="font-medium text-[#172B4D]">{ws.name}</div>
                          <div className="text-[11px] text-[#64748B]">{ws.timezone}</div>
                        </div>
                        {ws.id === workspaceId && (
                          <Check className="h-3.5 w-3.5 text-[#0D9488]" />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <nav
                aria-label="Breadcrumb"
                className="hidden items-center gap-1.5 text-xs text-[#64748B] md:flex"
              >
                <span className="text-[#E2E8F0]">|</span>
                <Link to={dashboardRoute} className="hover:text-[#172B4D]">
                  WorkForceHub
                </Link>
                <ChevronRight className="h-3.5 w-3.5" />
                <span className="font-medium text-[#172B4D]">{breadcrumbLabel}</span>
              </nav>
            </div>

            <div className="flex items-center gap-2.5">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setNotificationsOpen((o) => !o);
                    setWorkspaceMenuOpen(false);
                    setProfileMenuOpen(false);
                  }}
                  className="relative rounded-lg border border-[#E2E8F0] bg-white p-2 text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#172B4D]"
                  aria-label="Notifications"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#0D9488] text-[10px] font-semibold text-white">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notificationsOpen && (
                  <div className="absolute right-0 z-40 mt-1.5 w-80 rounded-lg border border-[#E2E8F0] bg-white shadow-lg">
                    <div className="flex items-center justify-between border-b border-[#E2E8F0] px-3.5 py-2.5">
                      <span className="text-xs font-semibold text-[#172B4D]">Notifications</span>
                      <button
                        type="button"
                        onClick={markAllNotificationsRead}
                        className="text-[11px] font-medium text-[#0D9488] hover:text-[#0F766E]"
                      >
                        Mark all read
                      </button>
                    </div>
                    <div className="divide-y divide-[#E2E8F0]">
                      {notifications.map((n) => (
                        <div
                          key={n.id}
                          className={`px-3.5 py-2.5 text-xs ${
                            n.unread ? 'bg-[#0D9488]/5' : 'bg-white'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[#172B4D]">{n.title}</span>
                            <span className="text-[10px] text-[#64748B]">{n.timeAgo}</span>
                          </div>
                          <p className="mt-0.5 text-[#64748B]">{n.detail}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {user && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen((o) => !o);
                      setNotificationsOpen(false);
                      setWorkspaceMenuOpen(false);
                    }}
                    className="flex items-center gap-2.5 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-left hover:bg-[#F8FAFC]"
                  >
                    <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#142D4E] text-xs font-semibold text-white">
                      {initials}
                    </div>
                    <div className="hidden sm:block">
                      <div className="text-xs font-semibold text-[#172B4D]">{user.fullName}</div>
                      <div className="text-[11px] text-[#64748B]">{roleMeta.label}</div>
                    </div>
                    <ChevronDown className="h-3.5 w-3.5 text-[#64748B]" />
                  </button>

                  {profileMenuOpen && (
                    <div className="absolute right-0 z-40 mt-1.5 w-56 rounded-lg border border-[#E2E8F0] bg-white p-1.5 shadow-lg">
                      <div className="border-b border-[#E2E8F0] px-2.5 py-2">
                        <div className="text-xs font-semibold text-[#172B4D]">{user.fullName}</div>
                        <div className="truncate text-[11px] text-[#64748B]">{user.email}</div>
                        <span
                          className={`mt-1.5 inline-flex rounded border px-1.5 py-0.5 text-[10px] font-medium ${roleMeta.badgeClass}`}
                        >
                          {roleMeta.label}
                        </span>
                      </div>
                      <Link
                        to="/settings"
                        onClick={() => setProfileMenuOpen(false)}
                        className="mt-1 flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs text-[#172B4D] hover:bg-[#F8FAFC]"
                      >
                        <Settings className="h-3.5 w-3.5 text-[#64748B]" />
                        Settings &amp; Security
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          void logout();
                        }}
                        className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs text-rose-700 hover:bg-rose-50"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        Sign Out
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
