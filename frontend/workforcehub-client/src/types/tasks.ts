import type { PriorityLevel } from './projects';

export type WorkTaskStatus =
  | 'Pending'
  | 'InProgress'
  | 'OnHold'
  | 'InReview'
  | 'Completed'
  | 'Rejected';

export interface WorkTask {
  id: string;
  companyId: string;
  projectId: string;
  projectCode: string;
  projectName: string;
  departmentId: string | null;
  departmentName: string | null;
  workListId?: string | null;
  workListName?: string | null;
  assignedToEmployeeId: string | null;
  assignedToName: string | null;
  createdByUserId: string | null;
  title: string;
  description: string | null;
  status: WorkTaskStatus;
  priority: PriorityLevel;
  dueDate: string | null;
  isOverdue: boolean;
  rejectionReason: string | null;
  allowedNextStatuses: WorkTaskStatus[];
  createdAtUtc: string;
  updatedAtUtc: string;
  createdByName?: string | null;
  holdReason?: string | null;
  isVerified?: boolean;
  verifiedByUserId?: string | null;
  verifiedByName?: string | null;
  verifiedAtUtc?: string | null;
  verificationNote?: string | null;
}

export interface WorkList {
  id: string;
  companyId: string;
  projectId: string;
  projectCode: string;
  projectName: string;
  departmentName: string | null;
  name: string;
  description: string | null;
  taskCount: number;
  completedTaskCount: number;
  progressPercent: number;
  createdAtUtc: string;
  updatedAtUtc: string;
}
