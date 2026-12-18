import { apiClient } from '../../lib/apiClient';
import type { PagedResult } from '../../types/auth';
import type { PriorityLevel } from '../../types/projects';
import type { WorkTask, WorkTaskStatus } from '../../types/tasks';

export interface TaskQuery {
  page?: number;
  pageSize?: number;
  projectId?: string;
  status?: WorkTaskStatus;
  priority?: PriorityLevel;
  search?: string;
}

export interface CreateTaskPayload {
  projectId: string;
  title: string;
  description?: string | null;
  priority: PriorityLevel;
  dueDate?: string | null;
  assignedToEmployeeId?: string | null;
}

export interface UpdateTaskPayload {
  title: string;
  description?: string | null;
  priority: PriorityLevel;
  dueDate?: string | null;
  assignedToEmployeeId?: string | null;
}

export const tasksApi = {
  async listTasks(params: TaskQuery = {}): Promise<PagedResult<WorkTask>> {
    const { data } = await apiClient.get<PagedResult<WorkTask>>('/v1/tasks', { params });
    return data;
  },

  async getTask(id: string): Promise<WorkTask> {
    const { data } = await apiClient.get<WorkTask>(`/v1/tasks/${id}`);
    return data;
  },

  async createTask(payload: CreateTaskPayload): Promise<WorkTask> {
    const { data } = await apiClient.post<WorkTask>('/v1/tasks', payload);
    return data;
  },

  async updateTask(id: string, payload: UpdateTaskPayload): Promise<WorkTask> {
    const { data } = await apiClient.put<WorkTask>(`/v1/tasks/${id}`, payload);
    return data;
  },

  async transitionTaskStatus(
    id: string,
    status: WorkTaskStatus,
    reason?: string | null,
  ): Promise<WorkTask> {
    const { data } = await apiClient.patch<WorkTask>(`/v1/tasks/${id}/status`, {
      status,
      reason: reason || null,
    });
    return data;
  },

  async deleteTask(id: string): Promise<void> {
    await apiClient.delete(`/v1/tasks/${id}`);
  },
};
