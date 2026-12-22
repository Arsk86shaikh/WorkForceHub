import { useQuery } from '@tanstack/react-query';
import { Receipt } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Card, CardHeader } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { EmptyState, LoadingState } from '../../components/ui/StateViews';
import { workforceApi } from '../employees/workforceApi';
import { projectsApi } from '../projects/projectsApi';
import { useAuth } from '../auth/useAuth';

export function ExpensesPage() {
  const { user } = useAuth();
  const isClient = user?.roles.includes('Client') ?? false;

  const companyQuery = useQuery({
    queryKey: ['workforce', 'company'],
    queryFn: workforceApi.getCompany,
    enabled: !isClient,
    retry: false,
  });

  const projectsQuery = useQuery({
    queryKey: ['expenses', 'projects-budget'],
    queryFn: () => projectsApi.listProjects({ page: 1, pageSize: 50 }),
    retry: false,
  });

  const projects = projectsQuery.data?.items ?? [];
  const totalBudget = projects.reduce((sum, p) => sum + (p.budget ?? 0), 0);
  const rawCurrency = (companyQuery.data?.currency || 'INR').trim().toUpperCase();
  const currency = rawCurrency === 'IND' ? 'INR' : rawCurrency;
  const locale = currency === 'INR' ? 'en-IN' : undefined;

  const formatMoney = (value: number | null) => {
    if (value == null) return '—';
    try {
      return new Intl.NumberFormat(locale, {
        style: 'currency',
        currency,
        maximumFractionDigits: 0,
      }).format(value);
    } catch {
      return `${currency} ${value.toLocaleString(locale)}`;
    }
  };

  if (projectsQuery.isLoading) {
    return <LoadingState message="Loading project budgets..." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Expenses & Budgets"
        description="Approved budgets across your live company projects; line-item expense ledger connects when FR-11 launches."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Approved Portfolio Budget"
          value={formatMoney(totalBudget)}
          helper={`Across ${projects.length} live ${projects.length === 1 ? 'project' : 'projects'}`}
          icon={<Receipt className="h-4 w-4" />}
        />
        <StatCard
          label="Recorded Expenses"
          value={formatMoney(0)}
          helper="No vendor invoices recorded yet"
          icon={<Receipt className="h-4 w-4" />}
          trend="0 entries"
          trendTone="neutral"
        />
        <StatCard
          label="Pending Approval"
          value={formatMoney(0)}
          helper="No expense claims awaiting sign-off"
          icon={<Receipt className="h-4 w-4" />}
          trend="Clear"
          trendTone="positive"
        />
      </div>

      {projects.length === 0 ? (
        <EmptyState
          title="No project budgets configured yet"
          description="Create a project with an approved budget to track project expenditure here."
        />
      ) : (
        <Card className="overflow-hidden">
          <CardHeader
            title="Live Project Budget Allocations"
            description="Actual project budgets stored in your organization database"
          />
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold text-[#64748B]">
                <tr>
                  <th className="px-5 py-3">Project Code</th>
                  <th className="px-4 py-3">Project Name</th>
                  <th className="px-4 py-3">Manager</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Approved Budget</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {projects.map((project) => (
                  <tr key={project.id} className="hover:bg-[#F8FAFC]">
                    <td className="tabular-nums px-5 py-3.5 text-xs font-semibold text-[#0D9488]">
                      {project.projectCode}
                    </td>
                    <td className="px-4 py-3.5 text-xs font-medium text-[#172B4D]">
                      {project.name}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#64748B]">
                      {project.managerName || 'Unassigned'}
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge variant="neutral">{project.status}</Badge>
                    </td>
                    <td className="tabular-nums px-4 py-3.5 text-right text-xs font-semibold text-[#172B4D]">
                      {formatMoney(project.budget)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
