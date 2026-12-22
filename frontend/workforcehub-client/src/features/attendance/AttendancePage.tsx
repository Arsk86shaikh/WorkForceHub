import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Clock,
  Coffee,
  LogIn,
  LogOut,
  MapPin,
  Play,
  PlusCircle,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { Badge, type BadgeVariant } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { EmptyState, ErrorState, LoadingState, SuccessBanner } from '../../components/ui/StateViews';
import {
  MAX_OVERTIME_MINUTES,
  type AttendanceRecord,
  type AttendanceStatus,
} from '../../types/attendance';
import { ROLE_META, type AppRole } from '../../types/auth';
import { parseApiError, type ParsedApiError } from '../../utils/errorParser';
import { useAuth } from '../auth/useAuth';
import { attendanceApi } from './attendanceApi';

  const STATUS_META: Record<AttendanceStatus, { label: string; badge: BadgeVariant }> = {
  CheckedIn: { label: 'Working', badge: 'teal' },
  OnBreak: { label: 'Lunch Break', badge: 'warning' },
  Completed: { label: 'Completed (8h+)', badge: 'success' },
  ShortShift: { label: 'Short Shift', badge: 'info' },
  HalfDay: { label: 'Half Day', badge: 'danger' },
  };

function formatDuration(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  return `${hours}h ${mins.toString().padStart(2, '0')}m`;
}

