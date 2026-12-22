export const MAX_OVERTIME_MINUTES = 120; // 2 hours max overtime per shift

export type AttendanceStatus =
  | 'CheckedIn'
  | 'OnBreak'
  | 'Completed'
  | 'ShortShift'
  | 'HalfDay';

export interface AttendanceRecord {
  id: string;
  companyId: string;
  userId: string;
  employeeId: string | null;
  employeeName: string;
  employeeCode: string | null;
  userRole: string;
  shiftName: string;
  departmentName: string | null;
  workDate: string;
  siteLocation: string | null;
  checkInAtUtc: string;
  lunchBreakStartAtUtc: string | null;
  lunchBreakEndAtUtc: string | null;
  checkOutAtUtc: string | null;
  scheduledWorkMinutes: number;
  lunchBreakAllowanceMinutes: number;
  totalBreakMinutes: number;
  grossMinutes: number;
  netWorkMinutes: number;
  extraHoursMinutes: number;
  overtimeMinutes: number;
  overtimeReason: string | null;
  isBreakExceeded: boolean;
  status: AttendanceStatus;
  notes: string | null;
  createdAtUtc: string;
  updatedAtUtc: string;
}

export interface AttendanceSummary {
  todayDate: string;
  scheduledWorkMinutes: number;
  lunchBreakAllowanceMinutes: number;
  maxOvertimeMinutes: number;
  presentTodayCount: number;
  onBreakTodayCount: number;
  completedTodayCount: number;
  myMonthlyDaysCount: number;
  myMonthlyNetMinutes: number;
  myMonthlyOvertimeMinutes: number;
}

export interface AttendanceQuery {
  page?: number;
  pageSize?: number;
  fromDate?: string;
  toDate?: string;
  status?: AttendanceStatus;
  search?: string;
  mineOnly?: boolean;
}

export interface CheckInPayload {
  shiftName?: string | null;
  scheduledWorkMinutes?: number | null;
  lunchBreakAllowanceMinutes?: number | null;
  siteLocation?: string | null;
  notes?: string | null;
}

export interface CheckOutPayload {
  notes?: string | null;
}

export interface UpdateOvertimePayload {
  extraHoursMinutes: number;
  reason?: string | null;
}
