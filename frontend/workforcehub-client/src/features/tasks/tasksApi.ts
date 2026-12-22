import { apiClient } from '../../lib/apiClient';
import type { PagedResult } from '../../types/auth';
import type { PriorityLevel } from '../../types/projects';
import type { WorkList, WorkTask, WorkTaskStatus } from '../../types/tasks';

export interface TaskQuery {
  page?: number;
  pageSize?: number;
  projectId?: string;
  departmentId?: string;
  workListId?: string;
  status?: WorkTaskStatus;
  priority?: PriorityLevel;
  search?: string;
}

export interface CreateWorkListPayload {
  projectId: string;
  name: string;
  description?: string | null;
  tasks?: string[];
}

export interface UpdateWorkListPayload {
  name: string;
  description?: string | null;
}

export interface CreateTaskPayload {
  projectId: string;
  workListId?: string | null;
  title: string;
  description?: string | null;
  priority: PriorityLevel;
  dueDate?: string | null;
  assignedToEmployeeId?: string | null;
}

export interface UpdateTaskPayload {
  workListId?: string | null;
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

  async verifyTask(id: string, approved: boolean, note?: string | null): Promise<WorkTask> {
    const { data } = await apiClient.post<WorkTask>(`/v1/tasks/${id}/verify`, {
      approved,
      note: note || null,
    });
    return data;
  },

  async deleteTask(id: string): Promise<void> {
    await apiClient.delete(`/v1/tasks/${id}`);
  },

  async listWorkLists(params?: { projectId?: string; departmentId?: string }): Promise<WorkList[]> {
    const { data } = await apiClient.get<WorkList[]>('/v1/tasks/worklists', { params });
    return data;
  },

  async createWorkList(payload: CreateWorkListPayload): Promise<WorkList> {
    const { data } = await apiClient.post<WorkList>('/v1/tasks/worklists', payload);
    return data;
  },

  async updateWorkList(id: string, payload: UpdateWorkListPayload): Promise<WorkList> {
    const { data } = await apiClient.put<WorkList>(`/v1/tasks/worklists/${id}`, payload);
    return data;
  },

  async deleteWorkList(id: string): Promise<void> {
    await apiClient.delete(`/v1/tasks/worklists/${id}`);
  },
};
