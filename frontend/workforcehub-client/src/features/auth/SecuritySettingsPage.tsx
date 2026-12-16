import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, KeyRound, LogOut, ShieldCheck } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { parseApiError, type ParsedApiError } from '../../utils/errorParser';
import { authApi } from './authApi';
import { useAuth } from './useAuth';

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required.'),
    newPassword: z
      .string()
      .min(10, 'New password must be at least 10 characters.')
      .regex(/[A-Z]/, 'Include at least one uppercase letter.')
      .regex(/[a-z]/, 'Include at least one lowercase letter.')
      .regex(/[0-9]/, 'Include at least one number.')
      .regex(/[^A-Za-z0-9]/, 'Include at least one special character.'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'New password and confirmation do not match.',
    path: ['confirmPassword'],
  });

type ChangePasswordValues = z.infer<typeof changePasswordSchema>;

export function SecuritySettingsPage() {
  const { user, logout } = useAuth();
  const [error, setError] = useState<ParsedApiError | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const form = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  });

  async function onSubmit(values: ChangePasswordValues) {
    setError(null);
    setSuccessMessage(null);

    try {
      await authApi.changePassword({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      form.reset();
      setSuccessMessage(
        'Password updated and all active refresh sessions revoked. Sign in again when prompted.',
      );
    } catch (err) {
      setError(parseApiError(err, 'Could not change password.'));
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
          <KeyRound className="h-6 w-6 text-amber-600" />
          Account Security
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Manage your password and revoke active refresh tokens across all devices.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-7">
          <h2 className="text-base font-bold text-slate-900">Change Password</h2>
          <p className="mt-1 text-xs text-slate-500">
            Updating your password immediately revokes all stored refresh tokens.
          </p>

          {successMessage && (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>{successMessage}</span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
            >
              <div className="font-semibold">{error.title}</div>
              <div className="mt-0.5 text-xs">{error.detail}</div>
              {error.fieldErrors.length > 0 && (
                <ul className="mt-2 list-disc pl-4 text-xs">
                  {error.fieldErrors.map((e) => (
                    <li key={e}>{e}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="mt-5 space-y-4"
            noValidate
          >
            <div>
              <label
                htmlFor="sec-current"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-700"
              >
                Current Password
              </label>
              <input
                id="sec-current"
                type="password"
                autoComplete="current-password"
                {...form.register('currentPassword')}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
              />
              {form.formState.errors.currentPassword && (
                <p className="mt-1 text-xs text-rose-600">
                  {form.formState.errors.currentPassword.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="sec-new"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-700"
              >
                New Strong Password
              </label>
              <input
                id="sec-new"
                type="password"
                autoComplete="new-password"
                {...form.register('newPassword')}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
              />
              {form.formState.errors.newPassword && (
                <p className="mt-1 text-xs text-rose-600">
                  {form.formState.errors.newPassword.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="sec-confirm"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-700"
              >
                Confirm New Password
              </label>
              <input
                id="sec-confirm"
                type="password"
                autoComplete="new-password"
                {...form.register('confirmPassword')}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
              />
              {form.formState.errors.confirmPassword && (
                <p className="mt-1 text-xs text-rose-600">
                  {form.formState.errors.confirmPassword.message}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={form.formState.isSubmitting}
              className="rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {form.formState.isSubmitting ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        </section>

        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-5">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-amber-600" />
            <h2 className="text-base font-bold text-slate-900">Session Controls</h2>
          </div>

          <dl className="space-y-2.5 text-xs">
            <div className="flex justify-between gap-2 border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Account ID</dt>
              <dd className="tabular-nums font-mono text-slate-800">{user?.id}</dd>
            </div>
            <div className="flex justify-between gap-2 border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Email</dt>
              <dd className="font-medium text-slate-900">{user?.email}</dd>
            </div>
            <div className="flex justify-between gap-2 border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Created (UTC)</dt>
              <dd className="tabular-nums text-slate-700">
                {user?.createdAtUtc ? new Date(user.createdAtUtc).toLocaleDateString() : '-'}
              </dd>
            </div>
          </dl>

          <button
            type="button"
            onClick={() => void logout()}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
          >
            <LogOut className="h-4 w-4" />
            Revoke Sessions &amp; Sign Out
          </button>
        </section>
      </div>
    </div>
  );
}
