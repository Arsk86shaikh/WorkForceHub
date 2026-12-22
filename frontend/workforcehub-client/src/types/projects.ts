export type ClientStatus = 'Active' | 'Inactive';

export type ProjectStatus =
  | 'Planning'
  | 'Active'
  | 'OnHold'
  | 'Completed'
  | 'Cancelled'
  | 'Archived';

export type PriorityLevel = 'Low' | 'Medium' | 'High' | 'Critical';

export type ProjectMemberRole =
  | 'Manager'
  | 'Lead'
  | 'Engineer'
  | 'Supervisor'
  | 'Member'
  | 'Observer';

export type MilestoneStatus = 'Pending' | 'InProgress' | 'Completed' | 'Cancelled';

export interface ClientUser {
  id: string;
  clientId: string;
  userId: string;
  fullName: string;
  email: string;
  isActive: boolean;
  createdAtUtc: string;
}

export interface Client {
  id: string;
  companyId: string;
  name: string;
  contactName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  notes: string | null;
  status: ClientStatus;
  projectCount: number;
  linkedUsers: ClientUser[];
  updatedAtUtc: string;
}

export interface ProjectSummary {
  id: string;
  companyId: string;
  projectCode: string;
  name: string;
  description: string | null;
  location: string | null;
  clientId: string | null;
  clientName: string | null;
  departmentId: string | null;
  departmentName: string | null;
  managerEmployeeId: string | null;
  managerName: string | null;
  startDate: string | null;
  endDate: string | null;
  status: ProjectStatus;
  priority: PriorityLevel;
  budget: number | null;
  allowedNextStatuses: ProjectStatus[];
  progressPercent: number;
  activeMemberCount: number;
  milestoneCount: number;
  completedMilestoneCount: number;
  taskCount?: number;
  completedTaskCount?: number;
  updatedAtUtc: string;
}

export interface ProjectMember {
  id: string;
  projectId: string;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  designation: string;
  projectRole: ProjectMemberRole;
  joinedAtUtc: string;
  leftAtUtc: string | null;
  isActive: boolean;
}

export interface Milestone {
  id: string;
  projectId: string;
  name: string;
  description: string | null;
  dueDate: string | null;
  status: MilestoneStatus;
  completedAtUtc: string | null;
  clientApproved: boolean;
  clientFeedback: string | null;
  clientReviewedAtUtc: string | null;
  updatedAtUtc: string;
}

export interface ProjectDetail {
  summary: ProjectSummary;
  members: ProjectMember[];
  milestones: Milestone[];
}
