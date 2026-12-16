import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, EyeOff, Plus, UserCheck, UserPlus, Users, UserX, X } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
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
    },
    onError: (err) => {
      setActionError(parseApiError(err, 'Could not update account status.'));
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
            <Users className="h-6 w-6 text-amber-600" />
            Workforce Access Directory
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Provision Company Admin, Project Manager, Supervisor, Worker, and Client accounts
            persisted in Supabase PostgreSQL.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setFormError(null);
            setDrawerOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-amber-700"
        >
          <Plus className="h-4 w-4" />
          Provision Account
        </button>
      </div>

      {actionError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <span className="font-semibold">{actionError.title}:</span> {actionError.detail}
        </div>
      )}

      {drawerOpen && (
        <section className="rounded-2xl border border-amber-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <UserPlus className="h-5 w-5 text-amber-600" />
              <h2 className="text-base font-bold text-slate-900">Provision New Workforce User</h2>
            </div>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close form"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {formError && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
            >
              <div className="font-semibold">{formError.title}</div>
              <div className="mt-0.5 text-xs">{formError.detail}</div>
              {formError.fieldErrors.length > 0 && (
                <ul className="mt-2 list-disc pl-4 text-xs">
                  {formError.fieldErrors.map((e) => (
                    <li key={e}>{e}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <form
            onSubmit={form.handleSubmit((values) => createMutation.mutate(values))}
            className="mt-5 grid gap-4 sm:grid-cols-2"
            noValidate
          >
            <div>
              <label
                htmlFor="user-fullName"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-700"
              >
                Full Name
              </label>
              <input
                id="user-fullName"
                type="text"
                placeholder="e.g. Priya Deshmukh"
                {...form.register('fullName')}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
              />
              {form.formState.errors.fullName && (
                <p className="mt-1 text-xs text-rose-600">
                  {form.formState.errors.fullName.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="user-email"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-700"
              >
                Work Email
              </label>
              <input
                id="user-email"
                type="email"
                placeholder="priya@company.com"
                {...form.register('email')}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
              />
              {form.formState.errors.email && (
                <p className="mt-1 text-xs text-rose-600">
                  {form.formState.errors.email.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="user-role"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-700"
              >
                Assigned Role
              </label>
              <select
                id="user-role"
                {...form.register('role')}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
              >
                {APP_ROLES.map((role) => (
                  <option key={role} value={role}>
                    {ROLE_META[role].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="user-password"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-700"
              >
                Temporary Password
              </label>
              <div className="relative mt-1.5">
                <input
                  id="user-password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="10+ chars, upper, lower, digit, symbol"
                  {...form.register('password')}
                  className="w-full rounded-lg border border-slate-300 py-2 pr-10 pl-3.5 text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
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
              {form.formState.errors.password && (
                <p className="mt-1 text-xs text-rose-600">
                  {form.formState.errors.password.message}
                </p>
              )}
            </div>

            <div className="flex justify-end gap-2 sm:col-span-2">
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={createMutation.isPending}
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
              >
                {createMutation.isPending ? 'Creating...' : 'Create User'}
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        {usersQuery.isLoading ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Loading workforce accounts...
          </div>
        ) : usersQuery.isError ? (
          <div className="p-8 text-center text-sm text-rose-600">
            {parseApiError(usersQuery.error, 'Could not load users.').detail}
          </div>
        ) : !usersQuery.data?.items.length ? (
          <div className="p-8 text-center text-sm text-slate-500">No users found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Member</th>
                  <th className="px-5 py-3.5">Role</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Last Sign-In</th>
                  <th className="px-5 py-3.5 text-right">Access</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {usersQuery.data.items.map((account) => {
                  const role = (account.roles[0] ?? 'Worker') as AppRole;
                  const meta = ROLE_META[role] ?? ROLE_META.Worker;
                  const isSelf = account.id === currentUser?.id;

                  return (
                    <tr key={account.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-slate-900">{account.fullName}</div>
                        <div className="text-xs text-slate-500">{account.email}</div>
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        {account.isActive ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                            Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                            <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                            Deactivated
                          </span>
                        )}
                      </td>
                      <td className="tabular-nums px-5 py-3.5 text-xs text-slate-600">
                        {account.lastLoginAtUtc
                          ? new Date(account.lastLoginAtUtc).toLocaleString()
                          : 'Never'}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        {isSelf ? (
                          <span className="text-xs text-slate-400">Current Admin</span>
                        ) : account.isActive ? (
                          <button
                            type="button"
                            disabled={statusMutation.isPending}
                            onClick={() =>
                              statusMutation.mutate({ id: account.id, isActive: false })
                            }
                            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                          >
                            <UserX className="h-3.5 w-3.5" />
                            Deactivate
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={statusMutation.isPending}
                            onClick={() =>
                              statusMutation.mutate({ id: account.id, isActive: true })
                            }
                            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                          >
                            <UserCheck className="h-3.5 w-3.5" />
                            Activate
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {usersQuery.data && usersQuery.data.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-200 px-5 py-3 text-xs text-slate-600">
            <span>
              Page {usersQuery.data.page} of {usersQuery.data.totalPages} (
              {usersQuery.data.totalCount} total)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded border border-slate-300 px-2.5 py-1 font-medium hover:bg-slate-50 disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= usersQuery.data.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded border border-slate-300 px-2.5 py-1 font-medium hover:bg-slate-50 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
