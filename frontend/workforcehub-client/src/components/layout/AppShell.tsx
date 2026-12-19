import { useState, type ComponentType } from 'react';
import { useQuery } from '@tanstack/react-query';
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
  CreditCard,
  FileText,
  FolderKanban,
  Globe,
  KanbanSquare,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Receipt,
  Settings,
  Sun,
  UserPlus,
  Users,
  UsersRound,
  X,
} from 'lucide-react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  LANGUAGE_OPTIONS,
  useLanguage,
  useSubscription,
  useTheme,
  type TranslationKey,
} from '../../app/appPreferences';
import { useAuth } from '../../features/auth/useAuth';
import { workforceApi } from '../../features/employees/workforceApi';
import { getDashboardRouteForRole } from '../../features/landing/roleRouting';
import { APP_ROLES, ROLE_META, type AppRole } from '../../types/auth';
import { BrandLogo } from '../ui/BrandLogo';

interface NotificationItem {
  id: string;
  title: string;
  detail: string;
  timeAgo: string;
  unread: boolean;
}

interface NavItem {
  labelKey: TranslationKey;
  to: string;
  icon: ComponentType<{ className?: string }>;
  roles: AppRole[];
}

const SIDEBAR_ITEMS: NavItem[] = [
  {
    labelKey: 'nav.dashboard',
    to: '/dashboard',
    icon: LayoutDashboard,
    roles: [...APP_ROLES],
  },
  {
    labelKey: 'nav.projects',
    to: '/projects',
    icon: FolderKanban,
    roles: [...APP_ROLES],
  },
  {
    labelKey: 'nav.tasks',
    to: '/tasks',
    icon: KanbanSquare,
    roles: ['CompanyAdmin', 'ProjectManager', 'Supervisor', 'Worker'],
  },
  {
    labelKey: 'nav.workforce',
    to: '/workforce',
    icon: Users,
    roles: ['CompanyAdmin', 'ProjectManager', 'Supervisor'],
  },
  {
    labelKey: 'nav.users',
    to: '/users',
    icon: UserPlus,
    roles: ['CompanyAdmin'],
  },
  {
    labelKey: 'nav.teams',
    to: '/teams',
    icon: UsersRound,
    roles: ['CompanyAdmin', 'ProjectManager', 'Supervisor'],
  },
  {
    labelKey: 'nav.attendance',
    to: '/attendance',
    icon: CalendarCheck2,
    roles: ['CompanyAdmin', 'ProjectManager', 'Supervisor', 'Worker'],
  },
  {
    labelKey: 'nav.leaves',
    to: '/leaves',
    icon: CalendarOff,
    roles: ['CompanyAdmin', 'ProjectManager', 'Supervisor', 'Worker'],
  },
  {
    labelKey: 'nav.expenses',
    to: '/expenses',
    icon: Receipt,
    roles: ['CompanyAdmin', 'ProjectManager'],
  },
  {
    labelKey: 'nav.reports',
    to: '/reports',
    icon: BarChart3,
    roles: ['CompanyAdmin', 'ProjectManager', 'Client'],
  },
  {
    labelKey: 'nav.documents',
    to: '/documents',
    icon: FileText,
    roles: [...APP_ROLES],
  },
  {
    labelKey: 'nav.subscription',
    to: '/subscription',
    icon: CreditCard,
    roles: ['CompanyAdmin', 'ProjectManager'],
  },
  {
    labelKey: 'nav.settings',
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
  '/users': 'Register & Users',
  '/teams': 'Teams',
  '/attendance': 'Attendance',
  '/leaves': 'Leave Management',
  '/expenses': 'Expenses',
  '/reports': 'Reports',
  '/documents': 'Documents',
  '/subscription': 'Subscription & Billing',
  '/settings': 'Settings',
  '/security': 'Settings / Security',
};

export function AppShell() {
  const { user, health, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { language, option: langOption, setLanguage, t } = useLanguage();
  const { plan } = useSubscription();
  const location = useLocation();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [workspaceMenuOpen, setWorkspaceMenuOpen] = useState(false);
  const [languageMenuOpen, setLanguageMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const primaryRole = (user?.roles[0] ?? 'Worker') as AppRole;
  const roleMeta = ROLE_META[primaryRole] ?? ROLE_META.Worker;
  const isAdmin = primaryRole === 'CompanyAdmin';
  const canViewSubscription = primaryRole === 'CompanyAdmin' || primaryRole === 'ProjectManager';
  const isClientRole = primaryRole === 'Client';
  const workspaceOnline = health?.database === 'connected';
  const dashboardRoute = getDashboardRouteForRole(primaryRole);

  const companyQuery = useQuery({
    queryKey: ['workforce', 'company'],
    queryFn: workforceApi.getCompany,
    enabled: Boolean(user) && !isClientRole,
    staleTime: 60_000,
    retry: false,
  });

  const organizationLabel = isClientRole
    ? 'Client Project Portal'
    : companyQuery.isLoading
      ? 'Loading organization...'
      : companyQuery.data?.name || 'Organization Setup';

  const organizationSubtitle = isClientRole
    ? 'CLIENT PORTAL'
    : companyQuery.data?.primaryLocation || companyQuery.data?.timezone || 'ACTIVE TENANT';

  const visibleNavItems = SIDEBAR_ITEMS.filter((item) => item.roles.includes(primaryRole)).map(
    (item) => (item.to === '/dashboard' ? { ...item, to: dashboardRoute } : item),
  );
  const unreadCount = notifications.filter((n) => n.unread).length;

  const breadcrumbLabel = ROUTE_BREADCRUMBS[location.pathname] ?? 'Dashboard';
  const initials = (user?.fullName || 'WA')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  function closeAllMenus() {
    setWorkspaceMenuOpen(false);
    setLanguageMenuOpen(false);
    setNotificationsOpen(false);
    setProfileMenuOpen(false);
  }

  function markAllNotificationsRead() {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
  }

  function renderSidebar(isMobile = false) {
    const isCollapsed = !isMobile && collapsed;

    return (
      <div className="flex h-full flex-col justify-between bg-[#0F2540] text-white dark:bg-[#0A1426]">
        <div className="flex min-h-0 flex-1 flex-col">
          <div
            className={`flex items-center border-b border-white/10 px-4 py-4 ${
              isCollapsed ? 'justify-center' : 'justify-between'
            }`}
          >
            <Link to={dashboardRoute} className="overflow-hidden" aria-label="WorkAxis Dashboard">
              <BrandLogo variant="dark" size="sm" collapsed={isCollapsed} showTagline />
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
                  className="cursor-pointer rounded-md p-1 text-slate-300 hover:bg-white/10 hover:text-white"
                  aria-label="Collapse sidebar"
                >
                  <PanelLeftClose className="h-4 w-4" />
                </button>
              )
            )}
          </div>

          <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              const label = t(item.labelKey);
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  title={isCollapsed ? label : undefined}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-medium transition-all ${
                      isCollapsed ? 'justify-center px-2' : ''
                    } ${
                      isActive
                        ? 'bg-[#0D9488] font-semibold text-white shadow-[0_2px_8px_rgba(13,148,136,0.35)]'
                        : 'text-slate-300 hover:bg-white/[0.08] hover:text-white'
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {!isCollapsed && <span className="truncate">{label}</span>}
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2 border-t border-white/10 p-3">
          {isAdmin &&
            (!isCollapsed ? (
              <Link
                to="/users?register=1"
                onClick={() => setMobileOpen(false)}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0D9488] px-3 py-2 text-xs font-semibold text-white shadow-[0_2px_8px_rgba(13,148,136,0.3)] transition hover:bg-[#0F766E]"
                title="Register Project Manager, Supervisor, Employee, or Client"
              >
                <UserPlus className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{t('sidebar.registerStaff')}</span>
              </Link>
            ) : (
              <Link
                to="/users?register=1"
                onClick={() => setMobileOpen(false)}
                title={t('sidebar.registerStaff')}
                className="flex w-full items-center justify-center rounded-lg bg-[#0D9488] p-2 text-white shadow-xs transition hover:bg-[#0F766E]"
              >
                <UserPlus className="h-4 w-4" />
              </Link>
            ))}

          {!isCollapsed ? (
            <div className="space-y-1.5">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setLanguageMenuOpen((o) => !o)}
                  className="flex w-full cursor-pointer items-center justify-between rounded-lg border border-white/10 bg-white/[0.05] px-3 py-2 text-[11px] font-medium text-slate-200 transition hover:bg-white/10 hover:text-white"
                  aria-label={t('header.language')}
                >
                  <span className="flex items-center gap-2">
                    <Globe className="h-3.5 w-3.5 text-[#2DD4BF]" />
                    <span>{langOption.nativeLabel}</span>
                  </span>
                  <span className="flex items-center gap-1 text-[10px] font-semibold text-slate-400">
                    {langOption.shortLabel}
                    <ChevronDown className="h-3 w-3" />
                  </span>
                </button>

                {languageMenuOpen && (
                  <div className="absolute bottom-full start-0 z-50 mb-1.5 w-full rounded-xl border border-white/15 bg-[#0F2540] p-1.5 shadow-xl dark:bg-[#0D1526]">
                    {LANGUAGE_OPTIONS.map((item) => {
                      const active = item.code === language;
                      return (
                        <button
                          key={item.code}
                          type="button"
                          onClick={() => {
                            setLanguage(item.code);
                            setLanguageMenuOpen(false);
                          }}
                          className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition ${
                            active
                              ? 'bg-[#0D9488] font-semibold text-white'
                              : 'text-slate-200 hover:bg-white/10 hover:text-white'
                          }`}
                        >
                          <span>
                            {item.nativeLabel}{' '}
                            <span className={active ? 'text-teal-100' : 'text-slate-400'}>
                              ({item.shortLabel})
                            </span>
                          </span>
                          {active && <Check className="h-3 w-3" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={toggleTheme}
                className="flex w-full cursor-pointer items-center justify-between rounded-lg border border-white/10 bg-white/[0.05] px-3 py-2 text-[11px] font-medium text-slate-200 transition hover:bg-white/10 hover:text-white"
                aria-label={isDark ? t('header.themeLight') : t('header.themeDark')}
              >
                <span className="flex items-center gap-2">
                  {isDark ? (
                    <Sun className="h-3.5 w-3.5 text-amber-300" />
                  ) : (
                    <Moon className="h-3.5 w-3.5 text-[#2DD4BF]" />
                  )}
                  <span>{isDark ? t('sidebar.lightMode') : t('sidebar.darkMode')}</span>
                </span>
                <span
                  className={`flex h-4 w-7 items-center rounded-full p-0.5 transition-colors ${
                    isDark ? 'justify-end bg-[#0D9488]' : 'justify-start bg-white/20'
                  }`}
                >
                  <span className="h-3 w-3 rounded-full bg-white shadow-xs" />
                </span>
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-1.5">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setLanguageMenuOpen((o) => !o)}
                  title={`${t('header.language')}: ${langOption.label}`}
                  aria-label={t('header.language')}
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-white/10 bg-white/[0.05] text-[#2DD4BF] transition hover:bg-white/10"
                >
                  <Globe className="h-3.5 w-3.5" />
                </button>
                {languageMenuOpen && (
                  <div className="absolute bottom-0 start-full z-50 ms-2 w-40 rounded-xl border border-white/15 bg-[#0F2540] p-1.5 shadow-xl dark:bg-[#0D1526]">
                    {LANGUAGE_OPTIONS.map((item) => {
                      const active = item.code === language;
                      return (
                        <button
                          key={item.code}
                          type="button"
                          onClick={() => {
                            setLanguage(item.code);
                            setLanguageMenuOpen(false);
                          }}
                          className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition ${
                            active
                              ? 'bg-[#0D9488] font-semibold text-white'
                              : 'text-slate-200 hover:bg-white/10 hover:text-white'
                          }`}
                        >
                          <span>{item.nativeLabel}</span>
                          <span className={active ? 'text-teal-100' : 'text-slate-400'}>
                            {item.shortLabel}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={toggleTheme}
                title={isDark ? t('header.themeLight') : t('header.themeDark')}
                aria-label={isDark ? t('header.themeLight') : t('header.themeDark')}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-white/10 bg-white/[0.05] text-slate-200 transition hover:bg-white/10"
              >
                {isDark ? (
                  <Sun className="h-3.5 w-3.5 text-amber-300" />
                ) : (
                  <Moon className="h-3.5 w-3.5 text-[#2DD4BF]" />
                )}
              </button>
            </div>
          )}

          {!isCollapsed ? (
            <Link
              to={canViewSubscription ? '/subscription' : dashboardRoute}
              onClick={() => setMobileOpen(false)}
              className="block rounded-lg border border-white/10 bg-white/[0.05] px-3 py-2 text-[11px] transition hover:border-[#2DD4BF]/40 hover:bg-white/[0.08]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 font-semibold text-slate-100">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#2DD4BF]" />
                  {plan.name} Plan
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 font-semibold ${
                    workspaceOnline ? 'text-emerald-300' : 'text-[#5EEAD4]'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      workspaceOnline ? 'bg-emerald-400' : 'bg-[#2DD4BF]'
                    }`}
                  />
                  {workspaceOnline ? t('header.workspaceOnline') : t('header.workspaceActive')}
                </span>
              </div>
              <div className="mt-1 truncate text-[10px] text-slate-400">{organizationSubtitle}</div>
            </Link>
          ) : (
            <div title={`${plan.name} Plan`} className="flex justify-center py-0.5">
              <span
                className={`h-2 w-2 rounded-full ${
                  workspaceOnline ? 'bg-emerald-400' : 'bg-[#2DD4BF]'
                }`}
              />
            </div>
          )}

          <button
            type="button"
            onClick={() => void logout()}
            title={t('header.signOut')}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/[0.05] px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/10 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            {!isCollapsed && <span>{t('header.signOut')}</span>}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F6F8FB] text-[#0F172A] transition-colors dark:bg-[#0B1220] dark:text-slate-100 lg:flex">
      <aside
        className={`hidden shrink-0 border-r border-[#0F2540] transition-all duration-150 dark:border-slate-800 lg:block ${
          collapsed ? 'w-[68px]' : 'w-64'
        }`}
      >
        <div className="sticky top-0 h-screen">{renderSidebar(false)}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64 max-w-[82vw]">{renderSidebar(true)}</div>
          <button
            type="button"
            className="flex-1 bg-[#0F2540]/55 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
            aria-label="Dismiss navigation overlay"
          />
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-[#E2E8F0]/90 bg-white/95 px-4 py-2.5 backdrop-blur-md transition-colors dark:border-slate-800 dark:bg-[#0F172A]/95 sm:px-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="rounded-lg border border-[#E2E8F0] p-2 text-[#475569] hover:bg-[#F6F8FB] hover:text-[#0F172A] dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white lg:hidden"
                aria-label="Open navigation"
              >
                <Menu className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => setCollapsed((prev) => !prev)}
                title={t('header.toggleSidebar')}
                aria-label={t('header.toggleSidebar')}
                className="hidden cursor-pointer rounded-lg border border-[#E2E8F0] bg-white p-2 text-[#475569] transition-colors hover:border-[#CBD5E1] hover:bg-[#F6F8FB] hover:text-[#0F2540] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white lg:inline-flex"
              >
                {collapsed ? (
                  <PanelLeftOpen className="h-4 w-4" />
                ) : (
                  <PanelLeftClose className="h-4 w-4" />
                )}
              </button>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    const next = !workspaceMenuOpen;
                    closeAllMenus();
                    setWorkspaceMenuOpen(next);
                  }}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#E2E8F0] bg-[#F6F8FB] px-3 py-1.5 text-xs font-semibold text-[#0F2540] transition-colors hover:border-[#CBD5E1] hover:bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                >
                  <Building2 className="h-3.5 w-3.5 text-[#0D9488]" />
                  <span className="max-w-[140px] truncate sm:max-w-[200px]">
                    {organizationLabel}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 text-[#64748B]" />
                </button>

                {workspaceMenuOpen && (
                  <div className="absolute start-0 z-40 mt-2 w-72 rounded-xl border border-[#E2E8F0] bg-white p-2 shadow-[0_12px_32px_-8px_rgba(15,37,64,0.18)] dark:border-slate-700 dark:bg-[#111A2E]">
                    <div className="flex items-center justify-between px-2 py-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
                        {isClientRole ? 'Client Portal Scope' : 'Company Organization'}
                      </span>
                      <span className="rounded-full bg-[#F0FDFA] px-2 py-0.5 text-[10px] font-semibold text-[#0F766E] dark:bg-[#0D9488]/20 dark:text-teal-300">
                        {plan.badgeLabel}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between rounded-lg bg-[#F6F8FB] px-2.5 py-2 text-xs dark:bg-slate-800/70">
                      <div className="min-w-0 pr-2">
                        <div className="truncate font-semibold text-[#0F172A] dark:text-white">
                          {organizationLabel}
                        </div>
                        <div className="truncate text-[11px] text-[#64748B] dark:text-slate-400">
                          {isClientRole
                            ? user?.email
                            : companyQuery.data
                              ? `${companyQuery.data.timezone} · ${companyQuery.data.currency}`
                              : 'Configure company profile in Settings'}
                        </div>
                      </div>
                      <Check className="h-3.5 w-3.5 shrink-0 text-[#0D9488]" />
                    </div>
                    {canViewSubscription && (
                      <Link
                        to="/subscription"
                        onClick={() => setWorkspaceMenuOpen(false)}
                        className="mt-1.5 flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#0F2540] hover:bg-[#F6F8FB] dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <span>{t('header.manageSubscription')}</span>
                        <ChevronRight className="h-3.5 w-3.5" />
                      </Link>
                    )}
                    {!isClientRole && (
                      <Link
                        to="/settings"
                        onClick={() => setWorkspaceMenuOpen(false)}
                        className="mt-0.5 flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#0D9488] hover:bg-[#F0FDFA] dark:hover:bg-[#0D9488]/15"
                      >
                        <span>Organization &amp; Security Settings</span>
                        <ChevronRight className="h-3.5 w-3.5" />
                      </Link>
                    )}
                  </div>
                )}
              </div>

              <nav
                aria-label="Breadcrumb"
                className="hidden items-center gap-1.5 text-xs text-[#64748B] dark:text-slate-400 xl:flex"
              >
                <span className="text-[#E2E8F0] dark:text-slate-700">|</span>
                <Link
                  to={dashboardRoute}
                  className="font-medium hover:text-[#0F2540] dark:hover:text-white"
                >
                  WorkAxis
                </Link>
                <ChevronRight className="h-3.5 w-3.5" />
                <span className="truncate font-semibold text-[#0F172A] dark:text-slate-100">
                  {breadcrumbLabel}
                </span>
              </nav>
            </div>

            <div className="flex items-center gap-2.5">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    const next = !notificationsOpen;
                    closeAllMenus();
                    setNotificationsOpen(next);
                  }}
                  className="relative cursor-pointer rounded-lg border border-[#E2E8F0] bg-white p-2 text-[#475569] transition hover:border-[#CBD5E1] hover:bg-[#F6F8FB] hover:text-[#0F2540] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                  aria-label={t('header.notifications')}
                  title={t('header.notifications')}
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#0D9488] text-[10px] font-semibold text-white">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notificationsOpen && (
                  <div className="absolute end-0 z-40 mt-2 w-80 rounded-xl border border-[#E2E8F0] bg-white shadow-[0_12px_32px_-8px_rgba(15,37,64,0.18)] dark:border-slate-700 dark:bg-[#111A2E]">
                    <div className="flex items-center justify-between border-b border-[#E2E8F0] px-3.5 py-2.5 dark:border-slate-700">
                      <span className="text-xs font-semibold text-[#0F172A] dark:text-white">
                        {t('header.notifications')}
                      </span>
                      <button
                        type="button"
                        onClick={markAllNotificationsRead}
                        className="cursor-pointer text-[11px] font-semibold text-[#0D9488] hover:text-[#0F766E]"
                      >
                        {t('header.markAllRead')}
                      </button>
                    </div>
                    <div className="divide-y divide-[#E2E8F0] dark:divide-slate-700">
                      {notifications.length === 0 ? (
                        <div className="px-3.5 py-6 text-center text-xs text-[#64748B] dark:text-slate-400">
                          {t('header.noNotifications')}
                        </div>
                      ) : (
                        notifications.map((n) => (
                          <div
                            key={n.id}
                            className={`px-3.5 py-2.5 text-xs ${
                              n.unread
                                ? 'bg-[#0D9488]/5 dark:bg-[#0D9488]/10'
                                : 'bg-white dark:bg-[#111A2E]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-[#0F172A] dark:text-white">
                                {n.title}
                              </span>
                              <span className="text-[10px] text-[#64748B] dark:text-slate-400">
                                {n.timeAgo}
                              </span>
                            </div>
                            <p className="mt-0.5 text-[#64748B] dark:text-slate-400">{n.detail}</p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              {user && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      const next = !profileMenuOpen;
                      closeAllMenus();
                      setProfileMenuOpen(next);
                    }}
                    className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-2 py-1.5 text-start transition hover:border-[#CBD5E1] hover:bg-[#F6F8FB] dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800"
                  >
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0F2540] text-xs font-bold text-white dark:bg-[#0D9488]">
                      {initials}
                    </div>
                    <div className="hidden sm:block">
                      <div className="max-w-[130px] truncate text-xs font-semibold text-[#0F172A] dark:text-white">
                        {user.fullName}
                      </div>
                      <div className="text-[11px] text-[#64748B] dark:text-slate-400">
                        {roleMeta.label}
                      </div>
                    </div>
                    <ChevronDown className="h-3.5 w-3.5 text-[#64748B]" />
                  </button>

                  {profileMenuOpen && (
                    <div className="absolute end-0 z-40 mt-2 w-60 rounded-xl border border-[#E2E8F0] bg-white p-1.5 shadow-[0_12px_32px_-8px_rgba(15,37,64,0.18)] dark:border-slate-700 dark:bg-[#111A2E]">
                      <div className="border-b border-[#E2E8F0] px-2.5 py-2 dark:border-slate-700">
                        <div className="text-xs font-semibold text-[#0F172A] dark:text-white">
                          {user.fullName}
                        </div>
                        <div className="truncate text-[11px] text-[#64748B] dark:text-slate-400">
                          {user.email}
                        </div>
                        <span
                          className={`mt-1.5 inline-flex rounded border px-1.5 py-0.5 text-[10px] font-medium ${roleMeta.badgeClass}`}
                        >
                          {roleMeta.label}
                        </span>
                      </div>

                      {isAdmin && (
                        <Link
                          to="/users?register=1"
                          onClick={() => setProfileMenuOpen(false)}
                          className="mt-1 flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#0D9488] hover:bg-[#F0FDFA] dark:hover:bg-[#0D9488]/15"
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          Register Users (PM / Sup / Staff)
                        </Link>
                      )}

                      {canViewSubscription && (
                        <Link
                          to="/subscription"
                          onClick={() => setProfileMenuOpen(false)}
                          className="mt-0.5 flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-[#0F172A] hover:bg-[#F6F8FB] dark:text-slate-200 dark:hover:bg-slate-800"
                        >
                          <CreditCard className="h-3.5 w-3.5 text-[#64748B]" />
                          {t('header.manageSubscription')}
                        </Link>
                      )}

                      <Link
                        to="/settings"
                        onClick={() => setProfileMenuOpen(false)}
                        className="mt-0.5 flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-[#0F172A] hover:bg-[#F6F8FB] dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <Settings className="h-3.5 w-3.5 text-[#64748B]" />
                        {t('header.settingsSecurity')}
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          void logout();
                        }}
                        className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-start text-xs text-rose-700 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        {t('header.signOut')}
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