function formatTime(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function computeLiveMinutes(record: AttendanceRecord, nowMs: number) {
  const maxNet = record.scheduledWorkMinutes + MAX_OVERTIME_MINUTES;
  if (record.checkOutAtUtc) {
    const rawNet = Math.max(0, record.grossMinutes - record.totalBreakMinutes);
    const net = Math.min(record.netWorkMinutes, maxNet);
    const overtime = Math.min(MAX_OVERTIME_MINUTES, Math.max(0, record.overtimeMinutes));
    const isCapped = rawNet > maxNet;
    return {
      gross: record.grossMinutes,
      breakMins: record.totalBreakMinutes,
      rawNet,
      net,
      overtime,
      isCapped,
    };
  }

  const checkInMs = new Date(record.checkInAtUtc).getTime();
  const gross = Math.max(0, Math.floor((nowMs - checkInMs) / 60_000));
  const openBreak =
    record.status === 'OnBreak' && record.lunchBreakStartAtUtc
      ? Math.max(0, Math.floor((nowMs - new Date(record.lunchBreakStartAtUtc).getTime()) / 60_000))
      : 0;
  const breakMins = record.totalBreakMinutes + openBreak;
  const rawNet = Math.max(0, gross - breakMins);
  const net = Math.min(rawNet, maxNet);
  const autoOvertime = Math.max(0, net - record.scheduledWorkMinutes);
  const overtime = Math.min(MAX_OVERTIME_MINUTES, autoOvertime + (record.extraHoursMinutes ?? 0));
  const isCapped = rawNet > maxNet;
  return { gross, breakMins, rawNet, net, overtime, isCapped };
}

export function AttendancePage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const primaryRole = (user?.roles[0] ?? 'Worker') as AppRole;
  const isAdmin = primaryRole === 'CompanyAdmin';
  const canViewTeam =
    primaryRole === 'CompanyAdmin' ||
    primaryRole === 'ProjectManager' ||
    primaryRole === 'Supervisor';

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [siteLocation, setSiteLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | AttendanceStatus>('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [mineOnly, setMineOnly] = useState(!canViewTeam);
  const [page, setPage] = useState(1);

  const [actionError, setActionError] = useState<ParsedApiError | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [editingOvertimeRecord, setEditingOvertimeRecord] = useState<AttendanceRecord | null>(null);
  const [overtimeMinutesInput, setOvertimeMinutesInput] = useState<number>(60);
  const [overtimeReasonInput, setOvertimeReasonInput] = useState('');

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const currentQuery = useQuery({
    queryKey: ['attendance', 'current'],
    queryFn: attendanceApi.getCurrentSession,
    refetchInterval: 60_000,
  });

  const summaryQuery = useQuery({
    queryKey: ['attendance', 'summary'],
    queryFn: attendanceApi.getSummary,
    refetchInterval: 60_000,
  });

  const listQuery = useQuery({
    queryKey: ['attendance', 'list', page, search, statusFilter, fromDate, toDate, mineOnly],
    queryFn: () =>
      attendanceApi.list({
        page,
        pageSize: 20,
        search: search.trim() || undefined,
        status: statusFilter || undefined,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        mineOnly,
      }),
  });

  const refreshAttendance = async () => {
    await queryClient.invalidateQueries({ queryKey: ['attendance'] });
  };

  const checkInMutation = useMutation({
    mutationFn: attendanceApi.checkIn,
    onSuccess: async (rec) => {
      setActionError(null);
      setBanner(
        `Checked in at ${formatTime(rec.checkInAtUtc)}. Target shift: 8h 00m net work + 1h 00m lunch break.`,
      );
      setNotes('');
      await refreshAttendance();
    },
    onError: (err) => setActionError(parseApiError(err, 'Could not check in.')),
  });

  const startBreakMutation = useMutation({
    mutationFn: attendanceApi.startLunchBreak,
    onSuccess: async (rec) => {
      setActionError(null);
      setBanner(
        `Lunch break started at ${formatTime(rec.lunchBreakStartAtUtc)}. Standard allowance is 1 hour (60 min).`,
      );
      await refreshAttendance();
    },
    onError: (err) => setActionError(parseApiError(err, 'Could not start lunch break.')),
  });

  const endBreakMutation = useMutation({
    mutationFn: attendanceApi.endLunchBreak,
    onSuccess: async (rec) => {
      setActionError(null);
      setBanner(
        `Lunch break ended (${rec.totalBreakMinutes}m total break logged). Back on active shift.`,
      );
      await refreshAttendance();
    },
    onError: (err) => setActionError(parseApiError(err, 'Could not end lunch break.')),
  });

  const checkOutMutation = useMutation({
    mutationFn: attendanceApi.checkOut,
    onSuccess: async (rec) => {
      setActionError(null);
      setBanner(
        `Checked out at ${formatTime(rec.checkOutAtUtc)}. Net work: ${formatDuration(rec.netWorkMinutes)} | Break: ${rec.totalBreakMinutes}m${rec.overtimeMinutes > 0 ? ` | Overtime: ${formatDuration(rec.overtimeMinutes)}` : ''
        }.`,
      );
      setNotes('');
      await refreshAttendance();
    },
    onError: (err) => setActionError(parseApiError(err, 'Could not check out.')),
  });

  const updateOvertimeMutation = useMutation({
    mutationFn: ({ id, extraHoursMinutes, reason }: { id: string; extraHoursMinutes: number; reason?: string | null }) =>
      attendanceApi.updateOvertime(id, { extraHoursMinutes, reason }),
    onSuccess: async (rec) => {
      setActionError(null);
      setEditingOvertimeRecord(null);
      setBanner(
        `Overtime updated for ${rec.employeeName}: ${formatDuration(rec.overtimeMinutes)} OT (max ${MAX_OVERTIME_MINUTES / 60}h 00m per shift).`,
      );
      await refreshAttendance();
    },
    onError: (err) => setActionError(parseApiError(err, 'Could not update overtime.')),
  });

  const deleteMutation = useMutation({
    mutationFn: attendanceApi.delete,
    onSuccess: async () => {
      setActionError(null);
      setBanner('Attendance record deleted.');
      await refreshAttendance();
    },
    onError: (err) => setActionError(parseApiError(err, 'Could not delete record.')),
  });

  const activeSession = currentQuery.data ?? null;
  const isBusy =
    checkInMutation.isPending ||
    startBreakMutation.isPending ||
    endBreakMutation.isPending ||
    checkOutMutation.isPending;

  const liveStats = activeSession ? computeLiveMinutes(activeSession, nowMs) : null;
  const scheduledMins = activeSession?.scheduledWorkMinutes ?? 480;
  const breakAllowanceMins = activeSession?.lunchBreakAllowanceMinutes ?? 60;
  const workProgressPct = liveStats ? Math.min(100, Math.round((liveStats.net / scheduledMins) * 100)) : 0;
  const breakProgressPct = liveStats
    ? Math.min(100, Math.round((liveStats.breakMins / breakAllowanceMins) * 100))
    : 0;
  const breakExceeded = liveStats ? liveStats.breakMins > breakAllowanceMins : false;

  const summary = summaryQuery.data;
  const records = listQuery.data?.items ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance"
        description={
          canViewTeam
            ? 'Manage 8-hour shifts, 1-hour lunch breaks, and live check-in/check-out across authorized Project Managers, Supervisors, and Employees.'
            : 'Clock in for your 8-hour shift, log your 1-hour lunch break, and review your monthly attendance history.'
        }
        actions={
          <Badge variant="teal" dot>
            8h Shift · Max 2h OT · 1h Lunch
          </Badge>
        }
      />

      {banner && <SuccessBanner message={banner} />}
      {actionError && (
        <ErrorState title={actionError.title} message={actionError.detail} />
      )}

        {/* Active Shift & Lunch Break Control Card */ }
        < Card className="overflow-hidden border-[#0D9488]/30 dark:border-teal-500/30">
      <div className="bg-[#0F2540] px-6 py-4 text-white dark:bg-[#0A1426]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#2DD4BF]" />
              <h2 className="font-[var(--font-display)] text-sm font-bold text-white">
                {activeSession
                  ? activeSession.status === 'OnBreak'
                    ? 'Active Shift — Currently on Lunch Break'
                    : 'Active Shift — Working'
                  : 'Start Today’s Shift'}
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-300">
              {activeSession
                ? `Checked in at ${formatTime(activeSession.checkInAtUtc)} · Site: ${activeSession.siteLocation || 'Default Worksite'
                }`
                : 'Standard policy: 8h 00m net working hours + 1h 00m lunch break (max 2h 00m overtime).'}
            </p>
          </div>

          <div className="tabular-nums text-right text-xs text-slate-300">
            <div className="font-semibold text-white">
              {new Date(nowMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </div>
            <div>{new Date(nowMs).toLocaleDateString()}</div>
          </div>
        </div>
      </div>

      <div className="space-y-5 p-5">
        {activeSession && liveStats && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F6F8FB] p-4 dark:border-slate-800 dark:bg-slate-900/60">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#475569] dark:text-slate-300">
                  Net Work Progress (8h Target)
                </span>
                <span className="tabular-nums font-bold text-[#0F172A] dark:text-white">
                  {formatDuration(liveStats.net)} / 8h 00m
                </span>
              </div>
              <div className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-[#E2E8F0] dark:bg-slate-800">
                <div
                  className={`h-full rounded-full transition-all ${liveStats.net >= scheduledMins
                      ? 'bg-emerald-500'
                      : activeSession.status === 'OnBreak'
                        ? 'bg-amber-400'
                        : 'bg-[#0D9488]'
                    }`}
                  style={{ width: `${Math.max(liveStats.net > 0 ? 3 : 0, workProgressPct)}%` }}
                />
              </div>
              <div className="mt-1.5 flex flex-wrap justify-between gap-1 text-[11px] text-[#64748B] dark:text-slate-400">
                <span>
                  {liveStats.isCapped
                    ? `Raw elapsed: ${formatDuration(liveStats.rawNet)} (capped at ${formatDuration(scheduledMins + MAX_OVERTIME_MINUTES)})`
                    : `Gross elapsed: ${formatDuration(liveStats.gross)}`}
                </span>
                <span className={liveStats.isCapped ? 'font-semibold text-amber-600 dark:text-amber-300' : ''}>
                  {liveStats.net >= scheduledMins
                    ? `Overtime: ${formatDuration(liveStats.overtime)}${liveStats.overtime >= MAX_OVERTIME_MINUTES ? ' (max)' : ''}`
                    : `${workProgressPct}% complete`}
                </span>
              </div>
              {liveStats.isCapped && (
                <div className="mt-1.5 rounded-md bg-amber-50 px-2 py-1 text-[11px] font-medium text-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
                  Shift exceeded 10h ({scheduledMins / 60}h + max {MAX_OVERTIME_MINUTES / 60}h OT). Please check out if your shift ended.
                </div>
              )}
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-[#F6F8FB] p-4 dark:border-slate-800 dark:bg-slate-900/60">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#475569] dark:text-slate-300">
                  Lunch Break (1h Allowance)
                </span>
                <span
                  className={`tabular-nums font-bold ${breakExceeded
                      ? 'text-rose-600 dark:text-rose-300'
                      : 'text-[#0F172A] dark:text-white'
                    }`}
                >
                  {liveStats.breakMins}m / {breakAllowanceMins}m
                </span>
              </div>
              <div className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-[#E2E8F0] dark:bg-slate-800">
                <div
                  className={`h-full rounded-full transition-all ${breakExceeded ? 'bg-rose-500' : 'bg-amber-500'
                    }`}
                  style={{
                    width: `${Math.max(liveStats.breakMins > 0 ? 4 : 0, breakProgressPct)}%`,
                  }}
                />
              </div>
              <div className="mt-1.5 text-[11px] text-[#64748B] dark:text-slate-400">
                {activeSession.status === 'OnBreak'
                  ? `Break started at ${formatTime(activeSession.lunchBreakStartAtUtc)}`
                  : breakExceeded
                    ? `Exceeded allowance by ${liveStats.breakMins - breakAllowanceMins}m`
                    : `${Math.max(0, breakAllowanceMins - liveStats.breakMins)}m remaining`}
              </div>
            </div>
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          {!activeSession && (
            <div>
              <label
                htmlFor="att-site"
                className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200"
              >
                Worksite / Location
              </label>
              <div className="relative mt-1">
                <MapPin className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#64748B]" />
                <input
                  id="att-site"
                  type="text"
                  value={siteLocation}
                  onChange={(e) => setSiteLocation(e.target.value)}
                  placeholder="e.g. Pune Main Site / Office"
                  className="w-full rounded-lg border border-[#E2E8F0] bg-white py-2 pr-3 pl-9 text-sm outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20"
                />
              </div>
            </div>
          )}

          <div className={activeSession ? 'sm:col-span-2' : ''}>
            <label
              htmlFor="att-notes"
              className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200"
            >
              {activeSession ? 'Check-Out Notes (Optional)' : 'Shift Notes (Optional)'}
            </label>
            <input
              id="att-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={
                activeSession
                  ? 'Handover update or end-of-shift remarks...'
                  : 'Morning briefing or task focus...'
              }
              className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!activeSession ? (
            <Button
              variant="primary"
              disabled={isBusy}
              onClick={() =>
                checkInMutation.mutate({
                  siteLocation: siteLocation.trim() || null,
                  notes: notes.trim() || null,
                })
              }
            >
              <LogIn className="h-4 w-4" />
              {checkInMutation.isPending ? 'Checking In...' : 'Check In (Start 8h Shift)'}
            </Button>
          ) : (
            <>
              {activeSession.status === 'OnBreak' ? (
                <Button
                  variant="primary"
                  disabled={isBusy}
                  onClick={() => endBreakMutation.mutate()}
                >
                  <Play className="h-4 w-4" />
                  {endBreakMutation.isPending ? 'Resuming...' : 'End Lunch Break'}
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  disabled={isBusy}
                  onClick={() => startBreakMutation.mutate()}
                >
                  <Coffee className="h-4 w-4 text-amber-600 dark:text-amber-300" />
                  {startBreakMutation.isPending ? 'Starting...' : 'Start Lunch Break (1h)'}
                </Button>
              )}

              <Button
                variant="navy"
                disabled={isBusy}
                onClick={() =>
                  checkOutMutation.mutate({ notes: notes.trim() || null })
                }
              >
                <LogOut className="h-4 w-4" />
                {checkOutMutation.isPending ? 'Checking Out...' : 'Check Out'}
              </Button>
            </>
          )}
        </div>
      </div>
    </Card>

      {/* Summary KPIs */ }
  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
    <StatCard
      label={canViewTeam ? 'Present Today (Team)' : 'Present Today'}
      value={summary?.presentTodayCount ?? 0}
      helper={summary?.todayDate ? `Date: ${summary.todayDate}` : 'Live server date'}
      icon={<Users className="h-4 w-4" />}
    />
    <StatCard
      label="On Lunch Break"
      value={summary?.onBreakTodayCount ?? 0}
      helper="Standard 60m allowance"
      icon={<Coffee className="h-4 w-4" />}
      trend={summary?.onBreakTodayCount ? 'Break Active' : 'Clear'}
      trendTone={summary?.onBreakTodayCount ? 'warning' : 'neutral'}
    />
    <StatCard
      label="Shifts Completed Today"
      value={summary?.completedTodayCount ?? 0}
      helper="Checked-out sessions"
      icon={<LogOut className="h-4 w-4" />}
      trendTone="positive"
    />
    <StatCard
      label="My Monthly Net Hours"
      value={formatDuration(summary?.myMonthlyNetMinutes ?? 0)}
      helper={`${summary?.myMonthlyDaysCount ?? 0} day(s) · OT: ${formatDuration(
        summary?.myMonthlyOvertimeMinutes ?? 0,
      )}`}
      icon={<Clock className="h-4 w-4" />}
      trendTone="positive"
    />
  </div>

  {/* Filters & Scope */ }
  <Card className="p-4">
    <div className="flex flex-wrap items-end gap-3">
      {canViewTeam && (
        <div className="inline-flex rounded-lg border border-[#E2E8F0] bg-[#F6F8FB] p-1 dark:border-slate-700 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => {
              setMineOnly(false);
              setPage(1);
            }}
            className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition ${!mineOnly
                ? 'bg-[#0D9488] text-white'
                : 'text-[#64748B] hover:text-[#0F172A] dark:text-slate-400 dark:hover:text-white'
              }`}
          >
            {isAdmin ? 'All Company Staff' : 'My Team & Staff'}
          </button>
          <button
            type="button"
            onClick={() => {
              setMineOnly(true);
              setPage(1);
            }}
            className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition ${mineOnly
                ? 'bg-[#0D9488] text-white'
                : 'text-[#64748B] hover:text-[#0F172A] dark:text-slate-400 dark:hover:text-white'
              }`}
          >
            My Shifts
          </button>
        </div>
      )}

      <div className="relative min-w-[200px] flex-1">
        <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#64748B]" />
        <input
          type="search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Search name, code, or worksite..."
          className="w-full rounded-lg border border-[#E2E8F0] bg-[#F6F8FB] py-2 pr-3 pl-9 text-xs outline-none focus:border-[#0D9488] focus:bg-white"
        />
      </div>

      <select
        value={statusFilter}
        onChange={(e) => {
          setStatusFilter(e.target.value as '' | AttendanceStatus);
          setPage(1);
        }}
        className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs outline-none focus:border-[#0D9488]"
        aria-label="Filter by status"
      >
        <option value="">All Statuses</option>
        <option value="CheckedIn">Working</option>
        <option value="OnBreak">Lunch Break</option>
        <option value="Completed">Completed (8h+)</option>
        <option value="ShortShift">Short Shift</option>
        <option value="HalfDay">Half Day</option>
      </select>

      <input
        type="date"
        value={fromDate}
        onChange={(e) => {
          setFromDate(e.target.value);
          setPage(1);
        }}
        aria-label="From date"
        className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-2 text-xs outline-none focus:border-[#0D9488]"
      />
      <input
        type="date"
        value={toDate}
        onChange={(e) => {
          setToDate(e.target.value);
          setPage(1);
        }}
        aria-label="To date"
        className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-2 text-xs outline-none focus:border-[#0D9488]"
      />
    </div>
  </Card>

  {/* Attendance Log Table */ }
  {
    listQuery.isLoading ? (
      <LoadingState message="Loading attendance logs..." />
    ) : listQuery.isError ? (
      <ErrorState
        title="Could not load attendance logs"
        message={parseApiError(listQuery.error, 'Check that the backend API is running.').detail}
        onRetry={() => void listQuery.refetch()}
      />
    ) : records.length === 0 ? (
      <EmptyState
        title="No attendance logs found"
        description="Use Check In above to log your 8-hour shift and 1-hour lunch break. All records persist directly to your database."
      />
    ) : (
    <Card className="overflow-hidden">
      <CardHeader
        title="Attendance History"
        description="Server-timestamped shift records with net working hours, lunch breaks, and overtime"
      />
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold text-[#64748B] dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3">Member &amp; Role</th>
                <th className="px-4 py-3">Date &amp; Site</th>
                <th className="px-4 py-3">Check In</th>
                <th className="px-4 py-3">Lunch Break (1h)</th>
                <th className="px-4 py-3">Check Out</th>
                <th className="px-4 py-3">Net Work (8h)</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-slate-800">
                {records.map((rec) => {
                  const statusMeta = STATUS_META[rec.status] ?? STATUS_META.CheckedIn;
                  const roleInfo = ROLE_META[rec.userRole as AppRole] ?? ROLE_META.Worker;
                  const mins = computeLiveMinutes(rec, nowMs);

                  return (
                    <tr key={rec.id} className="hover:bg-[#F8FAFC] dark:hover:bg-slate-800/50">
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-[#0F172A] dark:text-white">
                          {rec.employeeName}
                          {rec.employeeCode && (
                            <span className="ml-1.5 text-[11px] font-medium text-[#64748B] dark:text-slate-400">
                              ({rec.employeeCode})
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex rounded border px-1.5 py-0.5 text-[10px] font-semibold ${roleInfo.badgeClass}`}
                          >
                            {roleInfo.label}
                          </span>
                          {rec.departmentName && (
                            <span className="text-[11px] text-[#64748B] dark:text-slate-400">
                              {rec.departmentName}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        <div className="tabular-nums font-semibold text-[#0F172A] dark:text-slate-100">
                          {rec.workDate}
                        </div>
                        <div className="text-[#64748B] dark:text-slate-400">
                          {rec.siteLocation || 'Default Worksite'}
                        </div>
                      </td>
                      <td className="tabular-nums px-4 py-3.5 text-xs font-medium text-[#0F172A] dark:text-slate-100">
                        {formatTime(rec.checkInAtUtc)}
                      </td>
                      <td className="tabular-nums px-4 py-3.5 text-xs">
                        <div
                          className={`font-semibold ${rec.isBreakExceeded || mins.breakMins > rec.lunchBreakAllowanceMinutes
                              ? 'text-rose-600 dark:text-rose-300'
                              : 'text-[#0F172A] dark:text-slate-100'
                            }`}
                        >
                          {mins.breakMins}m / {rec.lunchBreakAllowanceMinutes}m
                        </div>
                        <div className="text-[11px] text-[#64748B] dark:text-slate-400">
                          {rec.lunchBreakStartAtUtc
                            ? `${formatTime(rec.lunchBreakStartAtUtc)} – ${rec.lunchBreakEndAtUtc
                              ? formatTime(rec.lunchBreakEndAtUtc)
                              : 'Active'
                            }`
                            : 'No break logged'}
                        </div>
                      </td>
                      <td className="tabular-nums px-4 py-3.5 text-xs text-[#64748B] dark:text-slate-400">
                        {rec.checkOutAtUtc ? formatTime(rec.checkOutAtUtc) : 'Active shift'}
                      </td>
                      <td className="tabular-nums px-4 py-3.5 text-xs">
                        <div className="font-bold text-[#0F172A] dark:text-white">
                          {formatDuration(mins.net)}
                        </div>
                        {mins.overtime > 0 && (
                          <div className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-300">
                            +{formatDuration(mins.overtime)} OT{mins.overtime >= MAX_OVERTIME_MINUTES ? ' (max)' : ''}
                          </div>
                        )}
                        {mins.isCapped && (
                          <div className="text-[10px] font-medium text-amber-600 dark:text-amber-300">
                            Capped · elapsed {formatDuration(mins.rawNet)}
                          </div>
                        )}
                        {rec.overtimeReason && (
                          <div className="text-[10px] text-[#64748B] dark:text-slate-400">
                            OT note: {rec.overtimeReason}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge variant={statusMeta.badge} dot>
                          {statusMeta.label}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={updateOvertimeMutation.isPending}
                            onClick={() => {
                              setEditingOvertimeRecord(rec);
                              setOvertimeMinutesInput(
                                Math.min(MAX_OVERTIME_MINUTES, Math.max(0, rec.extraHoursMinutes ?? 0)),
                              );
                              setOvertimeReasonInput(rec.overtimeReason ?? '');
                            }}
                            title="Log or update required overtime (max 2h)"
                          >
                            <PlusCircle className="h-3.5 w-3.5" />
                            OT
                          </Button>
                          {isAdmin && (
                            <Button
                              variant="danger"
                              size="sm"
                              disabled={deleteMutation.isPending}
                              onClick={() => deleteMutation.mutate(rec.id)}
                              aria-label="Delete attendance record"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {listQuery.data && listQuery.data.totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-[#E2E8F0] px-5 py-3 text-xs text-[#64748B] dark:border-slate-800 dark:text-slate-400">
              <span>
                Page {listQuery.data.page} of {listQuery.data.totalPages} (
                {listQuery.data.totalCount} records)
              </span>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page >= listQuery.data.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}

      {editingOvertimeRecord && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ot-modal-title"
        >
          <Card className="w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-3.5 dark:border-slate-800">
              <div>
                <h3
                  id="ot-modal-title"
                  className="text-sm font-bold text-[#0F172A] dark:text-white"
                >
                  Required Overtime (Max {MAX_OVERTIME_MINUTES / 60}h)
                </h3>
                <p className="text-xs text-[#64748B] dark:text-slate-400">
                  {editingOvertimeRecord.employeeName} · {editingOvertimeRecord.workDate}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingOvertimeRecord(null)}
                className="cursor-pointer rounded-md p-1 text-[#64748B] hover:bg-[#F1F5F9] dark:hover:bg-slate-800"
                aria-label="Close overtime dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 p-5">
              <div>
                <label
                  htmlFor="ot-duration"
                  className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200"
                >
                  Extra Overtime Hours (capped at 2h 00m total per shift)
                </label>
                <select
                  id="ot-duration"
                  value={overtimeMinutesInput}
                  onChange={(e) => setOvertimeMinutesInput(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm outline-none focus:border-[#0D9488]"
                >
                  <option value={0}>0h 00m (No extra OT)</option>
                  <option value={30}>0h 30m (30 min)</option>
                  <option value={60}>1h 00m (60 min)</option>
                  <option value={90}>1h 30m (90 min)</option>
                  <option value={120}>2h 00m (120 min — Max)</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="ot-reason"
                  className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200"
                >
                  Reason / Task (Optional)
                </label>
                <input
                  id="ot-reason"
                  type="text"
                  maxLength={300}
                  value={overtimeReasonInput}
                  onChange={(e) => setOvertimeReasonInput(e.target.value)}
                  placeholder="e.g. Concrete pour completion, urgent handover..."
                  className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm outline-none focus:border-[#0D9488]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setEditingOvertimeRecord(null)}
                >
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  disabled={updateOvertimeMutation.isPending}
                  onClick={() =>
                    updateOvertimeMutation.mutate({
                      id: editingOvertimeRecord.id,
                      extraHoursMinutes: overtimeMinutesInput,
                      reason: overtimeReasonInput.trim() || null,
                    })
                  }
                >
                  {updateOvertimeMutation.isPending ? 'Saving...' : 'Save Overtime'}
                </Button>
              </div>
            </div>
          </Card>
        </div>
      )}
      </div>
      );
}
