import { Receipt } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Card, CardHeader } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { SAMPLE_EXPENSES } from '../../data/workforceSampleData';

export function ExpensesPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Expenses"
        description="Reconcile project expenses, vendor invoices, and approved budget thresholds."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Approved Portfolio Budget"
          value="$18.80M"
          helper="Across 6 active & planned contracts"
          icon={<Receipt className="h-4 w-4" />}
        />
        <StatCard
          label="Recorded Month-to-Date"
          value="$26,830"
          helper="Equipment, copper & PPE categories"
          icon={<Receipt className="h-4 w-4" />}
          trend="Within Cap"
          trendTone="positive"
        />
        <StatCard
          label="Pending Approval"
          value="$6,250"
          helper="1 vendor invoice awaiting PM sign-off"
          icon={<Receipt className="h-4 w-4" />}
          trend="Review Needed"
          trendTone="warning"
        />
      </div>

      <Card className="overflow-hidden">
        <CardHeader title="Recent Project Expenses" description="Categorized site expenditure" />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold text-[#64748B]">
              <tr>
                <th className="px-5 py-3">Project</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Vendor</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {SAMPLE_EXPENSES.map((exp) => (
                <tr key={exp.id} className="hover:bg-[#F8FAFC]">
                  <td className="tabular-nums px-5 py-3.5 text-xs font-semibold text-[#0D9488]">
                    {exp.projectCode}
                  </td>
                  <td className="px-4 py-3.5 text-xs font-medium text-[#172B4D]">
                    {exp.category}
                  </td>
                  <td className="px-4 py-3.5 text-xs text-[#64748B]">{exp.vendor}</td>
                  <td className="tabular-nums px-4 py-3.5 text-xs text-[#64748B]">{exp.date}</td>
                  <td className="px-4 py-3.5">
                    <Badge
                      variant={
                        exp.status === 'Approved' || exp.status === 'Reimbursed'
                          ? 'success'
                          : 'warning'
                      }
                      dot
                    >
                      {exp.status}
                    </Badge>
                  </td>
                  <td className="tabular-nums px-4 py-3.5 text-right text-xs font-semibold text-[#172B4D]">
                    {exp.amount}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
