import { useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { EmptyState } from '../../components/ui/StateViews';
import { useAuth } from '../auth/useAuth';

interface LeaveRequestItem {
  id: string;
  employeeName: string;
  role: string;
  leaveType: 'Annual' | 'Sick' | 'Safety Off' | 'Emergency';
  dateRange: string;
  days: number;
  reason: string;
  status: 'Pending' | 'Approved' | 'Rejected';
}

export function LeavesPage() {
  const { user } = useAuth();
  const canReview =
    user?.roles.some((r) =>
      ['CompanyAdmin', 'ProjectManager', 'Supervisor'].includes(r),
    ) ?? false;

  const [requests, setRequests] = useState<LeaveRequestItem[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [leaveType, setLeaveType] = useState<LeaveRequestItem['leaveType']>('Annual');
  const [dateRange, setDateRange] = useState('Dec 28 – Dec 29, 2026');
  const [reason, setReason] = useState('');

  function submitLeave() {
    if (!reason.trim()) return;
    setRequests((prev) => [
      {
        id: `lv-${Date.now()}`,
        employeeName: user?.fullName ?? 'Employee',
        role: user?.roles[0] ?? 'Worker',
        leaveType,
        dateRange,
        days: 2,
        reason: reason.trim(),
        status: 'Pending',
      },
      ...prev,
    ]);
    setReason('');
    setFormOpen(false);
  }

  function updateStatus(id: string, status: 'Approved' | 'Rejected') {
    setRequests((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Leave Management"
        description="Submit time-off requests and review crew availability before site scheduling."
        actions={
          <Button variant="primary" size="sm" onClick={() => setFormOpen((o) => !o)}>
            <Plus className="h-3.5 w-3.5" />
            Request Leave
          </Button>
        }
      />

      {formOpen && (
        <Card className="p-5">
          <h2 className="text-sm font-semibold text-[#172B4D]">New Leave Request</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="lv-type" className="block text-xs font-semibold text-[#172B4D]">
                Leave Type
              </label>
              <select
                id="lv-type"
                value={leaveType}
                onChange={(e) => setLeaveType(e.target.value as LeaveRequestItem['leaveType'])}
                className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm outline-none focus:border-[#0D9488]"
              >
                <option value="Annual">Annual</option>
                <option value="Sick">Sick</option>
                <option value="Safety Off">Safety Off</option>
                <option value="Emergency">Emergency</option>
              </select>
            </div>
            <div>
              <label htmlFor="lv-dates" className="block text-xs font-semibold text-[#172B4D]">
                Date Range
              </label>
              <input
                id="lv-dates"
                type="text"
                value={dateRange}
                onChange={(e) => setDateRange(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm outline-none focus:border-[#0D9488]"
              />
            </div>
            <div>
              <label htmlFor="lv-reason" className="block text-xs font-semibold text-[#172B4D]">
                Reason
              </label>
              <input
                id="lv-reason"
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Shift handover coverage note..."
                className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm outline-none focus:border-[#0D9488]"
              />
            </div>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" onClick={submitLeave}>
              Submit Request
            </Button>
          </div>
        </Card>
      )}

      {requests.length === 0 ? (
        <EmptyState
          title="No leave requests submitted"
          description="Use Request Leave above to draft a shift absence request. Persistent leave approvals arrive with Phase 5 attendance endpoints."
        />
      ) : (
        <Card className="overflow-hidden">
          <CardHeader
            title="Leave Requests"
            description="Managerial approval & audit reason tracking"
          />
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold text-[#64748B]">
                <tr>
                  <th className="px-5 py-3">Employee</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Dates</th>
                  <th className="px-4 py-3">Reason</th>
                  <th className="px-4 py-3">Status</th>
                  {canReview && <th className="px-4 py-3 text-right">Review</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {requests.map((req) => (
                  <tr key={req.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-[#172B4D]">{req.employeeName}</div>
                      <div className="text-xs text-[#64748B]">{req.role}</div>
                    </td>
                    <td className="px-4 py-3.5 text-xs font-medium text-[#172B4D]">
                      {req.leaveType} ({req.days}d)
                    </td>
                    <td className="tabular-nums px-4 py-3.5 text-xs text-[#64748B]">
                      {req.dateRange}
                    </td>
                    <td className="max-w-xs px-4 py-3.5 text-xs text-[#64748B]">{req.reason}</td>
                    <td className="px-4 py-3.5">
                      <Badge
                        variant={
                          req.status === 'Approved'
                            ? 'success'
                            : req.status === 'Rejected'
                              ? 'danger'
                              : 'warning'
                        }
                        dot
                      >
                        {req.status}
                      </Badge>
                    </td>
                    {canReview && (
                      <td className="px-4 py-3.5 text-right">
                        {req.status === 'Pending' ? (
                          <div className="inline-flex gap-1.5">
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => updateStatus(req.id, 'Approved')}
                            >
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                              Approve
                            </Button>
                            <Button
                              variant="danger"
                              size="sm"
                              onClick={() => updateStatus(req.id, 'Rejected')}
                            >
                              <X className="h-3.5 w-3.5" />
                              Reject
                            </Button>
                          </div>
                        ) : (
                          <span className="text-xs text-[#64748B]">Reviewed</span>
                        )}
                      </td>
                    )}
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
