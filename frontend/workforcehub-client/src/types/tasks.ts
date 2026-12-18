import type { PriorityLevel } from './projects';

export type WorkTaskStatus =
  | 'Pending'
  | 'InProgress'
  | 'InReview'
  | 'Completed'
  | 'Rejected';

export interface WorkTask {
  id: string;
  companyId: string;
  projectId: string;
  projectCode: string;
  projectName: string;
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
}
