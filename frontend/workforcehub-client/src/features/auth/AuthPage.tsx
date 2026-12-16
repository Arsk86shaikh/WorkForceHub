import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertTriangle,
  Building2,
  CalendarClock,
  CheckCircle2,
  Database,
  Eye,
  EyeOff,
  FileText,
  FolderKanban,
  HardHat,
  KanbanSquare,
  Lock,
  RefreshCw,
  ShieldCheck,
  UserPlus,
  Users,
  Wrench,
} from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { APP_ROLES, ROLE_META, type AppRole } from '../../types/auth';
import { parseApiError, type ParsedApiError } from '../../utils/errorParser';
import { useAuth } from './useAuth';

const loginSchema = z.object({
  email: z.email('Enter a valid work email address.'),
  password: z.string().min(1, 'Password is required.'),
});

const registerSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters.')
    .max(150, 'Full name must be 150 characters or fewer.'),
  email: z.email('Enter a valid work email address.'),
  role: z.enum(['CompanyAdmin', 'ProjectManager', 'Supervisor', 'Worker', 'Client']),
  password: z
    .string()
    .min(10, 'Password must be at least 10 characters.')
    .regex(/[A-Z]/, 'Include at least one uppercase letter.')
    .regex(/[a-z]/, 'Include at least one lowercase letter.')
    .regex(/[0-9]/, 'Include at least one number.')
    .regex(/[^A-Za-z0-9]/, 'Include at least one special character.'),
});

type LoginFormValues = z.infer<typeof loginSchema>;
type RegisterFormValues = z.infer<typeof registerSchema>;

interface AuthPageProps {
  initialMode?: 'login' | 'register';
}

const ROLE_ICON: Record<AppRole, typeof ShieldCheck> = {
  CompanyAdmin: ShieldCheck,
  ProjectManager: FolderKanban,
  Supervisor: Users,
  Worker: Wrench,
  Client: Building2,
};

const PLATFORM_HIGHLIGHTS = [
  {
    icon: FolderKanban,
    title: 'Projects & Milestones',
    description:
      'Track project budgets, site locations, member allocations, and phase milestones in table or card view.',
  },
  {
    icon: KanbanSquare,
    title: 'Kanban Task Workflow',
    description:
      'Move field tasks across Pending, In Progress, Review, and Completed with server-validated approvals.',
  },
  {
    icon: Users,
    title: 'Workforce & Teams',
    description:
      'Organize departments, skill matrices, team assignments, and role-scoped account provisioning.',
  },
  {
    icon: CalendarClock,
    title: 'Attendance, Leave & Docs',
    description:
      'Reconcile site check-ins, leave approvals, project expenses, and private construction documents.',
  },
];

