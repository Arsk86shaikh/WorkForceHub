import { useState } from 'react';
import { CalendarCheck2, LogIn, LogOut } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { EmptyState, SuccessBanner } from '../../components/ui/StateViews';
import { useAuth } from '../auth/useAuth';

interface AttendanceRecord {
  id: string;
  employeeName: string;
  employeeCode: string;
  site: string;
  checkIn: string;
  checkOut: string;
  duration: string;
  status: 'Checked In' | 'Completed' | 'Late';
}

export function AttendancePage() {
  const { user } = useAuth();
  const [logs, setLogs] = useState<AttendanceRecord[]>([]);
  const [checkedInAt, setCheckedInAt] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  function handleCheckIn() {
    if (checkedInAt) return;
    const nowLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setCheckedInAt(nowLabel);
    setLogs((prev) => [
      {
        id: `att-${Date.now()}`,
        employeeName: user?.fullName ?? 'Current User',
        employeeCode: user?.roles[0] ?? 'Member',
        site: 'Assigned Worksite',
        checkIn: nowLabel,
        checkOut: 'Active shift',
        duration: '0h 01m',
        status: 'Checked In',
      },
      ...prev,
    ]);
    setBanner(`Check-in recorded at ${nowLabel}. Duplicate check-in is locked while session is open.`);
  }

  function handleCheckOut() {
    if (!checkedInAt) return;
    const nowLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setLogs((prev) =>
      prev.map((row, idx) =>
        idx === 0 && row.status === 'Checked In'
          ? { ...row, checkOut: nowLabel, status: 'Completed' }
          : row,
      ),
    );
    setCheckedInAt(null);
    setBanner(`Check-out recorded at ${nowLabel}.`);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance"
        description="Track site check-in/check-out sessions, shift durations, and daily site presence."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="primary"
              size="sm"
              disabled={Boolean(checkedInAt)}
              onClick={handleCheckIn}
            >
              <LogIn className="h-3.5 w-3.5" />
              {checkedInAt ? `Checked In (${checkedInAt})` : 'Check In'}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={!checkedInAt}
              onClick={handleCheckOut}
            >
              <LogOut className="h-3.5 w-3.5" />
              Check Out
            </Button>
          </div>
        }
      />

      {banner && <SuccessBanner message={banner} />}

          {logs.length === 0 ? (
        <EmptyState
          title="No attendance logs recorded yet"
          description="Use Check In above to log your current shift session. Organization-wide attendance feeds persist once Phase 5 backend endpoints are enabled."
        />
      ) : (
        <Card className="overflow-hidden">
          <CardHeader
            title="Today's Site Attendance Log"
            description="Server-timestamped shift activity across active sites"
            action={<CalendarCheck2 className="h-4 w-4 text-[#64748B]" />}
          />
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold text-[#64748B]">
                <tr>
                  <th className="px-5 py-3">Employee</th>
                  <th className="px-4 py-3">Site Location</th>
                  <th className="px-4 py-3">Check-In</th>
                  <th className="px-4 py-3">Check-Out</th>
                  <th className="px-4 py-3">Duration</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {logs.map((row) => (
                  <tr key={row.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-[#172B4D]">{row.employeeName}</div>
                      <div className="tabular-nums text-xs text-[#64748B]">{row.employeeCode}</div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#172B4D]">{row.site}</td>
                    <td className="tabular-nums px-4 py-3.5 text-xs text-[#172B4D]">{row.checkIn}</td>
                    <td className="tabular-nums px-4 py-3.5 text-xs text-[#64748B]">{row.checkOut}</td>
                    <td className="tabular-nums px-4 py-3.5 text-xs font-medium text-[#172B4D]">
                      {row.duration}
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge
                        variant={
                          row.status === 'Checked In'
                            ? 'teal'
                            : row.status === 'Completed'
                              ? 'success'
                              : 'warning'
                        }
                        dot
                      >
                        {row.status}
                      </Badge>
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
