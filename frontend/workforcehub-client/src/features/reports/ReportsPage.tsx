import { BarChart3 } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Badge } from '../../components/ui/Badge';
import { Card, CardHeader } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { SAMPLE_PROJECTS } from '../../data/workforceSampleData';
import { useAuth } from '../auth/useAuth';

export function ReportsPage() {
  const { user } = useAuth();
  const isClient = user?.roles.includes('Client') ?? false;
  const scopedProjects = isClient ? SAMPLE_PROJECTS.slice(0, 2) : SAMPLE_PROJECTS;

  const progressChart = scopedProjects.map((p) => ({
    code: p.code.replace('PRJ-2026-', '#'),
    progress: p.progress,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports"
        description={
          isClient
            ? 'Progress summary scoped strictly to your explicitly linked client projects.'
            : 'Role-scoped delivery progress, utilization, and workforce summary reports.'
        }
        actions={
          <Badge variant="neutral">
            <BarChart3 className="h-3.5 w-3.5" />
            Authorized Scope
          </Badge>
        }
      />

      <Card>
        <CardHeader
          title="Project Completion Comparison"
          description="Percentage completion across authorized project packages"
        />
        <div className="h-64 p-4">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={progressChart} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="code" tick={{ fontSize: 11, fill: '#64748B' }} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748B' }} />
              <Tooltip />
              <Bar dataKey="progress" name="Completion %" fill="#0D9488" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </div>
  );
}
