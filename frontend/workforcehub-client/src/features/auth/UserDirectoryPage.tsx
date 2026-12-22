import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  FolderKanban,
  Plus,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
  UserX,
  Wrench,
  X,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link, useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { useLanguage } from '../../app/appPreferences';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateViews';
import { APP_ROLES, ROLE_META, type AppRole } from '../../types/auth';
import { parseApiError, type ParsedApiError } from '../../utils/errorParser';
import { workforceApi } from '../employees/workforceApi';
import { authApi } from './authApi';
import { useAuth } from './useAuth';

const createUserSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(150),
  email: z.email('Enter a valid email address.'),
  role: z.enum(['CompanyAdmin', 'ProjectManager', 'Supervisor', 'Worker', 'Client']),
  departmentId: z.string().optional().or(z.literal('')),
  password: z
    .string()
    .min(10, 'Password must be at least 10 characters.')
    .regex(/[A-Z]/, 'Include at least one uppercase letter.')
    .regex(/[a-z]/, 'Include at least one lowercase letter.')
    .regex(/[0-9]/, 'Include at least one number.')
    .regex(/[^A-Za-z0-9]/, 'Include at least one special character.'),
});

type CreateUserFormValues = z.infer<typeof createUserSchema>;

const QUICK_ROLES: { role: AppRole; label: string; icon: typeof Users }[] = [
  { role: 'ProjectManager', label: 'Project Manager', icon: FolderKanban },
  { role: 'Supervisor', label: 'Supervisor', icon: Users },
  { role: 'Worker', label: 'Employee / Worker', icon: Wrench },
  { role: 'Client', label: 'Client', icon: Building2 },
  { role: 'CompanyAdmin', label: 'Company Admin', icon: ShieldCheck },
];

