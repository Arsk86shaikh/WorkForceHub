import { apiClient } from '../../lib/apiClient';
import type { PagedResult } from '../../types/auth';
import type {
  AttendanceQuery,
  AttendanceRecord,
  AttendanceSummary,
  CheckInPayload,
  CheckOutPayload,
  UpdateOvertimePayload,
} from '../../types/attendance';

export const attendanceApi = {
  async getCurrentSession(): Promise<AttendanceRecord | null> {
    const response = await apiClient.get<AttendanceRecord>('/v1/attendance/current');
    if (response.status === 204 || !response.data) {
      return null;
    }
    return response.data;
  },

  async getSummary(): Promise<AttendanceSummary> {
    const { data } = await apiClient.get<AttendanceSummary>('/v1/attendance/summary');
    return data;
  },

  async list(params: AttendanceQuery = {}): Promise<PagedResult<AttendanceRecord>> {
    const { data } = await apiClient.get<PagedResult<AttendanceRecord>>('/v1/attendance', {
      params,
    });
    return data;
  },

  async checkIn(payload: CheckInPayload = {}): Promise<AttendanceRecord> {
    const { data } = await apiClient.post<AttendanceRecord>('/v1/attendance/check-in', payload);
    return data;
  },

  async startLunchBreak(): Promise<AttendanceRecord> {
    const { data } = await apiClient.post<AttendanceRecord>('/v1/attendance/break-start', {});
    return data;
  },

  async endLunchBreak(): Promise<AttendanceRecord> {
    const { data } = await apiClient.post<AttendanceRecord>('/v1/attendance/break-end', {});
    return data;
  },

  async checkOut(payload: CheckOutPayload = {}): Promise<AttendanceRecord> {
    const { data } = await apiClient.post<AttendanceRecord>('/v1/attendance/check-out', payload);
    return data;
  },

  async updateOvertime(id: string, payload: UpdateOvertimePayload): Promise<AttendanceRecord> {
    const { data } = await apiClient.patch<AttendanceRecord>(
      `/v1/attendance/${id}/overtime`,
      payload,
    );
    return data;
  },

  async delete(id: string): Promise<void> {
    await apiClient.delete(`/v1/attendance/${id}`);
  },
};
