import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  HardHat,
  Lock,
  UserPlus,
} from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { z } from 'zod';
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

export function AuthPage({ initialMode = 'login' }: AuthPageProps) {
  const {
    isAuthenticated,
    isBootstrapping,
    user,
    health,
    login,
    register: registerUser,
  } = useAuth();
  const isInMemoryMode = health?.storage === 'in_memory';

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
          : parsed.status === 401 && isInMemoryMode
            ? {
                ...parsed,
                detail: `${parsed.detail} Backend is currently running in temporary in-memory mode — any account registered before the last API restart was cleared. Configure WorkForceHub/backend/.env with your Supabase password to keep accounts permanently.`,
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
          : parsed.status === 401 && isInMemoryMode
            ? {
                ...parsed,
                detail: `${parsed.detail} Backend is currently running in temporary in-memory mode — any account registered before the last API restart was cleared. Configure WorkForceHub/backend/.env with your Supabase password to keep accounts permanently.`,
              }
            : parsed,
      );
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-[#172B4D]">
      <header className="border-b border-[#E2E8F0] bg-white px-6 py-3.5">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#142D4E] text-white">
              <HardHat className="h-4 w-4" />
            </div>
            <span className="text-base font-bold tracking-tight text-[#172B4D]">
              WorkForceHub
            </span>
          </Link>

          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B] hover:text-[#172B4D]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Home
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-6 py-10">
        <div className="w-full max-w-md space-y-4">
          {isInMemoryMode && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs text-amber-900"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div>
                <div className="font-semibold">Temporary In-Memory Database Active</div>
                <p className="mt-0.5 leading-relaxed">
                  Supabase is not configured in <code className="font-mono">backend/.env</code>{' '}
                  yet, so users reset whenever the backend restarts. Copy{' '}
                  <code className="font-mono">backend/.env.example</code> to{' '}
                  <code className="font-mono">backend/.env</code>, add your Supabase password, and
                  restart the API to save accounts permanently in Supabase.
                </p>
              </div>
            </div>
          )}

          <Card className="p-6 shadow-sm sm:p-8">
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
              <h1 className="text-xl font-bold tracking-tight text-[#172B4D]">
                {mode === 'register'
                  ? 'Create your WorkForceHub account'
                  : 'Sign in to your workspace'}
              </h1>
              <p className="mt-1 text-xs text-[#64748B]">
                {mode === 'register'
                  ? 'Select any role to create your account, then sign in with your email, password, and role.'
                  : 'Enter your company email, password, and registered role to open your dashboard.'}
              </p>
            </div>

            {registerSuccessMessage && (
              <div
                role="status"
                className="mt-4 flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs text-emerald-900"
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
                      className="block text-xs font-semibold text-[#172B4D]"
                    >
                      Company / Organization Name
                    </label>
                    <input
                      id="reg-companyName"
                      type="text"
                      placeholder="e.g. Horizon Civil & Contractors"
                      {...registerForm.register('companyName')}
                      className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#172B4D] outline-none transition focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20"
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
                    className="block text-xs font-semibold text-[#172B4D]"
                  >
                    Password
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

                <div>
                  <label
                    htmlFor="login-role"
                    className="block text-xs font-semibold text-[#172B4D]"
                  >
                    Account Role
                  </label>
                  <select
                    id="login-role"
                    {...loginForm.register('role')}
                    className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#172B4D] outline-none transition focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20"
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
  );
}