export function AuthPage({ initialMode }: AuthPageProps) {
  const {
    isAuthenticated,
    isBootstrapping,
    requiresInitialAdmin,
    health,
    healthError,
    login,
    register: registerUser,
    recheckEnvironment,
  } = useAuth();

  const navigate = useNavigate();
  const location = useLocation();
  const fromPath =
    (location.state as { from?: { pathname?: string } } | null)?.from?.pathname || '/dashboard';

  const [modeOverride, setModeOverride] = useState<'login' | 'register' | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [apiError, setApiError] = useState<ParsedApiError | null>(null);
  const [checkingHealth, setCheckingHealth] = useState(false);

  const mode =
    modeOverride ??
    initialMode ??
    (requiresInitialAdmin === true ? 'register' : 'login');

  const loginForm = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const registerForm = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: '',
      email: '',
      role: requiresInitialAdmin === false ? 'Worker' : 'CompanyAdmin',
      password: '',
    },
  });

  const selectedRegisterRole = useWatch({
    control: registerForm.control,
    name: 'role',
  });

  if (!isBootstrapping && isAuthenticated) {
    return <Navigate to={fromPath === '/' ? '/dashboard' : fromPath} replace />;
  }

  const dbConnected = health?.database === 'connected';
  const adminSelfRegisterLocked = requiresInitialAdmin === false;

  function switchMode(nextMode: 'login' | 'register') {
    setApiError(null);
    setModeOverride(nextMode);
    if (nextMode === 'register' && adminSelfRegisterLocked && selectedRegisterRole === 'CompanyAdmin') {
      registerForm.setValue('role', 'Worker');
    }
  }

  function handleSelectRoleCard(role: AppRole) {
    setApiError(null);
    setModeOverride('register');
    if (role === 'CompanyAdmin' && adminSelfRegisterLocked) {
      registerForm.setValue('role', 'Worker');
      setApiError({
        title: 'Company Admin already initialized',
        detail:
          'An administrator already exists. Self-registration supports Project Manager, Supervisor, Worker, and Client roles.',
        fieldErrors: [],
      });
      return;
    }
    registerForm.setValue('role', role);
  }

  async function handleLoginSubmit(values: LoginFormValues) {
    setApiError(null);
    try {
      await login(values);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setApiError(parseApiError(err, 'Sign in failed.'));
    }
  }

  async function handleRegisterSubmit(values: RegisterFormValues) {
    setApiError(null);
    try {
      await registerUser(values);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setApiError(parseApiError(err, 'Registration failed.'));
    }
  }

  async function handleRecheck() {
    setCheckingHealth(true);
    try {
      await recheckEnvironment();
    } finally {
      setCheckingHealth(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#172B4D]">
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#142D4E] text-white">
              <HardHat className="h-5 w-5" />
            </div>
            <div>
              <span className="text-base font-bold tracking-tight text-[#172B4D]">
                WorkForceHub
              </span>
              <span className="block text-[11px] font-medium text-[#64748B]">
                Construction &amp; Workforce Operations
              </span>
            </div>
          </div>

          <nav className="hidden items-center gap-6 text-sm font-medium text-[#64748B] md:flex">
            <a href="#modules" className="hover:text-[#172B4D]">
              Modules
            </a>
            <a href="#roles" className="hover:text-[#172B4D]">
              Role Governance
            </a>
            <a href="#security" className="hover:text-[#172B4D]">
              Security
            </a>
          </nav>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs">
              <Database className="h-3.5 w-3.5 text-[#142D4E]" />
              <span className="text-[#64748B]">Supabase:</span>
              {healthError ? (
                <span className="font-semibold text-rose-700">API offline</span>
              ) : dbConnected ? (
                <span className="font-semibold text-emerald-700">connected</span>
              ) : (
                <span className="font-semibold text-amber-700">
                  {health?.database ?? 'checking...'}
                </span>
              )}
              <button
                type="button"
                onClick={() => void handleRecheck()}
                disabled={checkingHealth}
                className="rounded p-0.5 text-[#64748B] hover:bg-white hover:text-[#172B4D]"
                aria-label="Recheck database connection"
              >
                <RefreshCw className={`h-3 w-3 ${checkingHealth ? 'animate-spin' : ''}`} />
              </button>
            </div>

            <Button
              variant="secondary"
              size="sm"
              onClick={() => switchMode('login')}
              className={mode === 'login' ? 'border-[#142D4E] text-[#142D4E]' : ''}
            >
              Sign In
            </Button>
            <Button variant="primary" size="sm" onClick={() => switchMode('register')}>
              Register
            </Button>
          </div>
        </div>
      </header>

      <main>
        <section className="border-b border-[#E2E8F0] bg-white">
          <div className="mx-auto grid max-w-7xl gap-10 px-6 py-12 lg:grid-cols-12 lg:items-start lg:py-14">
            <div className="space-y-6 lg:col-span-7">
              <Badge variant="navy" dot>
                Enterprise Workforce &amp; Project Control
              </Badge>

              <h1 className="text-3xl font-bold tracking-tight text-[#172B4D] sm:text-4xl">
                Coordinate construction sites, field crews, and client visibility from one trusted workspace.
              </h1>

              <p className="max-w-2xl text-base leading-relaxed text-[#64748B]">
                WorkForceHub replaces scattered spreadsheets and site chats with role-governed
                project tracking, Kanban task approvals, attendance logs, and centralized
                ASP.NET Core Identity security backed by Supabase PostgreSQL.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button variant="primary" onClick={() => switchMode('register')}>
                  <UserPlus className="h-4 w-4" />
                  Create Role Account
                </Button>
                <Button variant="secondary" onClick={() => switchMode('login')}>
                  <Lock className="h-4 w-4" />
                  Sign In to Workspace
                </Button>
              </div>

              <div className="grid gap-3 pt-2 sm:grid-cols-3">
                <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                  <div className="text-xs font-medium text-[#64748B]">Identity Authority</div>
                  <div className="mt-1 text-sm font-semibold text-[#172B4D]">
                    ASP.NET Identity + JWT
                  </div>
                </div>
                <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                  <div className="text-xs font-medium text-[#64748B]">Session Hardening</div>
                  <div className="mt-1 text-sm font-semibold text-[#172B4D]">
                    SHA-256 Token Rotation
                  </div>
                </div>
                <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                  <div className="text-xs font-medium text-[#64748B]">Data Ownership</div>
                  <div className="mt-1 text-sm font-semibold text-[#172B4D]">
                    EF Core `workforce` Schema
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5">
              {!healthError && health && !dbConnected && (
                <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    <div>
                      <p className="font-semibold">
                        Supabase DB password not configured in user-secrets yet
                      </p>
                      <p className="mt-0.5 text-amber-800">
                        Set <code className="rounded bg-amber-100 px-1">ConnectionStrings:DefaultConnection</code>{' '}
                        via <code className="rounded bg-amber-100 px-1">dotnet user-secrets set</code>{' '}
                        and restart the API to persist Sign In and Register to Supabase.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {healthError && (
                <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800">
                  <p className="font-semibold">Cannot reach WorkForceHub API</p>
                  <p className="mt-0.5">
                    Ensure <code className="rounded bg-rose-100 px-1">WorkForceHub.API</code> is
                    running on <code className="rounded bg-rose-100 px-1">http://localhost:5111</code>.
                  </p>
                </div>
              )}

              <Card className="p-6 shadow-sm sm:p-7">
                <div className="grid grid-cols-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-1">
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className={`flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold transition-colors ${
                      mode === 'login'
                        ? 'bg-[#0D9488] text-white shadow-xs'
                        : 'text-[#64748B] hover:text-[#172B4D]'
                    }`}
                  >
                    <Lock className="h-3.5 w-3.5" />
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => switchMode('register')}
                    className={`flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold transition-colors ${
                      mode === 'register'
                        ? 'bg-[#0D9488] text-white shadow-xs'
                        : 'text-[#64748B] hover:text-[#172B4D]'
                    }`}
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    Register
                  </button>
                </div>

                <div className="mt-5">
                  <h2 className="text-lg font-semibold text-[#172B4D]">
                    {mode === 'register'
                      ? 'Create role-based account'
                      : 'Sign in to WorkForceHub'}
                  </h2>
                  <p className="mt-1 text-xs text-[#64748B]">
                    {mode === 'register'
                      ? 'Select your operational role to launch your tailored dashboard.'
                      : 'Enter your assigned company credentials to open your dashboard.'}
                  </p>
                </div>

                {apiError && (
                  <div
                    role="alert"
                    className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs text-rose-800"
                  >
                    <div className="font-semibold">{apiError.title}</div>
                    <div className="mt-0.5">{apiError.detail}</div>
                    {apiError.fieldErrors.length > 0 && (
                      <ul className="mt-1.5 list-disc space-y-0.5 pl-4">
                        {apiError.fieldErrors.map((msg) => (
                          <li key={msg}>{msg}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                {mode === 'register' ? (
                  <form
                    onSubmit={registerForm.handleSubmit(handleRegisterSubmit)}
                    className="mt-5 space-y-4"
                    noValidate
                  >
                    <div>
                      <label
                        htmlFor="reg-fullName"
                        className="block text-xs font-semibold text-[#172B4D]"
                      >
                        Full Name
                      </label>
                      <input
                        id="reg-fullName"
                        type="text"
                        autoComplete="name"
                        placeholder="e.g. Arif Shaikh"
                        {...registerForm.register('fullName')}
                        className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#172B4D] outline-none transition focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20"
                      />
                      {registerForm.formState.errors.fullName && (
                        <p className="mt-1 text-xs text-rose-700">
                          {registerForm.formState.errors.fullName.message}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="reg-email"
                        className="block text-xs font-semibold text-[#172B4D]"
                      >
                        Work Email
                      </label>
                      <input
                        id="reg-email"
                        type="email"
                        autoComplete="email"
                        placeholder="name@company.com"
                        {...registerForm.register('email')}
                        className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#172B4D] outline-none transition focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20"
                      />
                      {registerForm.formState.errors.email && (
                        <p className="mt-1 text-xs text-rose-700">
                          {registerForm.formState.errors.email.message}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="reg-role"
                        className="block text-xs font-semibold text-[#172B4D]"
                      >
                        Account Role
                      </label>
                      <select
                        id="reg-role"
                        {...registerForm.register('role')}
                        className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#172B4D] outline-none transition focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20"
                      >
                        {APP_ROLES.map((role) => {
                          const disabled = role === 'CompanyAdmin' && adminSelfRegisterLocked;
                          return (
                            <option key={role} value={role} disabled={disabled}>
                              {ROLE_META[role].label}
                              {disabled ? ' (Admin invite only)' : ''}
                            </option>
                          );
                        })}
                      </select>
                      <p className="mt-1 text-[11px] text-[#64748B]">
                        {ROLE_META[selectedRegisterRole]?.scope}
                      </p>
                    </div>

                    <div>
                      <label
                        htmlFor="reg-password"
                        className="block text-xs font-semibold text-[#172B4D]"
                      >
                        Strong Password
                      </label>
                      <div className="relative mt-1">
                        <input
                          id="reg-password"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          placeholder="10+ chars, upper, lower, digit, symbol"
                          {...registerForm.register('password')}
                          className="w-full rounded-lg border border-[#E2E8F0] bg-white py-2 pr-10 pl-3 text-sm text-[#172B4D] outline-none transition focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          className="absolute inset-y-0 right-2.5 flex items-center text-[#64748B] hover:text-[#172B4D]"
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                        >
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                      {registerForm.formState.errors.password && (
                        <p className="mt-1 text-xs text-rose-700">
                          {registerForm.formState.errors.password.message}
                        </p>
                      )}
                    </div>

                    <Button
                      type="submit"
                      variant="primary"
                      className="w-full"
                      disabled={registerForm.formState.isSubmitting}
                    >
                      {registerForm.formState.isSubmitting
                        ? 'Creating Account...'
                        : `Register as ${ROLE_META[selectedRegisterRole]?.label}`}
                    </Button>
                  </form>
                ) : (
                  <form
                    onSubmit={loginForm.handleSubmit(handleLoginSubmit)}
                    className="mt-5 space-y-4"
                    noValidate
                  >
                    <div>
                      <label
                        htmlFor="login-email"
                        className="block text-xs font-semibold text-[#172B4D]"
                      >
                        Work Email
                      </label>
                      <input
                        id="login-email"
                        type="email"
                        autoComplete="email"
                        placeholder="you@company.com"
                        {...loginForm.register('email')}
                        className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#172B4D] outline-none transition focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20"
                      />
                      {loginForm.formState.errors.email && (
                        <p className="mt-1 text-xs text-rose-700">
                          {loginForm.formState.errors.email.message}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="login-password"
                        className="block text-xs font-semibold text-[#172B4D]"
                      >
                        Password
                      </label>
                      <div className="relative mt-1">
                        <input
                          id="login-password"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="current-password"
                          placeholder="Enter your password"
                          {...loginForm.register('password')}
                          className="w-full rounded-lg border border-[#E2E8F0] bg-white py-2 pr-10 pl-3 text-sm text-[#172B4D] outline-none transition focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          className="absolute inset-y-0 right-2.5 flex items-center text-[#64748B] hover:text-[#172B4D]"
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                        >
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                      {loginForm.formState.errors.password && (
                        <p className="mt-1 text-xs text-rose-700">
                          {loginForm.formState.errors.password.message}
                        </p>
                      )}
                    </div>

                    <Button
                      type="submit"
                      variant="primary"
                      className="w-full"
                      disabled={loginForm.formState.isSubmitting}
                    >
                      {loginForm.formState.isSubmitting ? 'Signing in...' : 'Sign In & Open Dashboard'}
                    </Button>
                  </form>
                )}
              </Card>
            </div>
          </div>
        </section>

        <section id="modules" className="mx-auto max-w-7xl px-6 py-12">
          <div className="max-w-2xl">
            <h2 className="text-xl font-semibold text-[#172B4D]">
              Unified modules for field and office teams
            </h2>
            <p className="mt-1 text-sm text-[#64748B]">
              Purpose-built workflows connecting project planning, workforce capacity, attendance,
              and client visibility.
            </p>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {PLATFORM_HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <Card key={item.title} className="p-5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-[#142D4E]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <h3 className="mt-3 text-sm font-semibold text-[#172B4D]">{item.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">
                    {item.description}
                  </p>
                </Card>
              );
            })}
          </div>
        </section>

        <section id="roles" className="border-t border-[#E2E8F0] bg-white">
          <div className="mx-auto max-w-7xl px-6 py-12">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold text-[#172B4D]">
                  Role-based governance across five operational personas
                </h2>
                <p className="mt-1 text-sm text-[#64748B]">
                  Click any role below to pre-select it in the registration form.
                </p>
              </div>
              <Badge variant="neutral">Server-enforced authorization</Badge>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {APP_ROLES.map((role) => {
                const Icon = ROLE_ICON[role];
                const meta = ROLE_META[role];
                const isSelected = mode === 'register' && selectedRegisterRole === role;
                const locked = role === 'CompanyAdmin' && adminSelfRegisterLocked;

                return (
                  <button
                    key={role}
                    type="button"
                    onClick={() => handleSelectRoleCard(role)}
                    className={`flex flex-col justify-between rounded-lg border p-4 text-left transition-colors ${
                      isSelected
                        ? 'border-[#0D9488] bg-[#0D9488]/5 ring-1 ring-[#0D9488]'
                        : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#142D4E]/30 hover:bg-white'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#142D4E] text-white">
                          <Icon className="h-4 w-4" />
                        </div>
                        {locked ? (
                          <Badge variant="neutral">Admin Only</Badge>
                        ) : role === 'CompanyAdmin' && requiresInitialAdmin === true ? (
                          <Badge variant="teal">First Setup</Badge>
                        ) : null}
                      </div>
                      <h3 className="mt-3 text-sm font-semibold text-[#172B4D]">{meta.label}</h3>
                      <p className="mt-1 text-xs leading-relaxed text-[#64748B]">{meta.scope}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <section id="security" className="border-t border-[#E2E8F0] bg-[#142D4E] text-white">
          <div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 px-6 py-10 lg:flex-row lg:items-center">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-teal-300">
                <FileText className="h-3.5 w-3.5" />
                Enterprise Architecture Baseline
              </div>
              <h2 className="text-lg font-semibold">
                Zero direct browser database credentials. Every request validated in .NET 10.
              </h2>
              <p className="text-xs text-slate-300">
                Short-lived JWT bearer access tokens, HttpOnly SHA-256 rotated refresh tokens,
                account lockout, and rate limiting.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-200">
              <span className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-white/5 px-3 py-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-teal-300" />
                15m Access JWT
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-white/5 px-3 py-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-teal-300" />
                5-Attempt Lockout
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-white/5 px-3 py-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-teal-300" />
                ProblemDetails API
              </span>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
