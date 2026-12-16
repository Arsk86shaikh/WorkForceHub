import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, KeyRound, LogOut, ShieldCheck } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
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

interface SecuritySettingsPageProps {
  embedded?: boolean;
}

export function SecuritySettingsPage({ embedded = false }: SecuritySettingsPageProps) {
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
      {!embedded && (
        <PageHeader
          title="Account Security"
          description="Manage your password and revoke active refresh tokens across all devices."
        />
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="p-6 lg:col-span-7">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-[#0D9488]" />
            <h2 className="text-base font-semibold text-[#172B4D]">Change Password</h2>
          </div>
          <p className="mt-1 text-xs text-[#64748B]">
            Updating your password immediately revokes all stored refresh tokens.
          </p>

          {successMessage && (
            <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>{successMessage}</span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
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

          <form onSubmit={form.handleSubmit(onSubmit)} className="mt-5 space-y-4" noValidate>
            <div>
              <label htmlFor="sec-current" className="block text-xs font-semibold text-[#172B4D]">
                Current Password
              </label>
              <input
                id="sec-current"
                type="password"
                autoComplete="current-password"
                {...form.register('currentPassword')}
                className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20"
              />
              {form.formState.errors.currentPassword && (
                <p className="mt-1 text-xs text-rose-700">
                  {form.formState.errors.currentPassword.message}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="sec-new" className="block text-xs font-semibold text-[#172B4D]">
                New Strong Password
              </label>
              <input
                id="sec-new"
                type="password"
                autoComplete="new-password"
                {...form.register('newPassword')}
                className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20"
              />
              {form.formState.errors.newPassword && (
                <p className="mt-1 text-xs text-rose-700">
                  {form.formState.errors.newPassword.message}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="sec-confirm" className="block text-xs font-semibold text-[#172B4D]">
                Confirm New Password
              </label>
              <input
                id="sec-confirm"
                type="password"
                autoComplete="new-password"
                {...form.register('confirmPassword')}
                className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-[#172B4D] outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20"
              />
              {form.formState.errors.confirmPassword && (
                <p className="mt-1 text-xs text-rose-700">
                  {form.formState.errors.confirmPassword.message}
                </p>
              )}
            </div>

            <Button type="submit" variant="primary" size="sm" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting ? 'Updating...' : 'Update Password'}
            </Button>
          </form>
        </Card>

        <Card className="space-y-4 p-6 lg:col-span-5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#142D4E]" />
            <h2 className="text-base font-semibold text-[#172B4D]">Session Controls</h2>
          </div>

          <dl className="space-y-2.5 text-xs">
            <div className="flex justify-between gap-2 border-b border-[#E2E8F0] pb-2">
              <dt className="text-[#64748B]">Account ID</dt>
              <dd className="tabular-nums font-mono text-[#172B4D]">{user?.id}</dd>
            </div>
            <div className="flex justify-between gap-2 border-b border-[#E2E8F0] pb-2">
              <dt className="text-[#64748B]">Email</dt>
              <dd className="font-medium text-[#172B4D]">{user?.email}</dd>
            </div>
            <div className="flex justify-between gap-2 border-b border-[#E2E8F0] pb-2">
              <dt className="text-[#64748B]">Created (UTC)</dt>
              <dd className="tabular-nums text-[#64748B]">
                {user?.createdAtUtc ? new Date(user.createdAtUtc).toLocaleDateString() : '-'}
              </dd>
            </div>
          </dl>

          <Button
            variant="danger"
            size="sm"
            className="w-full"
            onClick={() => void logout()}
          >
            <LogOut className="h-3.5 w-3.5" />
            Revoke Sessions &amp; Sign Out
          </Button>
        </Card>
      </div>
    </div>
  );
}
