import { Building2 } from 'lucide-react';
import { Card, CardHeader } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { SecuritySettingsPage } from '../auth/SecuritySettingsPage';

export function SettingsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Manage company locale defaults, account password, and active session security."
      />

      <Card>
        <CardHeader
          title="Company Locale & Governance Defaults"
          description="Standardized UTC API storage with company-local display formatting"
          action={<Building2 className="h-4 w-4 text-[#64748B]" />}
        />
        <dl className="grid gap-4 p-5 text-xs sm:grid-cols-3">
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
            <dt className="text-[#64748B]">Default Timezone</dt>
            <dd className="mt-1 font-semibold text-[#172B4D]">Asia/Kolkata (UTC+05:30)</dd>
          </div>
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
            <dt className="text-[#64748B]">Reporting Currency</dt>
            <dd className="mt-1 font-semibold text-[#172B4D]">USD / INR</dd>
          </div>
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
            <dt className="text-[#64748B]">Audit Retention Policy</dt>
            <dd className="mt-1 font-semibold text-[#172B4D]">Soft-delete &amp; restrictive FKs</dd>
          </div>
        </dl>
      </Card>

      <SecuritySettingsPage embedded />
    </div>
  );
}
