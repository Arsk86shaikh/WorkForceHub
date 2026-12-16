import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Database,
  Eye,
  EyeOff,
  FolderKanban,
  HardHat,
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
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800/80 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/20">
              <HardHat className="h-5 w-5" />
            </div>
            <div>
              <span className="text-base font-bold tracking-tight text-white">WorkForceHub</span>
              <span className="block text-[10px] font-semibold uppercase tracking-widest text-amber-400">
                Construction &amp; Workforce Platform
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs">
              <Database className="h-3.5 w-3.5 text-amber-400" />
              <span className="text-slate-400">Supabase:</span>
              {healthError ? (
                <span className="font-semibold text-rose-400">API offline</span>
              ) : dbConnected ? (
                <span className="font-semibold text-emerald-400">connected</span>
              ) : (
                <span className="font-semibold text-amber-300">
                  {health?.database ?? 'checking...'}
                </span>
              )}
              <button
                type="button"
                onClick={() => void handleRecheck()}
                disabled={checkingHealth}
                className="ml-1 rounded p-0.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                aria-label="Recheck database connection"
              >
                <RefreshCw className={`h-3 w-3 ${checkingHealth ? 'animate-spin' : ''}`} />
              </button>
            </div>

            <div className="flex rounded-lg border border-slate-800 bg-slate-900 p-1">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  mode === 'login'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => switchMode('register')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  mode === 'register'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Register
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="bg-blueprint-grid mx-auto grid max-w-7xl gap-10 px-6 py-10 lg:grid-cols-12 lg:items-start lg:py-12">
        <section className="space-y-8 lg:col-span-7">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              Role-Based Access • ASP.NET Core Identity + Supabase
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
              One platform for construction teams, projects, tasks, and field accountability.
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-slate-300">
              Sign in with your company account or register under an operational role to launch
              your tailored WorkForceHub dashboard. All authentication, role validation, and
              PostgreSQL queries are enforced server-side.
            </p>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                Select a Role to Preview &amp; Register
              </h2>
              <span className="text-xs text-slate-400">5 Blueprint Roles</span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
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
                    className={`group rounded-xl border p-4 text-left transition ${
                      isSelected
                        ? 'border-amber-500 bg-slate-900 ring-1 ring-amber-500/40'
                        : 'border-slate-800 bg-slate-900/75 hover:border-slate-700 hover:bg-slate-900'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-800 text-amber-400">
                          <Icon className="h-4 w-4" />
                        </div>
                        <span className="text-sm font-semibold text-white">{meta.label}</span>
                      </div>
                      {locked ? (
                        <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-slate-400">
                          Admin Invite Only
                        </span>
                      ) : role === 'CompanyAdmin' && requiresInitialAdmin === true ? (
                        <span className="rounded bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                          First Setup
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-slate-400">{meta.scope}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <ul className="grid gap-2.5 text-xs text-slate-300 sm:grid-cols-3">
            <li className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-amber-400" />
              <span>15m JWT in memory</span>
            </li>
            <li className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-amber-400" />
              <span>SHA-256 rotated refresh</span>
            </li>
            <li className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-amber-400" />
              <span>Lockout &amp; rate limiting</span>
            </li>
          </ul>
        </section>

        <section className="lg:col-span-5">
          <div className="space-y-4">
            {!healthError && health && !dbConnected && (
              <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 p-4 text-xs text-amber-200">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                  <div className="space-y-1">
                    <p className="font-semibold text-amber-300">
                      Supabase password not configured in backend user-secrets yet
                    </p>
                    <p className="text-amber-100/90">
                      Set <code className="rounded bg-slate-900 px-1">ConnectionStrings:DefaultConnection</code>{' '}
                      via <code className="rounded bg-slate-900 px-1">dotnet user-secrets set</code>{' '}
                      and restart the API so Sign In and Register persist to Supabase.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {healthError && (
              <div className="rounded-xl border border-rose-400/40 bg-rose-500/10 p-4 text-xs text-rose-200">
                <p className="font-semibold text-rose-300">Cannot reach WorkForceHub API</p>
                <p className="mt-1">
                  Start <code className="rounded bg-slate-900 px-1">WorkForceHub.API</code> on{' '}
                  <code className="rounded bg-slate-900 px-1">http://localhost:5111</code>.
                </p>
              </div>
            )}

            <div className="rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-xl sm:p-7">
              <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
                    mode === 'login'
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Lock className="h-3.5 w-3.5" />
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
                    mode === 'register'
                      ? 'bg-amber-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Register
                </button>
              </div>

              <div className="mt-5">
                <h2 className="text-xl font-bold tracking-tight text-slate-900">
                  {mode === 'register'
                    ? 'Create your WorkForceHub account'
                    : 'Sign in to your workspace'}
                </h2>
                <p className="mt-1 text-xs text-slate-600">
                  {mode === 'register'
                    ? 'Choose your role below; your dashboard adapts automatically after registration.'
                    : 'You will be routed to the dashboard matching your assigned role.'}
                </p>
              </div>

              {apiError && (
                <div
                  role="alert"
                  className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
                >
                  <div className="font-semibold">{apiError.title}</div>
                  <div className="mt-0.5 text-xs">{apiError.detail}</div>
                  {apiError.fieldErrors.length > 0 && (
                    <ul className="mt-2 list-disc space-y-0.5 pl-4 text-xs">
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
                      className="block text-xs font-semibold uppercase tracking-wide text-slate-700"
                    >
                      Full Name
                    </label>
                    <input
                      id="reg-fullName"
                      type="text"
                      autoComplete="name"
                      placeholder="e.g. Arif Shaikh"
                      {...registerForm.register('fullName')}
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
                    />
                    {registerForm.formState.errors.fullName && (
                      <p className="mt-1 text-xs text-rose-600">
                        {registerForm.formState.errors.fullName.message}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="reg-email"
                      className="block text-xs font-semibold uppercase tracking-wide text-slate-700"
                    >
                      Work Email
                    </label>
                    <input
                      id="reg-email"
                      type="email"
                      autoComplete="email"
                      placeholder="name@company.com"
                      {...registerForm.register('email')}
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
                    />
                    {registerForm.formState.errors.email && (
                      <p className="mt-1 text-xs text-rose-600">
                        {registerForm.formState.errors.email.message}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="reg-role"
                      className="block text-xs font-semibold uppercase tracking-wide text-slate-700"
                    >
                      Account Role
                    </label>
                    <select
                      id="reg-role"
                      {...registerForm.register('role')}
                      className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
                    >
                      {APP_ROLES.map((role) => {
                        const disabled = role === 'CompanyAdmin' && adminSelfRegisterLocked;
                        return (
                          <option key={role} value={role} disabled={disabled}>
                            {ROLE_META[role].label}
                            {disabled ? ' (Already initialized — Admin invite only)' : ''}
                          </option>
                        );
                      })}
                    </select>
                    <p className="mt-1 text-[11px] text-slate-500">
                      {ROLE_META[selectedRegisterRole]?.scope}
                    </p>
                  </div>

                  <div>
                    <label
                      htmlFor="reg-password"
                      className="block text-xs font-semibold uppercase tracking-wide text-slate-700"
                    >
                      Strong Password
                    </label>
                    <div className="relative mt-1.5">
                      <input
                        id="reg-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        placeholder="10+ chars, upper, lower, digit, symbol"
                        {...registerForm.register('password')}
                        className="w-full rounded-lg border border-slate-300 py-2.5 pr-10 pl-3.5 text-sm text-slate-900 outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute inset-y-0 right-2.5 flex items-center text-slate-400 hover:text-slate-700"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    {registerForm.formState.errors.password && (
                      <p className="mt-1 text-xs text-rose-600">
                        {registerForm.formState.errors.password.message}
                      </p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={registerForm.formState.isSubmitting}
                    className="w-full rounded-lg bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {registerForm.formState.isSubmitting
                      ? 'Creating Account...'
                      : `Register as ${ROLE_META[selectedRegisterRole]?.label}`}
                  </button>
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
                      className="block text-xs font-semibold uppercase tracking-wide text-slate-700"
                    >
                      Work Email
                    </label>
                    <input
                      id="login-email"
                      type="email"
                      autoComplete="email"
                      placeholder="you@company.com"
                      {...loginForm.register('email')}
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
                    />
                    {loginForm.formState.errors.email && (
                      <p className="mt-1 text-xs text-rose-600">
                        {loginForm.formState.errors.email.message}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="login-password"
                      className="block text-xs font-semibold uppercase tracking-wide text-slate-700"
                    >
                      Password
                    </label>
                    <div className="relative mt-1.5">
                      <input
                        id="login-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        placeholder="Enter your password"
                        {...loginForm.register('password')}
                        className="w-full rounded-lg border border-slate-300 py-2.5 pr-10 pl-3.5 text-sm text-slate-900 outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute inset-y-0 right-2.5 flex items-center text-slate-400 hover:text-slate-700"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    {loginForm.formState.errors.password && (
                      <p className="mt-1 text-xs text-rose-600">
                        {loginForm.formState.errors.password.message}
                      </p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={loginForm.formState.isSubmitting}
                    className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {loginForm.formState.isSubmitting ? 'Signing in...' : 'Sign In & Open Dashboard'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
