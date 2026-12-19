import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Check,
  CheckCircle2,
  CreditCard,
  FolderKanban,
  ShieldCheck,
  Sparkles,
  Users,
  UsersRound,
} from 'lucide-react';
import {
  SUBSCRIPTION_PLANS,
  useLanguage,
  useSubscription,
  type PlanId,
} from '../../app/appPreferences';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { authApi } from '../auth/authApi';
import { useAuth } from '../auth/useAuth';
import { workforceApi } from '../employees/workforceApi';
import { projectsApi } from '../projects/projectsApi';

interface UsageMeterProps {
  label: string;
  used: number;
  limit: number | null;
  icon: typeof Users;
}

function UsageMeter({ label, used, limit, icon: Icon }: UsageMeterProps) {
  const pct = limit ? Math.min(100, Math.round((used / limit) * 100)) : 28;
  const nearLimit = limit !== null && pct >= 85;

  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-[#F6F8FB] p-4 dark:border-slate-800 dark:bg-slate-900/60">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[#64748B] dark:text-slate-400">{label}</span>
        <Icon className="h-4 w-4 text-[#0D9488]" />
      </div>
      <div className="tabular-nums mt-2 font-[var(--font-display)] text-2xl font-bold text-[#0F172A] dark:text-white">
        {used}
        <span className="ml-1 text-xs font-medium text-[#64748B] dark:text-slate-400">
          / {limit === null ? 'Unlimited' : limit}
        </span>
      </div>
      <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-[#E2E8F0] dark:bg-slate-800">
        <div
          className={`h-full rounded-full transition-all ${
            nearLimit ? 'bg-amber-500' : 'bg-[#0D9488]'
          }`}
          style={{ width: `${Math.max(used > 0 ? 6 : 0, pct)}%` }}
        />
      </div>
    </div>
  );
}

export function SubscriptionPage() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const { planId, plan, billingCycle, updatedAtIso, setPlan, setBillingCycle } = useSubscription();
  const isAdmin = user?.roles.includes('CompanyAdmin') ?? false;
  const [confirmationMsg, setConfirmationMsg] = useState<string | null>(null);

  const usersQuery = useQuery({
    queryKey: ['subscription-usage', 'users'],
    queryFn: () => authApi.listUsers(1, 1),
    enabled: isAdmin,
    retry: false,
  });

  const employeesQuery = useQuery({
    queryKey: ['subscription-usage', 'employees'],
    queryFn: () => workforceApi.listEmployees({ page: 1, pageSize: 1 }),
    retry: false,
  });

  const teamsQuery = useQuery({
    queryKey: ['subscription-usage', 'teams'],
    queryFn: () => workforceApi.listTeams(false),
    retry: false,
  });

  const projectsQuery = useQuery({
    queryKey: ['subscription-usage', 'projects'],
    queryFn: () => projectsApi.listProjects({ page: 1, pageSize: 1 }),
    retry: false,
  });

  const activeUsers = isAdmin
    ? (usersQuery.data?.totalCount ?? 0)
    : (employeesQuery.data?.totalCount ?? 0);
  const activeTeams = teamsQuery.data?.length ?? 0;
  const activeProjects = projectsQuery.data?.totalCount ?? 0;

  const currentPrice =
    billingCycle === 'annual' ? plan.annualPricePerMonth : plan.monthlyPrice;

  function handleSelectPlan(nextId: PlanId, name: string) {
    if (!isAdmin || nextId === planId) return;
    setPlan(nextId);
    setConfirmationMsg(
      `Your workspace plan preference has been updated to ${name} (${billingCycle}).`,
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('subscription.title')}
        description={t('subscription.subtitle')}
        actions={
          <div className="inline-flex rounded-xl border border-[#E2E8F0] bg-white p-1 dark:border-slate-700 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setBillingCycle('monthly')}
              className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                billingCycle === 'monthly'
                  ? 'bg-[#0F2540] text-white dark:bg-[#0D9488]'
                  : 'text-[#64748B] hover:text-[#0F172A] dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              {t('subscription.monthly')}
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle('annual')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                billingCycle === 'annual'
                  ? 'bg-[#0F2540] text-white dark:bg-[#0D9488]'
                  : 'text-[#64748B] hover:text-[#0F172A] dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              {t('subscription.annual')}
              <span className="rounded-full bg-[#0D9488]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#0D9488] dark:bg-white/15 dark:text-teal-200">
                {t('subscription.saveBadge')}
              </span>
            </button>
          </div>
        }
      />

      {confirmationMsg && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            {confirmationMsg}
          </span>
          <button
            type="button"
            onClick={() => setConfirmationMsg(null)}
            className="text-xs font-semibold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      <Card className="overflow-hidden border-[#0F2540]/15 dark:border-slate-800">
        <div className="bg-[#0F2540] px-6 py-5 text-white">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0D9488]/25 px-2.5 py-0.5 text-[11px] font-semibold text-[#5EEAD4]">
                  <Sparkles className="h-3 w-3" />
                  {t('subscription.currentPlan')}
                </span>
                <Badge variant="success" dot className="border-emerald-400/40 bg-emerald-500/15 text-emerald-200">
                  Active
                </Badge>
              </div>
              <h2 className="mt-2 font-[var(--font-display)] text-2xl font-bold tracking-[-0.02em] text-white">
                WorkAxis {plan.name}
              </h2>
              <p className="mt-1 text-xs text-slate-300">{plan.tagline}</p>
            </div>

            <div className="text-left sm:text-right">
              <div className="tabular-nums font-[var(--font-display)] text-3xl font-extrabold text-white">
                {currentPrice === null ? 'Custom' : `$${currentPrice}`}
                {currentPrice !== null && (
                  <span className="ml-1 text-xs font-medium text-slate-300">/month</span>
                )}
              </div>
              <div className="mt-1 text-[11px] text-slate-300">
                Billed {billingCycle} &middot; Updated {new Date(updatedAtIso).toLocaleDateString()}
              </div>
            </div>
          </div>
        </div>

        <div className="grid gap-4 p-6 sm:grid-cols-3">
          <UsageMeter
            label={isAdmin ? 'Registered Accounts' : 'Workforce Members'}
            used={activeUsers}
            limit={plan.maxMembers}
            icon={Users}
          />
          <UsageMeter
            label="Active Projects"
            used={activeProjects}
            limit={plan.maxProjects}
            icon={FolderKanban}
          />
          <UsageMeter
            label="Active Teams"
            used={activeTeams}
            limit={plan.maxTeams}
            icon={UsersRound}
          />
        </div>
      </Card>

      <div className="grid gap-5 lg:grid-cols-3">
        {SUBSCRIPTION_PLANS.map((item) => {
          const isCurrent = item.id === planId;
          const displayPrice =
            billingCycle === 'annual' ? item.annualPricePerMonth : item.monthlyPrice;

          return (
            <Card
              key={item.id}
              className={`flex flex-col justify-between p-6 transition-all ${
                isCurrent
                  ? 'border-[#0D9488] ring-2 ring-[#0D9488]/20'
                  : 'hover:border-[#CBD5E1] dark:hover:border-slate-700'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-[var(--font-display)] text-lg font-bold text-[#0F2540] dark:text-white">
                    {item.name}
                  </h3>
                  {isCurrent ? (
                    <Badge variant="teal" dot>
                      Current
                    </Badge>
                  ) : item.id === 'professional' ? (
                    <Badge variant="navy">Popular</Badge>
                  ) : null}
                </div>
                <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">{item.tagline}</p>

                <div className="mt-5 flex items-baseline gap-1">
                  <span className="tabular-nums font-[var(--font-display)] text-3xl font-extrabold text-[#0F2540] dark:text-white">
                    {displayPrice === null ? 'Custom' : `$${displayPrice}`}
                  </span>
                  {displayPrice !== null && (
                    <span className="text-xs font-medium text-[#64748B] dark:text-slate-400">
                      /month
                    </span>
                  )}
                </div>

                <ul className="mt-5 space-y-2.5 border-t border-[#EEF2F6] pt-5 text-xs text-[#475569] dark:border-slate-800 dark:text-slate-300">
                  {item.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0D9488]" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-6">
                {isCurrent ? (
                  <Button variant="secondary" className="w-full" disabled>
                    <CheckCircle2 className="h-4 w-4 text-[#0D9488]" />
                    Active Plan
                  </Button>
                ) : isAdmin ? (
                  <Button
                    variant={item.id === 'professional' ? 'primary' : 'secondary'}
                    className="w-full"
                    onClick={() => handleSelectPlan(item.id, item.name)}
                  >
                    Switch to {item.name}
                  </Button>
                ) : (
                  <Button variant="secondary" className="w-full" disabled>
                    <ShieldCheck className="h-4 w-4" />
                    Admin Managed
                  </Button>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      <Card className="overflow-hidden">
        <CardHeader
          title="Subscription Summary"
          description="Plan entitlements and administrative billing notes."
          action={
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B] dark:text-slate-400">
              <CreditCard className="h-3.5 w-3.5 text-[#0D9488]" />
              Self-service workspace tier
            </span>
          }
        />
        <div className="grid gap-4 p-5 text-xs sm:grid-cols-3">
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F6F8FB] p-3.5 dark:border-slate-800 dark:bg-slate-900/50">
            <div className="font-semibold text-[#0F172A] dark:text-white">Role Access</div>
            <p className="mt-1 text-[#64748B] dark:text-slate-400">
              Company Admins can register Project Managers, Supervisors, Employees, and Clients
              directly from Register &amp; Users.
            </p>
          </div>
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F6F8FB] p-3.5 dark:border-slate-800 dark:bg-slate-900/50">
            <div className="font-semibold text-[#0F172A] dark:text-white">Billing Cadence</div>
            <p className="mt-1 text-[#64748B] dark:text-slate-400">
              Currently set to <span className="font-semibold capitalize">{billingCycle}</span>{' '}
              billing on WorkAxis {plan.name}.
            </p>
          </div>
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F6F8FB] p-3.5 dark:border-slate-800 dark:bg-slate-900/50">
            <div className="font-semibold text-[#0F172A] dark:text-white">Payment Integration</div>
            <p className="mt-1 text-[#64748B] dark:text-slate-400">
              Plan preferences apply immediately to workspace UI badges and usage meters.
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}
