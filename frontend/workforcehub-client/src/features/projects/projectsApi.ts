import { apiClient } from '../../lib/apiClient';
import type { PagedResult } from '../../types/auth';
import type {
  Client,
  ClientStatus,
  ClientUser,
  Milestone,
  MilestoneStatus,
  PriorityLevel,
  ProjectDetail,
  ProjectMember,
  ProjectMemberRole,
  ProjectStatus,
  ProjectSummary,
} from '../../types/projects';

export interface ClientPayload {
  name: string;
  contactName?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  notes?: string | null;
}

export interface ProjectQuery {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: ProjectStatus;
  priority?: PriorityLevel;
  clientId?: string;
  departmentId?: string;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
}

export interface ProjectPayload {
  projectCode: string;
  name: string;
  description?: string | null;
  location?: string | null;
  clientId?: string | null;
  departmentId?: string | null;
  managerEmployeeId?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  priority: PriorityLevel;
  budget: number;
}

export interface MilestonePayload {
  name: string;
  description?: string | null;
  dueDate?: string | null;
  status?: MilestoneStatus;
}

export const projectsApi = {
  async listClients(includeInactive = true): Promise<Client[]> {
    const { data } = await apiClient.get<Client[]>('/v1/clients', {
      params: { includeInactive },
    });
    return data;
  },

  async createClient(payload: ClientPayload): Promise<Client> {
    const { data } = await apiClient.post<Client>('/v1/clients', payload);
    return data;
  },

  async updateClient(id: string, payload: ClientPayload): Promise<Client> {
    const { data } = await apiClient.put<Client>(`/v1/clients/${id}`, payload);
    return data;
  },

  async updateClientStatus(id: string, status: ClientStatus): Promise<Client> {
    const { data } = await apiClient.patch<Client>(`/v1/clients/${id}/status`, { status });
    return data;
  },

  async linkClientUser(clientId: string, userId: string): Promise<ClientUser> {
    const { data } = await apiClient.post<ClientUser>(`/v1/clients/${clientId}/users`, {
      userId,
    });
    return data;
  },

  async unlinkClientUser(clientId: string, userId: string): Promise<void> {
    await apiClient.delete(`/v1/clients/${clientId}/users/${userId}`);
  },

  async listProjects(params: ProjectQuery = {}): Promise<PagedResult<ProjectSummary>> {
    const { data } = await apiClient.get<PagedResult<ProjectSummary>>('/v1/projects', { params });
    return data;
  },

  async getProject(id: string): Promise<ProjectDetail> {
    const { data } = await apiClient.get<ProjectDetail>(`/v1/projects/${id}`);
    return data;
  },

  async createProject(payload: ProjectPayload): Promise<ProjectDetail> {
    const { data } = await apiClient.post<ProjectDetail>('/v1/projects', payload);
    return data;
  },

  async updateProject(id: string, payload: ProjectPayload): Promise<ProjectDetail> {
    const { data } = await apiClient.put<ProjectDetail>(`/v1/projects/${id}`, payload);
    return data;
  },

  async transitionProjectStatus(id: string, status: ProjectStatus): Promise<ProjectSummary> {
    const { data } = await apiClient.patch<ProjectSummary>(`/v1/projects/${id}/status`, {
      status,
    });
    return data;
  },

  async addProjectMember(
    projectId: string,
    employeeId: string,
    projectRole: ProjectMemberRole,
  ): Promise<ProjectMember> {
    const { data } = await apiClient.post<ProjectMember>(`/v1/projects/${projectId}/members`, {
      employeeId,
      projectRole,
    });
    return data;
  },

  async removeProjectMember(projectId: string, memberId: string): Promise<void> {
    await apiClient.delete(`/v1/projects/${projectId}/members/${memberId}`);
  },

  async createMilestone(projectId: string, payload: MilestonePayload): Promise<Milestone> {
    const { data } = await apiClient.post<Milestone>(
      `/v1/projects/${projectId}/milestones`,
      payload,
    );
    return data;
  },

  async updateMilestone(
    projectId: string,
    milestoneId: string,
    payload: Required<Pick<MilestonePayload, 'name' | 'status'>> &
      Pick<MilestonePayload, 'description' | 'dueDate'>,
  ): Promise<Milestone> {
    const { data } = await apiClient.patch<Milestone>(
      `/v1/projects/${projectId}/milestones/${milestoneId}`,
      payload,
    );
    return data;
  },

  async reviewMilestoneByClient(
    projectId: string,
    milestoneId: string,
    approved: boolean,
    feedback?: string | null,
  ): Promise<Milestone> {
    const { data } = await apiClient.post<Milestone>(
      `/v1/projects/${projectId}/milestones/${milestoneId}/client-review`,
      { approved, feedback: feedback || null },
    );
    return data;
  },
};
