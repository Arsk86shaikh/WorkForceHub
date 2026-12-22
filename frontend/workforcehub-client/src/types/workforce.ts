export type EmploymentStatus = 'Active' | 'OnLeave' | 'Suspended' | 'Inactive';

export type AvailabilityStatus =
  | 'Available'
  | 'Assigned'
  | 'OnSite'
  | 'OnLeave'
  | 'Unavailable';

export interface CompanyProfile {
  id: string;
  name: string;
  registrationDetails: string | null;
  timezone: string;
  currency: string;
  primaryLocation: string | null;
  contactEmail: string | null;
  updatedAtUtc: string;
}

export interface Department {
  id: string;
  companyId: string;
  code: string;
  name: string;
  description: string | null;
  isActive: boolean;
  activeEmployeeCount: number;
  createdAtUtc: string;
  updatedAtUtc: string;
}

export interface Employee {
  id: string;
  companyId: string;
  userId: string | null;
  userRole: string | null;
  employeeCode: string;
  fullName: string;
  email: string;
  phone: string | null;
  departmentId: string | null;
  departmentName: string | null;
  managerEmployeeId: string | null;
  managerName: string | null;
  designation: string;
  workLocation: string | null;
  skills: string[];
  employmentStatus: EmploymentStatus;
  availability: AvailabilityStatus;
  activeTeamCount: number;
  hiredAtUtc: string;
  deactivatedAtUtc: string | null;
  updatedAtUtc: string;
}

export interface TeamMember {
  id: string;
  teamId: string;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  designation: string;
  availability: AvailabilityStatus;
  roleInTeam: string;
  startDate: string;
  endDate: string | null;
  isActive: boolean;
}

export interface Team {
  id: string;
  companyId: string;
  name: string;
  departmentId: string | null;
  departmentName: string | null;
  teamLeadEmployeeId: string | null;
  teamLeadName: string | null;
  description: string | null;
  isActive: boolean;
  activeMemberCount: number;
  members: TeamMember[];
  updatedAtUtc: string;
}

export interface TeamMemberAssignmentResult {
  member: TeamMember;
  workloadWarning: string | null;
}

export interface AdminNode {
  userId: string;
  fullName: string;
  email: string;
}

export interface SupervisorTeamSummary {
  teamId: string;
  teamName: string;
  activeMemberCount: number;
}

export interface SupervisorSummary {
  employeeId: string;
  employeeCode: string;
  fullName: string;
  designation: string;
  userRole: string | null;
  reportingManagerEmployeeId: string | null;
  reportingManagerName: string | null;
  directReportsCount: number;
  teamMembersCount: number;
  totalEmployeesUnderSupervisor: number;
  teamsLed: SupervisorTeamSummary[];
  employeesUnderSupervisor: EmployeeBrief[];
}

export interface EmployeeBrief {
  id: string;
  employeeCode: string;
  fullName: string;
  designation: string;
  userRole: string | null;
  managerEmployeeId: string | null;
  managerName: string | null;
  availability: AvailabilityStatus;
  activeTeamCount: number;
}

export interface DepartmentHierarchy {
  departmentId: string | null;
  departmentCode: string;
  departmentName: string;
  totalEmployees: number;
  projectManagerCount: number;
  supervisorCount: number;
  teamCount: number;
  supervisors: SupervisorSummary[];
  employees: EmployeeBrief[];
}

export interface OrganizationHierarchy {
  admins: AdminNode[];
  totalActiveEmployees: number;
  totalProjectManagers: number;
  totalSupervisors: number;
  unassignedDepartmentEmployees: number;
  departments: DepartmentHierarchy[];
}

export interface SyncAccountsResult {
  createdCount: number;
  createdEmployees: Employee[];
}
