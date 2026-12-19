import { apiClient } from '../../lib/apiClient';
import type { PagedResult } from '../../types/auth';
import type {
  AvailabilityStatus,
  CompanyProfile,
  Department,
  Employee,
  EmploymentStatus,
  OrganizationHierarchy,
  SyncAccountsResult,
  Team,
  TeamMember,
  TeamMemberAssignmentResult,
} from '../../types/workforce';

export interface UpdateCompanyPayload {
  name: string;
  registrationDetails?: string | null;
  timezone: string;
  currency: string;
  primaryLocation?: string | null;
  contactEmail?: string | null;
}

export interface DepartmentPayload {
  code: string;
  name: string;
  description?: string | null;
}

export interface EmployeeQuery {
  page?: number;
  pageSize?: number;
  search?: string;
  departmentId?: string;
  employmentStatus?: EmploymentStatus;
  availability?: AvailabilityStatus;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
}

export interface EmployeePayload {
  employeeCode: string;
  fullName: string;
  email: string;
  phone?: string | null;
  departmentId?: string | null;
  managerEmployeeId?: string | null;
  userId?: string | null;
  designation: string;
  workLocation?: string | null;
  skills: string[];
  availability: AvailabilityStatus;
}

export interface TeamPayload {
  name: string;
  departmentId?: string | null;
  teamLeadEmployeeId?: string | null;
  description?: string | null;
  isActive?: boolean;
}

export interface AddTeamMemberPayload {
  employeeId: string;
  roleInTeam?: string | null;
  startDate: string;
  endDate?: string | null;
}

export const workforceApi = {
  async getCompany(): Promise<CompanyProfile> {
    const { data } = await apiClient.get<CompanyProfile>('/v1/company');
    return data;
  },

  async updateCompany(payload: UpdateCompanyPayload): Promise<CompanyProfile> {
    const { data } = await apiClient.put<CompanyProfile>('/v1/company', payload);
    return data;
  },

  async listDepartments(includeInactive = true): Promise<Department[]> {
    const { data } = await apiClient.get<Department[]>('/v1/departments', {
      params: { includeInactive },
    });
    return data;
  },

  async createDepartment(payload: DepartmentPayload): Promise<Department> {
    const { data } = await apiClient.post<Department>('/v1/departments', payload);
    return data;
  },

  async updateDepartment(id: string, payload: DepartmentPayload): Promise<Department> {
    const { data } = await apiClient.put<Department>(`/v1/departments/${id}`, payload);
    return data;
  },

  async updateDepartmentStatus(id: string, isActive: boolean): Promise<Department> {
    const { data } = await apiClient.patch<Department>(`/v1/departments/${id}/status`, {
      isActive,
    });
    return data;
  },

  async listEmployees(params: EmployeeQuery = {}): Promise<PagedResult<Employee>> {
    const { data } = await apiClient.get<PagedResult<Employee>>('/v1/employees', { params });
    return data;
  },

  async getHierarchy(): Promise<OrganizationHierarchy> {
    const { data } = await apiClient.get<OrganizationHierarchy>('/v1/employees/hierarchy');
    return data;
  },

  async syncAccounts(): Promise<SyncAccountsResult> {
    const { data } = await apiClient.post<SyncAccountsResult>('/v1/employees/sync-accounts');
    return data;
  },

  async createEmployee(payload: EmployeePayload): Promise<Employee> {
    const { data } = await apiClient.post<Employee>('/v1/employees', payload);
    return data;
  },

  async updateEmployee(id: string, payload: EmployeePayload): Promise<Employee> {
    const { data } = await apiClient.put<Employee>(`/v1/employees/${id}`, payload);
    return data;
  },

  async updateEmployeeStatus(
    id: string,
    isActive: boolean,
    availability: AvailabilityStatus = 'Available',
  ): Promise<Employee> {
    const { data } = await apiClient.patch<Employee>(`/v1/employees/${id}/status`, {
      isActive,
      availability,
    });
    return data;
  },

  async listTeams(includeInactive = false): Promise<Team[]> {
    const { data } = await apiClient.get<Team[]>('/v1/teams', {
      params: { includeInactive },
    });
    return data;
  },

  async createTeam(payload: TeamPayload): Promise<Team> {
    const { data } = await apiClient.post<Team>('/v1/teams', payload);
    return data;
  },

  async updateTeam(id: string, payload: TeamPayload): Promise<Team> {
    const { data } = await apiClient.put<Team>(`/v1/teams/${id}`, payload);
    return data;
  },

  async addTeamMember(
    teamId: string,
    payload: AddTeamMemberPayload,
  ): Promise<TeamMemberAssignmentResult> {
    const { data } = await apiClient.post<TeamMemberAssignmentResult>(
      `/v1/teams/${teamId}/members`,
      payload,
    );
    return data;
  },

  async endTeamMember(teamId: string, memberId: string, endDate: string): Promise<TeamMember> {
    const { data } = await apiClient.patch<TeamMember>(
      `/v1/teams/${teamId}/members/${memberId}/end`,
      { endDate },
    );
    return data;
  },

  async removeTeamMember(teamId: string, memberId: string): Promise<void> {
    await apiClient.delete(`/v1/teams/${teamId}/members/${memberId}`);
  },
};