export function UserDirectoryPage() {
  const { user: currentUser } = useAuth();
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialRoleParam = searchParams.get('role');
  const validInitialRole: AppRole =
    initialRoleParam && APP_ROLES.includes(initialRoleParam as AppRole)
      ? (initialRoleParam as AppRole)
      : 'ProjectManager';
  const shouldAutoOpen = searchParams.get('register') === '1' || Boolean(initialRoleParam);

  const [page, setPage] = useState(1);
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(shouldAutoOpen);
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<ParsedApiError | null>(null);
  const [actionError, setActionError] = useState<ParsedApiError | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const usersQuery = useQuery({
    queryKey: ['auth-users', page],
    queryFn: () => authApi.listUsers(page, 50),
  });

  const departmentsQuery = useQuery({
    queryKey: ['departments', 'active'],
    queryFn: () => workforceApi.listDepartments(false),
  });

  const form = useForm<CreateUserFormValues>({
    resolver: zodResolver(createUserSchema),
    defaultValues: {
      fullName: '',
      email: '',
      role: validInitialRole,
      departmentId: '',
      password: '',
    },
  });

  const selectedRole = form.watch('role');
  const departments = departmentsQuery.data ?? [];

  const createMutation = useMutation({
    mutationFn: (values: CreateUserFormValues) =>
      authApi.createUser({
        fullName: values.fullName,
        email: values.email,
        password: values.password,
        role: values.role,
        departmentId: values.role === 'Client' ? null : values.departmentId || null,
      }),
    onSuccess: async (created) => {
      await queryClient.invalidateQueries({ queryKey: ['auth-users'] });
      await queryClient.invalidateQueries({ queryKey: ['employees'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      await queryClient.invalidateQueries({ queryKey: ['subscription-usage'] });
      const createdRole = (created.roles[0] ?? 'Worker') as AppRole;
      setSuccessMsg(
        `Registered ${created.fullName} (${created.email}) as ${ROLE_META[createdRole].label}${created.departmentName ? ` in ${created.departmentName}` : ''}. They can now sign in with their email, password, and role.`,
      );
      form.reset({ fullName: '', email: '', role: 'ProjectManager', departmentId: '', password: '' });
      setFormError(null);
      setDrawerOpen(false);
      if (searchParams.has('register') || searchParams.has('role')) {
        setSearchParams({}, { replace: true });
      }
    },
    onError: (err) => {
      setFormError(parseApiError(err, 'Could not create user.'));
    },
  });

  const departmentMutation = useMutation({
    mutationFn: ({ id, departmentId }: { id: string; departmentId: string | null }) =>
      authApi.updateUserDepartment(id, departmentId),
    onSuccess: async (updated) => {
      setActionError(null);
      setSuccessMsg(
        `Updated department for ${updated.fullName}: ${updated.departmentName ?? 'Unassigned'}.`,
      );
      await queryClient.invalidateQueries({ queryKey: ['auth-users'] });
      await queryClient.invalidateQueries({ queryKey: ['employees'] });
      await queryClient.invalidateQueries({ queryKey: ['projects'] });
    },
    onError: (err) => {
      setActionError(parseApiError(err, 'Could not update user department.'));
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      authApi.updateUserStatus(id, isActive),
    onSuccess: async () => {
      setActionError(null);
      await queryClient.invalidateQueries({ queryKey: ['auth-users'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
    },
    onError: (err) => {
      setActionError(parseApiError(err, 'Could not update account status.'));
    },
  });

  function openRegisterForRole(role: AppRole) {
    setFormError(null);
    setSuccessMsg(null);
    form.setValue('role', role);
    setDrawerOpen(true);
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('users.title')}
        description={t('users.subtitle')}
        actions={
          <Button
            variant="primary"
            size="sm"
            onClick={() => openRegisterForRole('ProjectManager')}
          >
            <Plus className="h-3.5 w-3.5" />
            {t('users.registerButton')}
          </Button>
        }
      />

      <Card className="p-4">
        <div className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
          {t('users.quickRegister')}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {QUICK_ROLES.map(({ role, label, icon: Icon }) => (
            <button
              key={role}
              type="button"
              onClick={() => openRegisterForRole(role)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F6F8FB] px-3 py-2 text-xs font-semibold text-[#0F2540] transition-colors hover:border-[#0D9488] hover:bg-[#F0FDFA] hover:text-[#0F766E] dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100 dark:hover:border-[#14B8A6] dark:hover:bg-[#0D9488]/20 dark:hover:text-teal-200"
            >
              <Icon className="h-3.5 w-3.5 text-[#0D9488]" />
              + {label}
            </button>
          ))}
        </div>
      </Card>

      {successMsg && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200"
        >
          <span className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>{successMsg}</span>
          </span>
          <Link
            to="/workforce"
            className="inline-flex items-center gap-1 font-semibold text-emerald-800 underline hover:text-emerald-950 dark:text-emerald-300"
          >
            Sync in Workforce Hierarchy
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      )}

      {actionError && (
        <ErrorState title={actionError.title} message={actionError.detail} />
      )}

      {drawerOpen && (
        <Card className="border-[#0D9488]/40 p-5">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3.5 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-[#0D9488]" />
              <h3 className="text-sm font-semibold text-[#0F172A] dark:text-white">
                Register New Workforce Account
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="rounded-md p-1 text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#172B4D] dark:hover:bg-slate-800 dark:hover:text-white"
              aria-label="Close form"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {formError && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
            >
              <div className="font-semibold">{formError.title}</div>
              <div className="mt-0.5">{formError.detail}</div>
              {formError.fieldErrors.length > 0 && (
                <ul className="mt-1.5 list-disc pl-4">
                  {formError.fieldErrors.map((e) => (
                    <li key={e}>{e}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <form
            onSubmit={form.handleSubmit((values) => createMutation.mutate(values))}
            className="mt-4 grid gap-4 sm:grid-cols-2"
            noValidate
          >
            <div>
              <label
                htmlFor="user-fullName"
                className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200"
              >
                Full Name
              </label>
              <input
                id="user-fullName"
                type="text"
                placeholder="e.g. Priya Deshmukh"
                {...form.register('fullName')}
                className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20"
              />
              {form.formState.errors.fullName && (
                <p className="mt-1 text-xs text-rose-700">
                  {form.formState.errors.fullName.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="user-email"
                className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200"
              >
                Work Email
              </label>
              <input
                id="user-email"
                type="email"
                placeholder="priya@company.com"
                {...form.register('email')}
                className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20"
              />
              {form.formState.errors.email && (
                <p className="mt-1 text-xs text-rose-700">
                  {form.formState.errors.email.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="user-role"
                className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200"
              >
                Assigned Role
              </label>
              <select
                id="user-role"
                {...form.register('role')}
                className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20"
              >
                {APP_ROLES.map((role) => (
                  <option key={role} value={role}>
                    {ROLE_META[role].label}
                  </option>
                ))}
              </select>
            </div>

            {selectedRole !== 'Client' && (
              <div>
                <label
                  htmlFor="user-department"
                  className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200"
                >
                  Department {selectedRole === 'CompanyAdmin' ? '(Optional)' : ''}
                </label>
                <select
                  id="user-department"
                  {...form.register('departmentId')}
                  className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20"
                >
                  <option value="">Unassigned / Select department...</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.code})
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[11px] text-[#64748B] dark:text-slate-400">
                  Links this user automatically to their department workforce profile.
                </p>
              </div>
            )}

            <div>
              <label
                htmlFor="user-password"
                className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200"
              >
                Temporary Password
              </label>
              <div className="relative mt-1">
                <input
                  id="user-password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="10+ chars, upper, lower, digit, symbol"
                  {...form.register('password')}
                  className="w-full rounded-lg border border-[#E2E8F0] py-2 pr-10 pl-3 text-sm outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute inset-y-0 right-2.5 flex items-center text-[#64748B] hover:text-[#172B4D] dark:hover:text-white"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {form.formState.errors.password && (
                <p className="mt-1 text-xs text-rose-700">
                  {form.formState.errors.password.message}
                </p>
              )}
            </div>

            <div className="flex justify-end gap-2 sm:col-span-2">
              <Button variant="secondary" size="sm" onClick={() => setDrawerOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" disabled={createMutation.isPending}>
                {createMutation.isPending ? 'Creating...' : 'Create Account'}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {usersQuery.isLoading ? (
        <LoadingState message="Loading company user accounts..." />
      ) : usersQuery.isError ? (
        <ErrorState
          message={parseApiError(usersQuery.error, 'Could not load users.').detail}
          onRetry={() => void usersQuery.refetch()}
        />
      ) : !usersQuery.data?.items.length ? (
        <EmptyState
          title="No user accounts found"
          description="Register your first Project Manager, Supervisor, Employee, or Client above."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3 dark:border-slate-800 dark:bg-slate-900/50">
            <span className="text-xs font-semibold text-[#64748B] dark:text-slate-400">
              Filter by Department
            </span>
            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              aria-label="Filter users by department"
              className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs text-[#172B4D] outline-none focus:border-[#0D9488]"
            >
              <option value="">All Departments ({usersQuery.data.items.length})</option>
              <option value="__unassigned__">Unassigned Department</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.code})
                </option>
              ))}
            </select>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold text-[#64748B] dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3">Member</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Last Sign-In</th>
                  <th className="px-4 py-3 text-right">Access</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-slate-800">
                {usersQuery.data.items
                  .filter((account) => {
                    if (!departmentFilter) return true;
                    if (departmentFilter === '__unassigned__') return !account.departmentId;
                    return account.departmentId === departmentFilter;
                  })
                  .map((account) => {
                  const role = (account.roles[0] ?? 'Worker') as AppRole;
                  const meta = ROLE_META[role] ?? ROLE_META.Worker;
                  const isSelf = account.id === currentUser?.id;

                  return (
                    <tr key={account.id} className="hover:bg-[#F8FAFC] dark:hover:bg-slate-800/50">
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-[#0F172A] dark:text-white">
                          {account.fullName}
                        </div>
                        <div className="text-xs text-[#64748B] dark:text-slate-400">
                          {account.email}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-medium ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        {role === 'Client' ? (
                          <span className="text-xs text-[#64748B] dark:text-slate-400">
                            External Client
                          </span>
                        ) : (
                          <select
                            aria-label={`Department for ${account.fullName}`}
                            value={account.departmentId ?? ''}
                            disabled={departmentMutation.isPending}
                            onChange={(e) =>
                              departmentMutation.mutate({
                                id: account.id,
                                departmentId: e.target.value || null,
                              })
                            }
                            className="rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs text-[#172B4D] outline-none focus:border-[#0D9488]"
                          >
                            <option value="">Unassigned</option>
                            {departments.map((d) => (
                              <option key={d.id} value={d.id}>
                                {d.name}
                              </option>
                            ))}
                          </select>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        {account.isActive ? (
                          <Badge variant="success" dot>
                            Active
                          </Badge>
                        ) : (
                          <Badge variant="danger" dot>
                            Deactivated
                          </Badge>
                        )}
                      </td>
                      <td className="tabular-nums px-4 py-3.5 text-xs text-[#64748B] dark:text-slate-400">
                        {account.lastLoginAtUtc
                          ? new Date(account.lastLoginAtUtc).toLocaleString()
                          : 'Never'}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        {isSelf ? (
                          <span className="text-xs text-[#64748B] dark:text-slate-400">
                            Current Admin
                          </span>
                        ) : account.isActive ? (
                          <Button
                            variant="danger"
                            size="sm"
                            disabled={statusMutation.isPending}
                            onClick={() =>
                              statusMutation.mutate({ id: account.id, isActive: false })
                            }
                          >
                            <UserX className="h-3.5 w-3.5" />
                            Deactivate
                          </Button>
                        ) : (
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={statusMutation.isPending}
                            onClick={() =>
                              statusMutation.mutate({ id: account.id, isActive: true })
                            }
                          >
                            <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
                            Activate
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {usersQuery.data.totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-[#E2E8F0] px-5 py-3 text-xs text-[#64748B] dark:border-slate-800 dark:text-slate-400">
              <span>
                Page {usersQuery.data.page} of {usersQuery.data.totalPages} (
                {usersQuery.data.totalCount} total)
              </span>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page >= usersQuery.data.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
