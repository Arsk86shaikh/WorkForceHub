import { CheckCircle2, Clock, Database, KeyRound, ShieldCheck, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { APP_ROLES, ROLE_META, type AppRole } from '../../types/auth';

export function OverviewPage() {
  const { user, health, accessTokenExpiresAtUtc } = useAuth();
  const primaryRole = (user?.roles[0] ?? 'Worker') as AppRole;
  const roleMeta = ROLE_META[primaryRole] ?? ROLE_META.Worker;
  const isAdmin = user?.roles.includes('CompanyAdmin') ?? false;

  return (
    <div className="space-y-6">
      <section className="bg-blueprint-grid rounded-2xl border border-slate-800 bg-slate-900 p-6 text-white shadow-sm sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/15 px-3 py-1 text-xs font-medium text-amber-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              Authenticated Session Active
            </div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Welcome back, {user?.fullName}
            </h1>
            <p className="max-w-2xl text-sm text-slate-300">
              Role scope: <span className="font-medium text-white">{roleMeta.scope}</span>
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {isAdmin && (
              <Link
                to="/users"
                className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-amber-400"
              >
                <Users className="h-4 w-4" />
                Manage Workforce Access
              </Link>
            )}
            <Link
              to="/security"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-100 transition hover:bg-slate-700"
            >
              <KeyRound className="h-4 w-4" />
              Password &amp; Sessions
            </Link>
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Supabase PostgreSQL</span>
            <Database className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 flex items-center gap-2 text-lg font-bold text-slate-900">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                health?.database === 'connected' ? 'bg-emerald-500' : 'bg-amber-500'
              }`}
            />
            {health?.database ?? 'checking'}
          </div>
          <p className="mt-1 text-xs text-slate-500">Schema: `workforce` (EF Core owned)</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Access Token Expiry</span>
            <Clock className="h-4 w-4 text-sky-600" />
          </div>
          <div className="tabular-nums mt-2 text-lg font-bold text-slate-900">
            {accessTokenExpiresAtUtc
              ? new Date(accessTokenExpiresAtUtc).toLocaleTimeString()
              : 'Active'}
          </div>
          <p className="mt-1 text-xs text-slate-500">15-min short-lived JWT in memory</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Refresh Protection</span>
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-lg font-bold text-slate-900">SHA-256 + Rotation</div>
          <p className="mt-1 text-xs text-slate-500">HttpOnly cookie &amp; reuse revocation</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Account Status</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-lg font-bold text-emerald-700">
            {user?.isActive ? 'Active' : 'Deactivated'}
          </div>
          <p className="tabular-nums mt-1 text-xs text-slate-500">
            Last sign-in:{' '}
            {user?.lastLoginAtUtc
              ? new Date(user.lastLoginAtUtc).toLocaleString()
              : 'Current session'}
          </p>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="text-base font-bold text-slate-900">
          WorkForceHub Role Access Matrix (Blueprint Baseline)
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Every endpoint validates both role membership and resource ownership on the .NET server.
        </p>

        <div className="mt-4 divide-y divide-slate-100">
          {APP_ROLES.map((role) => {
            const meta = ROLE_META[role];
            const isAssigned = user?.roles.includes(role) ?? false;
            return (
              <div
                key={role}
                className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center"
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.badgeClass}`}
                  >
                    {meta.label}
                  </span>
                  {isAssigned && (
                    <span className="rounded bg-slate-900 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-300">
                      Your Role
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-600 sm:max-w-xl sm:text-right">{meta.scope}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
