import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Eye,
  EyeOff,
  HardHat,
  Lock,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { parseApiError, type ParsedApiError } from '../../utils/errorParser';
import { useAuth } from './useAuth';

const loginSchema = z.object({
  email: z.email('Enter a valid work email address.'),
  password: z.string().min(1, 'Password is required.'),
});

const bootstrapSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters.')
    .max(150, 'Full name must be 150 characters or fewer.'),
  email: z.email('Enter a valid administrator email address.'),
  password: z
    .string()
    .min(10, 'Password must be at least 10 characters.')
    .regex(/[A-Z]/, 'Include at least one uppercase letter.')
    .regex(/[a-z]/, 'Include at least one lowercase letter.')
    .regex(/[0-9]/, 'Include at least one number.')
    .regex(/[^A-Za-z0-9]/, 'Include at least one special character.'),
});

type LoginFormValues = z.infer<typeof loginSchema>;
type BootstrapFormValues = z.infer<typeof bootstrapSchema>;

export function AuthPage() {
  const {
    isAuthenticated,
    isBootstrapping,
    requiresInitialAdmin,
    health,
    healthError,
    login,
    bootstrapAdmin,
    recheckEnvironment,
  } = useAuth();

  const navigate = useNavigate();
  const location = useLocation();
  const fromPath =
    (location.state as { from?: { pathname?: string } } | null)?.from?.pathname || '/';

  const [modeOverride, setModeOverride] = useState<'login' | 'bootstrap' | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [apiError, setApiError] = useState<ParsedApiError | null>(null);
  const [checkingHealth, setCheckingHealth] = useState(false);

  const mode = modeOverride ?? (requiresInitialAdmin === true ? 'bootstrap' : 'login');

  const loginForm = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const bootstrapForm = useForm<BootstrapFormValues>({
    resolver: zodResolver(bootstrapSchema),
    defaultValues: { fullName: '', email: '', password: '' },
  });

  if (!isBootstrapping && isAuthenticated) {
    return <Navigate to={fromPath} replace />;
  }

  const dbConnected = health?.database === 'connected';

  async function handleLoginSubmit(values: LoginFormValues) {
    setApiError(null);
    try {
      await login(values);
      navigate(fromPath, { replace: true });
    } catch (err) {
      setApiError(parseApiError(err, 'Sign in failed.'));
    }
  }

  async function handleBootstrapSubmit(values: BootstrapFormValues) {
    setApiError(null);
    try {
      await bootstrapAdmin(values);
      navigate('/', { replace: true });
    } catch (err) {
      setApiError(parseApiError(err, 'Administrator setup failed.'));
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
    <div className="min-h-screen bg-slate-950 lg:grid lg:grid-cols-12">
      <section className="bg-blueprint-grid relative flex flex-col justify-between border-b border-slate-800 bg-slate-900 px-6 py-10 text-slate-100 lg:col-span-5 lg:border-r lg:border-b-0 lg:px-10 lg:py-12">
        <div>
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/20">
              <HardHat className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-white">WorkForceHub</h1>
              <p className="text-xs font-semibold uppercase tracking-widest text-amber-400">
                Construction &amp; Workforce SaaS
              </p>
            </div>
          </div>

          <div className="mt-10 space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              Phase 1 Strong Auth Active
            </div>
            <h2 className="text-2xl font-semibold leading-snug text-white sm:text-3xl">
              Centralized site teams, project access, and field accountability.
            </h2>
            <p className="text-sm leading-relaxed text-slate-300">
              Authenticated exclusively through ASP.NET Core Identity and short-lived JWTs.
              All database reads and writes flow through the .NET API into Supabase PostgreSQL.
            </p>
          </div>

          <ul className="mt-8 space-y-3 text-sm text-slate-300">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <span>15-minute signed JWT access tokens kept strictly in memory</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <span>SHA-256 hashed refresh tokens with rotation &amp; replay detection</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <span>Account lockout (5 failed attempts), rate limiting &amp; role enforcement</span>
            </li>
          </ul>
        </div>

        <div className="mt-10 rounded-xl border border-slate-800 bg-slate-950/80 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-xs font-medium text-slate-300">
              <Database className="h-4 w-4 text-amber-400" />
              Backend &amp; Supabase Status
            </span>
            <button
              type="button"
              onClick={() => void handleRecheck()}
              disabled={checkingHealth}
              className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-50"
            >
              <RefreshCw className={`h-3 w-3 ${checkingHealth ? 'animate-spin' : ''}`} />
              Check
            </button>
          </div>
          <div className="mt-2.5 flex items-center justify-between text-xs">
            <span className="text-slate-400">PostgreSQL (`workforce` schema)</span>
            {healthError ? (
              <span className="font-semibold text-rose-400">API offline</span>
            ) : dbConnected ? (
              <span className="font-semibold text-emerald-400">connected</span>
            ) : (
              <span className="font-semibold text-amber-300">
                {health?.database ?? 'checking...'}
              </span>
            )}
          </div>
        </div>
      </section>

      <section className="flex items-center justify-center bg-slate-50 px-6 py-12 text-slate-900 lg:col-span-7 lg:px-12">
        <div className="w-full max-w-md space-y-6">
          {!healthError && health && !dbConnected && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <div className="space-y-1">
                  <p className="font-semibold">
                    Supabase database connection string not configured in backend yet
                  </p>
                  <p className="text-amber-800">
                    Run <code className="rounded bg-amber-100 px-1">dotnet user-secrets set</code>{' '}
                    for <code className="rounded bg-amber-100 px-1">ConnectionStrings:DefaultConnection</code>{' '}
                    on <code className="rounded bg-amber-100 px-1">backend/WorkForceHub.API</code>{' '}
                    and restart the API to enable live sign-in.
                  </p>
                </div>
              </div>
            </div>
          )}

          {healthError && (
            <div className="rounded-xl border border-rose-300 bg-rose-50 p-4 text-xs text-rose-900">
              <p className="font-semibold">Cannot reach WorkForceHub API</p>
              <p className="mt-1 text-rose-800">
                Ensure <code className="rounded bg-rose-100 px-1">WorkForceHub.API</code> is
                running on <code className="rounded bg-rose-100 px-1">http://localhost:5111</code>.
              </p>
            </div>
          )}

          <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm sm:p-8">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-700">
                <Lock className="h-3.5 w-3.5" />
                {mode === 'bootstrap' ? 'Initial Workspace Setup' : 'Authorized Access'}
              </div>
              {requiresInitialAdmin === true && (
                <button
                  type="button"
                  onClick={() => {
                    setApiError(null);
                    setModeOverride(mode === 'bootstrap' ? 'login' : 'bootstrap');
                  }}
                  className="text-xs font-medium text-slate-500 underline-offset-2 hover:text-slate-900 hover:underline"
                >
                  {mode === 'bootstrap' ? 'Switch to Sign In' : 'Setup First Admin'}
                </button>
              )}
            </div>

            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
              {mode === 'bootstrap'
                ? 'Create Company Admin'
                : 'Sign in to WorkForceHub'}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {mode === 'bootstrap'
                ? 'No users exist yet. Provision the primary Company Admin account for this workspace.'
                : 'Enter your assigned company credentials to access operations.'}
            </p>

            {apiError && (
              <div
                role="alert"
                className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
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

            {mode === 'bootstrap' ? (
              <form
                onSubmit={bootstrapForm.handleSubmit(handleBootstrapSubmit)}
                className="mt-6 space-y-4"
                noValidate
              >
                <div>
                  <label
                    htmlFor="bootstrap-fullName"
                    className="block text-xs font-semibold uppercase tracking-wide text-slate-700"
                  >
                    Full Name
                  </label>
                  <input
                    id="bootstrap-fullName"
                    type="text"
                    autoComplete="name"
                    placeholder="e.g. Arif Shaikh"
                    {...bootstrapForm.register('fullName')}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 shadow-xs outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
                  />
                  {bootstrapForm.formState.errors.fullName && (
                    <p className="mt-1 text-xs text-rose-600">
                      {bootstrapForm.formState.errors.fullName.message}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="bootstrap-email"
                    className="block text-xs font-semibold uppercase tracking-wide text-slate-700"
                  >
                    Work Email
                  </label>
                  <input
                    id="bootstrap-email"
                    type="email"
                    autoComplete="email"
                    placeholder="admin@company.com"
                    {...bootstrapForm.register('email')}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 shadow-xs outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
                  />
                  {bootstrapForm.formState.errors.email && (
                    <p className="mt-1 text-xs text-rose-600">
                      {bootstrapForm.formState.errors.email.message}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="bootstrap-password"
                    className="block text-xs font-semibold uppercase tracking-wide text-slate-700"
                  >
                    Strong Password
                  </label>
                  <div className="relative mt-1.5">
                    <input
                      id="bootstrap-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="10+ chars, upper, lower, digit, symbol"
                      {...bootstrapForm.register('password')}
                      className="w-full rounded-lg border border-slate-300 py-2.5 pr-10 pl-3.5 text-sm text-slate-900 shadow-xs outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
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
                  {bootstrapForm.formState.errors.password && (
                    <p className="mt-1 text-xs text-rose-600">
                      {bootstrapForm.formState.errors.password.message}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={bootstrapForm.formState.isSubmitting}
                  className="w-full rounded-lg bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {bootstrapForm.formState.isSubmitting
                    ? 'Initializing Admin...'
                    : 'Create Company Admin & Sign In'}
                </button>
              </form>
            ) : (
              <form
                onSubmit={loginForm.handleSubmit(handleLoginSubmit)}
                className="mt-6 space-y-4"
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
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 shadow-xs outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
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
                      className="w-full rounded-lg border border-slate-300 py-2.5 pr-10 pl-3.5 text-sm text-slate-900 shadow-xs outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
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
                  {loginForm.formState.isSubmitting ? 'Signing in...' : 'Sign In'}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
