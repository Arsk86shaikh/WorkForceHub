import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { BrandLogo } from '../../components/ui/BrandLogo';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { APP_ROLES, ROLE_META, type AppRole } from '../../types/auth';
import { parseApiError, type ParsedApiError } from '../../utils/errorParser';
import { getDashboardRouteForRole } from '../landing/roleRouting';
import { useAuth } from './useAuth';

const loginSchema = z.object({
  email: z.email('Enter a valid work email address.'),
  role: z.enum(['CompanyAdmin', 'ProjectManager', 'Supervisor', 'Worker', 'Client']),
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
  companyName: z
    .string()
    .trim()
    .max(150, 'Company name must be 150 characters or fewer.')
    .optional(),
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

const INPUT_CLASS =
  'mt-1.5 w-full rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] outline-none transition focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20';

const TRUST_POINTS = [
  'Role-governed dashboards for Admin, PM, Supervisor, Worker & Client',
  'Structured org hierarchy, department teams & live project tracking',
  'Enterprise session security with token rotation & audit visibility',
];

export function AuthPage({ initialMode = 'login' }: AuthPageProps) {
  const {
    isAuthenticated,
    isBootstrapping,
    user,
    login,
    register: registerUser,
  } = useAuth();

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const requestedRoleParam = searchParams.get('role');
  const validRequestedRole =
    requestedRoleParam && APP_ROLES.includes(requestedRoleParam as AppRole)
      ? (requestedRoleParam as AppRole)
      : null;

  const defaultRole: AppRole = validRequestedRole ?? 'CompanyAdmin';

  const [modeOverride, setModeOverride] = useState<'login' | 'register' | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [apiError, setApiError] = useState<ParsedApiError | null>(null);
  const [registerSuccessMessage, setRegisterSuccessMessage] = useState<string | null>(null);

  const mode = modeOverride ?? initialMode;

  const loginForm = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', role: defaultRole, password: '' },
  });

  const registerForm = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: '',
      email: '',
      role: defaultRole,
      companyName: '',
      password: '',
    },
  });

  const selectedRegisterRole = useWatch({
    control: registerForm.control,
    name: 'role',
  });

  const selectedLoginRole = useWatch({
    control: loginForm.control,
    name: 'role',
  });

  if (!isBootstrapping && isAuthenticated && user) {
    return <Navigate to={getDashboardRouteForRole(user.roles[0])} replace />;
  }

  function switchMode(nextMode: 'login' | 'register') {
    setApiError(null);
    setRegisterSuccessMessage(null);
    setModeOverride(nextMode);
  }

  async function handleLoginSubmit(values: LoginFormValues) {
    setApiError(null);
    setRegisterSuccessMessage(null);
    try {
      const session = await login(values);
      navigate(getDashboardRouteForRole(session.user.roles[0]), { replace: true });
    } catch (err) {
      const parsed = parseApiError(err, 'Sign in failed.');
      setApiError(
        parsed.status === 503
          ? {
              title: 'Service unavailable',
              detail: 'The workspace server is not ready yet. Please try again shortly.',
              fieldErrors: [],
            }
          : parsed,
      );
    }
  }

  async function handleRegisterSubmit(values: RegisterFormValues) {
    setApiError(null);
    setRegisterSuccessMessage(null);
    try {
      const result = await registerUser({
        fullName: values.fullName,
        email: values.email,
        role: values.role,
        password: values.password,
        companyName:
          values.role === 'CompanyAdmin' && values.companyName?.trim()
            ? values.companyName.trim()
            : undefined,
      });

      const assignedRole = result.user.roles[0] ?? values.role;
      loginForm.reset({
        email: result.user.email,
        role: assignedRole,
        password: '',
      });
      setShowPassword(false);
      setRegisterSuccessMessage(
        `${result.message} Enter your work email, password, and role (${ROLE_META[assignedRole].label}) to sign in.`,
      );
      setModeOverride('login');
      navigate('/login', { replace: true });
    } catch (err) {
      const parsed = parseApiError(err, 'Registration failed.');
      setApiError(
        parsed.status === 503
          ? {
              title: 'Service unavailable',
              detail: 'The workspace server is not ready yet. Please try again shortly.',
              fieldErrors: [],
            }
          : parsed,
      );
    }
  }

  return (
    <div className="grid min-h-screen bg-[#F6F8FB] text-[#0F172A] lg:grid-cols-12">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-[#0F2540] p-10 text-white lg:col-span-5 lg:flex xl:p-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.08)_1px,transparent_1px)] [background-size:24px_24px] opacity-40"
        />
        <div className="relative z-10">
          <Link to="/" aria-label="WorkAxis Home">
            <BrandLogo variant="dark" size="lg" showTagline />
          </Link>
        </div>

        <div className="relative z-10 my-auto py-12">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#2DD4BF]/30 bg-[#0D9488]/15 px-3 py-1 text-[11px] font-semibold tracking-[0.02em] text-[#5EEAD4]">
            <ShieldCheck className="h-3.5 w-3.5" />
            WorkAxis Cloud &middot; Enterprise Edition
          </span>

          <h2 className="mt-5 font-[var(--font-display)] text-3xl font-extrabold leading-tight tracking-[-0.03em] text-white xl:text-[34px]">
            Centralized teams, project execution, and workforce clarity.
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-slate-300">
            Sign in with your assigned role or onboard a new organization workspace to coordinate
            every department, crew, and milestone from one unified cloud dashboard.
          </p>

          <ul className="mt-8 space-y-3.5 text-[13px] text-slate-200">
            {TRUST_POINTS.map((point) => (
              <li key={point} className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#2DD4BF]" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative z-10 flex items-center justify-between border-t border-white/10 pt-6 text-xs text-slate-400">
          <span>&copy; 2026 WorkAxis</span>
          <span>Workforce &amp; Project Cloud</span>
        </div>
      </aside>

      <div className="flex flex-col lg:col-span-7">
        <header className="flex items-center justify-between border-b border-[#E2E8F0]/80 bg-white px-6 py-4 lg:border-b-0 lg:bg-transparent lg:px-10 lg:pt-8 lg:pb-0">
          <Link to="/" className="lg:hidden" aria-label="WorkAxis Home">
            <BrandLogo size="sm" showTagline />
          </Link>
          <div className="hidden lg:block" />
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#475569] shadow-2xs transition-colors hover:border-[#CBD5E1] hover:text-[#0F2540]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Home
          </Link>
        </header>

        <main className="flex flex-1 items-center justify-center px-6 py-10">
          <div className="w-full max-w-[440px]">
            <Card className="rounded-2xl p-6 shadow-[0_12px_36px_-16px_rgba(15,37,64,0.12)] sm:p-8">
              <div className="grid grid-cols-2 rounded-xl border border-[#E2E8F0] bg-[#F6F8FB] p-1">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all ${
                    mode === 'login'
                      ? 'bg-[#0D9488] text-white shadow-xs'
                      : 'text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  <Lock className="h-3.5 w-3.5" />
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all ${
                    mode === 'register'
                      ? 'bg-[#0D9488] text-white shadow-xs'
                      : 'text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Register
                </button>
              </div>

              <div className="mt-6">
                <h1 className="font-[var(--font-display)] text-[22px] font-bold tracking-[-0.025em] text-[#0F2540]">
                  {mode === 'register'
                    ? 'Create your WorkAxis account'
                    : 'Sign in to your workspace'}
                </h1>
                <p className="mt-1.5 text-[13px] leading-relaxed text-[#64748B]">
                  {mode === 'register'
                    ? 'Select any role to create your account, then sign in with your email, password, and role.'
                    : 'Enter your company email, password, and registered role to open your dashboard.'}
                </p>
              </div>

              {registerSuccessMessage && (
                <div
                  role="status"
                  className="mt-4 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs text-emerald-900"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <div>
                    <div className="font-semibold">Registration complete</div>
                    <div className="mt-0.5">{registerSuccessMessage}</div>
                  </div>
                </div>
              )}

              {apiError && (
                <div
                  role="alert"
                  className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs text-rose-800"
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
                      className="block text-xs font-semibold text-[#0F172A]"
                    >
                      Full Name
                    </label>
                    <input
                      id="reg-fullName"
                      type="text"
                      autoComplete="name"
                      placeholder="e.g. Arif Shaikh"
                      {...registerForm.register('fullName')}
                      className={INPUT_CLASS}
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
                      className="block text-xs font-semibold text-[#0F172A]"
                    >
                      Work Email
                    </label>
                    <input
                      id="reg-email"
                      type="email"
                      autoComplete="email"
                      placeholder="name@company.com"
                      {...registerForm.register('email')}
                      className={INPUT_CLASS}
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
                      className="block text-xs font-semibold text-[#0F172A]"
                    >
                      Account Role
                    </label>
                    <select
                      id="reg-role"
                      {...registerForm.register('role')}
                      className={INPUT_CLASS}
                    >
                      {APP_ROLES.map((role) => (
                        <option key={role} value={role}>
                          {ROLE_META[role].label}
                        </option>
                      ))}
                    </select>
                    <p className="mt-1 text-[11px] text-[#64748B]">
                      {ROLE_META[selectedRegisterRole]?.scope}
                    </p>
                  </div>

                  {selectedRegisterRole === 'CompanyAdmin' && (
                    <div>
                      <label
                        htmlFor="reg-companyName"
                        className="block text-xs font-semibold text-[#0F172A]"
                      >
                        Company / Organization Name
                      </label>
                      <input
                        id="reg-companyName"
                        type="text"
                        placeholder="e.g. Horizon Civil & Contractors"
                        {...registerForm.register('companyName')}
                        className={INPUT_CLASS}
                      />
                      <p className="mt-1 text-[11px] text-[#64748B]">
                        Optional — names your live company workspace right away.
                      </p>
                      {registerForm.formState.errors.companyName && (
                        <p className="mt-1 text-xs text-rose-700">
                          {registerForm.formState.errors.companyName.message}
                        </p>
                      )}
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="reg-password"
                      className="block text-xs font-semibold text-[#0F172A]"
                    >
                      Password
                    </label>
                    <div className="relative mt-1.5">
                      <input
                        id="reg-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        placeholder="10+ chars, upper, lower, digit, symbol"
                        {...registerForm.register('password')}
                        className="w-full rounded-lg border border-[#E2E8F0] bg-white py-2.5 pr-10 pl-3.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] outline-none transition focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute inset-y-0 right-3 flex items-center text-[#64748B] hover:text-[#0F172A]"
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
                      className="block text-xs font-semibold text-[#0F172A]"
                    >
                      Work Email
                    </label>
                    <input
                      id="login-email"
                      type="email"
                      autoComplete="email"
                      placeholder="you@company.com"
                      {...loginForm.register('email')}
                      className={INPUT_CLASS}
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
                      className="block text-xs font-semibold text-[#0F172A]"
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
                        className="w-full rounded-lg border border-[#E2E8F0] bg-white py-2.5 pr-10 pl-3.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] outline-none transition focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute inset-y-0 right-3 flex items-center text-[#64748B] hover:text-[#0F172A]"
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

                  <div>
                    <label
                      htmlFor="login-role"
                      className="block text-xs font-semibold text-[#0F172A]"
                    >
                      Account Role
                    </label>
                    <select
                      id="login-role"
                      {...loginForm.register('role')}
                      className={INPUT_CLASS}
                    >
                      {APP_ROLES.map((role) => (
                        <option key={role} value={role}>
                          {ROLE_META[role].label}
                        </option>
                      ))}
                    </select>
                    <p className="mt-1 text-[11px] text-[#64748B]">
                      {ROLE_META[selectedLoginRole]?.scope}
                    </p>
                  </div>

                  <Button
                    type="submit"
                    variant="primary"
                    className="w-full"
                    disabled={loginForm.formState.isSubmitting}
                  >
                    {loginForm.formState.isSubmitting ? 'Signing in...' : 'Sign In to Dashboard'}
                  </Button>
                </form>
              )}
            </Card>
          </div>
        </main>
      </div>
    </div>
  );
}
