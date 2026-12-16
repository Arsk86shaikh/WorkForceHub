import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, EyeOff, Plus, UserCheck, UserPlus, UserX, X } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateViews';
import { APP_ROLES, ROLE_META, type AppRole } from '../../types/auth';
import { parseApiError, type ParsedApiError } from '../../utils/errorParser';
import { authApi } from './authApi';
import { useAuth } from './useAuth';

const createUserSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(150),
  email: z.email('Enter a valid email address.'),
  role: z.enum(['CompanyAdmin', 'ProjectManager', 'Supervisor', 'Worker', 'Client']),
  password: z
    .string()
    .min(10, 'Password must be at least 10 characters.')
    .regex(/[A-Z]/, 'Include at least one uppercase letter.')
    .regex(/[a-z]/, 'Include at least one lowercase letter.')
    .regex(/[0-9]/, 'Include at least one number.')
    .regex(/[^A-Za-z0-9]/, 'Include at least one special character.'),
});

type CreateUserFormValues = z.infer<typeof createUserSchema>;

export function UserDirectoryPage() {
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<ParsedApiError | null>(null);
  const [actionError, setActionError] = useState<ParsedApiError | null>(null);

  const usersQuery = useQuery({
    queryKey: ['auth-users', page],
    queryFn: () => authApi.listUsers(page, 15),
  });

  const form = useForm<CreateUserFormValues>({
    resolver: zodResolver(createUserSchema),
    defaultValues: {
      fullName: '',
      email: '',
      role: 'Worker',
      password: '',
    },
  });

  const createMutation = useMutation({
    mutationFn: authApi.createUser,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['auth-users'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      form.reset({ fullName: '', email: '', role: 'Worker', password: '' });
      setFormError(null);
      setDrawerOpen(false);
    },
    onError: (err) => {
      setFormError(parseApiError(err, 'Could not create user.'));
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

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-[#172B4D]">
            System User Accounts (Supabase Identity)
          </h2>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Provision accounts across all 5 roles and enforce immediate activation/deactivation.
          </p>
        </div>

        <Button
          variant="primary"
          size="sm"
          onClick={() => {
            setFormError(null);
            setDrawerOpen(true);
          }}
        >
          <Plus className="h-3.5 w-3.5" />
          Provision Account
        </Button>
      </div>

      {actionError && (
        <ErrorState title={actionError.title} message={actionError.detail} />
      )}

      {drawerOpen && (
        <Card className="border-[#0D9488]/40 p-5">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3.5">
            <div className="flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-[#0D9488]" />
              <h3 className="text-sm font-semibold text-[#172B4D]">
                Provision New Workforce Account
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="rounded-md p-1 text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#172B4D]"
              aria-label="Close form"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {formError && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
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
              <label htmlFor="user-fullName" className="block text-xs font-semibold text-[#172B4D]">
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
              <label htmlFor="user-email" className="block text-xs font-semibold text-[#172B4D]">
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
              <label htmlFor="user-role" className="block text-xs font-semibold text-[#172B4D]">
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

            <div>
              <label htmlFor="user-password" className="block text-xs font-semibold text-[#172B4D]">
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
                  className="absolute inset-y-0 right-2.5 flex items-center text-[#64748B] hover:text-[#172B4D]"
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
                {createMutation.isPending ? 'Creating...' : 'Create User'}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {usersQuery.isLoading ? (
        <LoadingState message="Loading Supabase workforce accounts..." />
      ) : usersQuery.isError ? (
        <ErrorState
          message={parseApiError(usersQuery.error, 'Could not load users.').detail}
          onRetry={() => void usersQuery.refetch()}
        />
      ) : !usersQuery.data?.items.length ? (
        <EmptyState
          title="No user accounts found"
          description="Provision your first employee, manager, supervisor, or client account above."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold text-[#64748B]">
                <tr>
                  <th className="px-5 py-3">Member</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Last Sign-In</th>
                  <th className="px-4 py-3 text-right">Access</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {usersQuery.data.items.map((account) => {
                  const role = (account.roles[0] ?? 'Worker') as AppRole;
                  const meta = ROLE_META[role] ?? ROLE_META.Worker;
                  const isSelf = account.id === currentUser?.id;

                  return (
                    <tr key={account.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-[#172B4D]">{account.fullName}</div>
                        <div className="text-xs text-[#64748B]">{account.email}</div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-medium ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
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
                      <td className="tabular-nums px-4 py-3.5 text-xs text-[#64748B]">
                        {account.lastLoginAtUtc
                          ? new Date(account.lastLoginAtUtc).toLocaleString()
                          : 'Never'}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        {isSelf ? (
                          <span className="text-xs text-[#64748B]">Current Admin</span>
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
            <div className="flex items-center justify-between border-t border-[#E2E8F0] px-5 py-3 text-xs text-[#64748B]">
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
