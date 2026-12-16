export interface WorkspaceOption {
  id: string;
  name: string;
  code: string;
  timezone: string;
  currency: string;
}

export type ProjectStatus = 'Active' | 'Planning' | 'On Hold' | 'Completed';
export type PriorityLevel = 'Critical' | 'High' | 'Medium' | 'Low';
export type KanbanStatus = 'Pending' | 'In Progress' | 'Review' | 'Completed';
export type AvailabilityStatus = 'On Site' | 'Available' | 'Assigned' | 'On Leave';

export interface ProjectMilestone {
  id: string;
  name: string;
  dueDate: string;
  status: 'Completed' | 'In Progress' | 'Upcoming';
}

export interface SampleProject {
  id: string;
  workspaceId: string;
  code: string;
  name: string;
  client: string;
  location: string;
  manager: string;
  status: ProjectStatus;
  priority: PriorityLevel;
  progress: number;
  startDate: string;
  endDate: string;
  budget: string;
  teamCount: number;
  description: string;
  milestones: ProjectMilestone[];
}

export interface SampleTask {
  id: string;
  code: string;
  projectCode: string;
  projectName: string;
  title: string;
  description: string;
  status: KanbanStatus;
  priority: PriorityLevel;
  assignee: string;
  assigneeRole: string;
  dueDate: string;
  isOverdue: boolean;
  subtasksDone: number;
  subtasksTotal: number;
  comments: { author: string; timestamp: string; text: string }[];
}

export interface SampleWorker {
  id: string;
  employeeCode: string;
  fullName: string;
  designation: string;
  department: string;
  team: string;
  reportingManager: string;
  availability: AvailabilityStatus;
  activeProject: string;
  skills: string[];
  email: string;
  phone: string;
}

export interface SampleTeam {
  id: string;
  name: string;
  department: string;
  lead: string;
  memberCount: number;
  assignedProject: string;
  assignmentWindow: string;
  utilizationPct: number;
}

export interface SampleAttendanceDay {
  day: string;
  present: number;
  onSite: number;
  onLeave: number;
}

export interface SampleAttendanceRecord {
  id: string;
  employeeName: string;
  employeeCode: string;
  site: string;
  checkIn: string;
  checkOut: string;
  duration: string;
  status: 'Checked In' | 'Completed' | 'Late';
}

export interface SampleLeaveRequest {
  id: string;
  employeeName: string;
  role: string;
  leaveType: 'Annual' | 'Sick' | 'Safety Off' | 'Emergency';
  dateRange: string;
  days: number;
  reason: string;
  status: 'Pending' | 'Approved' | 'Rejected';
}

export interface SampleExpense {
  id: string;
  projectCode: string;
  category: 'Materials' | 'Equipment Rental' | 'Subcontractor' | 'Safety Gear' | 'Logistics';
  vendor: string;
  date: string;
  amount: string;
  status: 'Approved' | 'Pending Review' | 'Reimbursed';
}

export interface SampleDocument {
  id: string;
  name: string;
  category: 'Blueprint' | 'Permit' | 'Inspection Report' | 'Safety Checklist';
  projectCode: string;
  uploadedBy: string;
  updatedAt: string;
  size: string;
  bucket: string;
}

export interface SampleNotification {
  id: string;
  title: string;
  detail: string;
  timeAgo: string;
  unread: boolean;
  category: 'task' | 'approval' | 'project' | 'security';
}

export const WORKSPACES: WorkspaceOption[] = [
  {
    id: 'ws-apex',
    name: 'Apex Civil & Structural Ltd.',
    code: 'APEX-IN',
    timezone: 'Asia/Kolkata (UTC+05:30)',
    currency: 'INR',
  },
  {
    id: 'ws-metro',
    name: 'Metro Corridor Infrastructure JV',
    code: 'MCJV-WEST',
    timezone: 'Asia/Kolkata (UTC+05:30)',
    currency: 'INR',
  },
];

export const SAMPLE_PROJECTS: SampleProject[] = [
  {
    id: 'prj-1',
    workspaceId: 'ws-apex',
    code: 'PRJ-2026-014',
    name: 'Harbour Bridge North Approach',
    client: 'State Maritime Authority',
    location: 'Nhava Sheva Sector 4',
    manager: 'Rohan Kulkarni',
    status: 'Active',
    priority: 'Critical',
    progress: 68,
    startDate: '2026-04-01',
    endDate: '2027-02-28',
    budget: '$4.80M',
    teamCount: 38,
    description:
      'Reinforced concrete approach viaduct, pile foundations, and seismic bearing installation across 1.4 km coastal corridor.',
    milestones: [
      { id: 'm1', name: 'Piling & Pile Cap Pour (Piers 01–08)', dueDate: '2026-09-15', status: 'Completed' },
      { id: 'm2', name: 'Precast Segment Erection Span 1–4', dueDate: '2026-12-22', status: 'In Progress' },
      { id: 'm3', name: 'Deck Waterproofing & Expansion Joints', dueDate: '2027-01-30', status: 'Upcoming' },
    ],
  },
  {
    id: 'prj-2',
    workspaceId: 'ws-apex',
    code: 'PRJ-2026-019',
    name: 'Riverside 132kV Substation Phase 2',
    client: 'GridLink Power Corp',
    location: 'Thane Industrial Belt',
    manager: 'Meera Nair',
    status: 'Active',
    priority: 'High',
    progress: 52,
    startDate: '2026-06-10',
    endDate: '2027-03-15',
    budget: '$2.45M',
    teamCount: 24,
    description:
      'Control building civil works, transformer plinths, earthing grid, and high-voltage switchgear bay civil package.',
    milestones: [
      { id: 'm4', name: 'Transformer Foundation Curing', dueDate: '2026-11-10', status: 'Completed' },
      { id: 'm5', name: 'Cable Trench & GIS Hall Slab', dueDate: '2026-12-28', status: 'In Progress' },
      { id: 'm6', name: 'Pre-Commissioning Civil Handover', dueDate: '2027-02-18', status: 'Upcoming' },
    ],
  },
  {
    id: 'prj-3',
    workspaceId: 'ws-apex',
    code: 'PRJ-2026-022',
    name: 'Crestview Commercial Tower Core',
    client: 'Crestview Holdings',
    location: 'BKC Plot G-19',
    manager: 'Rohan Kulkarni',
    status: 'Active',
    priority: 'High',
    progress: 34,
    startDate: '2026-08-18',
    endDate: '2027-09-30',
    budget: '$6.10M',
    teamCount: 44,
    description:
      '22-storey steel-composite structural core, basement diaphragm wall shoring, and MEP riser shafts.',
    milestones: [
      { id: 'm7', name: 'Diaphragm Wall & Dewatering', dueDate: '2026-10-30', status: 'Completed' },
      { id: 'm8', name: 'Level 06 Post-Tensioned Slab', dueDate: '2027-01-08', status: 'In Progress' },
    ],
  },
  {
    id: 'prj-4',
    workspaceId: 'ws-apex',
    code: 'PRJ-2026-025',
    name: 'Westport Cold Storage Warehouse',
    client: 'Meridian Logistics',
    location: 'Uran Freight Park',
    manager: 'Vikram Joshi',
    status: 'Planning',
    priority: 'Medium',
    progress: 12,
    startDate: '2026-12-20',
    endDate: '2027-08-15',
    budget: '$1.95M',
    teamCount: 14,
    description:
      'Insulated steel portal frame facility, laser-screeded industrial flooring, and loading dock levellers.',
    milestones: [
      { id: 'm9', name: 'Geotechnical Soil Bore Verification', dueDate: '2026-12-29', status: 'In Progress' },
      { id: 'm10', name: 'Steel Fabrication Shop Drawings', dueDate: '2027-01-20', status: 'Upcoming' },
    ],
  },
  {
    id: 'prj-5',
    workspaceId: 'ws-apex',
    code: 'PRJ-2026-008',
    name: 'Eastgate Logistics Hub Apron',
    client: 'Eastgate Cargo Ltd',
    location: 'Panvel Yard 2',
    manager: 'Meera Nair',
    status: 'Completed',
    priority: 'Low',
    progress: 100,
    startDate: '2026-01-12',
    endDate: '2026-11-18',
    budget: '$1.40M',
    teamCount: 18,
    description:
      'Heavy-duty concrete freight yard paving, stormwater drainage channels, and perimeter high-mast lighting.',
    milestones: [
      { id: 'm11', name: 'Final QA Core Compression Sign-Off', dueDate: '2026-11-15', status: 'Completed' },
    ],
  },
  {
    id: 'prj-6',
    workspaceId: 'ws-apex',
    code: 'PRJ-2026-017',
    name: 'Midtown Stormwater Pumping Station',
    client: 'Municipal Water Board',
    location: 'Kurla East Basin',
    manager: 'Vikram Joshi',
    status: 'On Hold',
    priority: 'Medium',
    progress: 41,
    startDate: '2026-05-05',
    endDate: '2027-04-10',
    budget: '$2.10M',
    teamCount: 16,
    description:
      'Subsurface pump sump excavation and discharge culvert awaiting utility line relocation clearance.',
    milestones: [
      { id: 'm12', name: 'Utility Diversion Permit Clearance', dueDate: '2027-01-05', status: 'In Progress' },
    ],
  },
];

export const SAMPLE_TASKS: SampleTask[] = [
  {
    id: 'tsk-101',
    code: 'TSK-412',
    projectCode: 'PRJ-2026-014',
    projectName: 'Harbour Bridge North Approach',
    title: 'Pier 07 post-tension duct grouting inspection',
    description:
      'Verify duct pressure test logs and cementitious grout mix viscosity before structural sign-off.',
    status: 'Pending',
    priority: 'Critical',
    assignee: 'Imran Qureshi',
    assigneeRole: 'Supervisor',
    dueDate: '2026-12-18',
    isOverdue: false,
    subtasksDone: 1,
    subtasksTotal: 4,
    comments: [
      { author: 'Rohan Kulkarni', timestamp: '2h ago', text: 'Grout pump calibration sheet uploaded to Documents.' },
    ],
  },
  {
    id: 'tsk-102',
    code: 'TSK-415',
    projectCode: 'PRJ-2026-022',
    projectName: 'Crestview Commercial Tower Core',
    title: 'Tower crane anchor bolt torque verification',
    description:
      'Complete calibrated hydraulic wrench verification on mast base sections and attach signed checklist.',
    status: 'Pending',
    priority: 'High',
    assignee: 'Sandeep Patil',
    assigneeRole: 'Worker',
    dueDate: '2026-12-15',
    isOverdue: true,
    subtasksDone: 0,
    subtasksTotal: 3,
    comments: [],
  },
  {
    id: 'tsk-103',
    code: 'TSK-409',
    projectCode: 'PRJ-2026-019',
    projectName: 'Riverside 132kV Substation Phase 2',
    title: 'GIS hall slab rebar spacing & cover check',
    description:
      'Inspect top/bottom reinforcement mesh spacing and 40mm concrete cover blocks prior to pour.',
    status: 'In Progress',
    priority: 'High',
    assignee: 'Ananya Deshpande',
    assigneeRole: 'Supervisor',
    dueDate: '2026-12-19',
    isOverdue: false,
    subtasksDone: 3,
    subtasksTotal: 5,
    comments: [
      { author: 'Ananya Deshpande', timestamp: '4h ago', text: 'Grid B3–B7 cleared; awaiting MEP sleeve check.' },
    ],
  },
  {
    id: 'tsk-104',
    code: 'TSK-410',
    projectCode: 'PRJ-2026-014',
    projectName: 'Harbour Bridge North Approach',
    title: 'Segment crane rigging & wind-speed safety check',
    description:
      'Daily pre-lift wire rope inspection and anemometer threshold check before Span 3 erection.',
    status: 'In Progress',
    priority: 'Critical',
    assignee: 'Deepak Verma',
    assigneeRole: 'Worker',
    dueDate: '2026-12-17',
    isOverdue: false,
    subtasksDone: 2,
    subtasksTotal: 3,
    comments: [],
  },
  {
    id: 'tsk-105',
    code: 'TSK-404',
    projectCode: 'PRJ-2026-019',
    projectName: 'Riverside 132kV Substation Phase 2',
    title: 'Earthing copper strip continuity test report',
    description:
      'Submit earth resistance pit test readings (< 1.0 Ohm target) for Project Manager approval.',
    status: 'Review',
    priority: 'Medium',
    assignee: 'Karan Malhotra',
    assigneeRole: 'Worker',
    dueDate: '2026-12-20',
    isOverdue: false,
    subtasksDone: 4,
    subtasksTotal: 4,
    comments: [
      { author: 'Karan Malhotra', timestamp: 'Yesterday', text: 'All 12 pits measured between 0.62 and 0.84 Ohm.' },
    ],
  },
  {
    id: 'tsk-106',
    code: 'TSK-406',
    projectCode: 'PRJ-2026-022',
    projectName: 'Crestview Commercial Tower Core',
    title: 'M40 concrete cube 28-day compression log',
    description:
      'Attach accredited lab cube test PDF for Level 04 core walls for manager review.',
    status: 'Review',
    priority: 'High',
    assignee: 'Priya Nair',
    assigneeRole: 'Supervisor',
    dueDate: '2026-12-18',
    isOverdue: false,
    subtasksDone: 2,
    subtasksTotal: 2,
    comments: [],
  },
  {
    id: 'tsk-107',
    code: 'TSK-398',
    projectCode: 'PRJ-2026-008',
    projectName: 'Eastgate Logistics Hub Apron',
    title: 'Final expansion joint sealant sign-off',
    description:
      'Completed joint sealing across loading bays 1–10 and handed over inspection dossier.',
    status: 'Completed',
    priority: 'Low',
    assignee: 'Deepak Verma',
    assigneeRole: 'Worker',
    dueDate: '2026-12-10',
    isOverdue: false,
    subtasksDone: 3,
    subtasksTotal: 3,
    comments: [],
  },
  {
    id: 'tsk-108',
    code: 'TSK-401',
    projectCode: 'PRJ-2026-014',
    projectName: 'Harbour Bridge North Approach',
    title: 'Pier 05 elastomeric bearing pad seating check',
    description:
      'Level survey tolerance confirmed within +/- 1.5 mm across all four bearing pedestals.',
    status: 'Completed',
    priority: 'Medium',
    assignee: 'Imran Qureshi',
    assigneeRole: 'Supervisor',
    dueDate: '2026-12-12',
    isOverdue: false,
    subtasksDone: 4,
    subtasksTotal: 4,
    comments: [],
  },
];

export const SAMPLE_WORKERS: SampleWorker[] = [
  {
    id: 'emp-1',
    employeeCode: 'WFH-101',
    fullName: 'Rohan Kulkarni',
    designation: 'Senior Project Manager',
    department: 'Civil & Structural',
    team: 'Bridge & Viaduct Delivery',
    reportingManager: 'Operations Director',
    availability: 'Assigned',
    activeProject: 'PRJ-2026-014 Harbour Bridge',
    skills: ['Bridge Erection', 'FIDIC Contracts', 'Budget Control'],
    email: 'rohan.kulkarni@apex-civil.local',
    phone: '+91 98201 44102',
  },
  {
    id: 'emp-2',
    employeeCode: 'WFH-104',
    fullName: 'Meera Nair',
    designation: 'Project Manager — Power',
    department: 'MEP & Substations',
    team: 'Substation Engineering',
    reportingManager: 'Operations Director',
    availability: 'Assigned',
    activeProject: 'PRJ-2026-019 Riverside Substation',
    skills: ['132kV Civil', 'QA/QC Audits', 'MS Project'],
    email: 'meera.nair@apex-civil.local',
    phone: '+91 98201 44109',
  },
  {
    id: 'emp-3',
    employeeCode: 'WFH-112',
    fullName: 'Imran Qureshi',
    designation: 'Site Supervisor — Structures',
    department: 'Civil & Structural',
    team: 'Viaduct Rigging Crew A',
    reportingManager: 'Rohan Kulkarni',
    availability: 'On Site',
    activeProject: 'PRJ-2026-014 Harbour Bridge',
    skills: ['Post-Tensioning', 'Heavy Rigging', 'OSHA Safety'],
    email: 'imran.qureshi@apex-civil.local',
    phone: '+91 98201 44118',
  },
  {
    id: 'emp-4',
    employeeCode: 'WFH-118',
    fullName: 'Ananya Deshpande',
    designation: 'Field QA Supervisor',
    department: 'Quality & Safety',
    team: 'Substation Engineering',
    reportingManager: 'Meera Nair',
    availability: 'On Site',
    activeProject: 'PRJ-2026-019 Riverside Substation',
    skills: ['Rebar Inspection', 'Concrete Mix QA', 'NDT Testing'],
    email: 'ananya.d@apex-civil.local',
    phone: '+91 98201 44125',
  },
  {
    id: 'emp-5',
    employeeCode: 'WFH-126',
    fullName: 'Sandeep Patil',
    designation: 'Lead Steel Erector',
    department: 'Structural Steel',
    team: 'Tower Core Crew B',
    reportingManager: 'Rohan Kulkarni',
    availability: 'On Site',
    activeProject: 'PRJ-2026-022 Crestview Tower',
    skills: ['Tower Crane Rigging', 'Torque Calibration', 'Welding 4G'],
    email: 'sandeep.patil@apex-civil.local',
    phone: '+91 98201 44134',
  },
  {
    id: 'emp-6',
    employeeCode: 'WFH-131',
    fullName: 'Karan Malhotra',
    designation: 'Electrical Field Technician',
    department: 'MEP & Substations',
    team: 'Substation Engineering',
    reportingManager: 'Meera Nair',
    availability: 'Available',
    activeProject: 'PRJ-2026-019 Riverside Substation',
    skills: ['Earthing Grids', 'Cable Termination', 'GIS Prep'],
    email: 'karan.m@apex-civil.local',
    phone: '+91 98201 44140',
  },
  {
    id: 'emp-7',
    employeeCode: 'WFH-137',
    fullName: 'Deepak Verma',
    designation: 'Heavy Equipment Rigger',
    department: 'Plant & Rigging',
    team: 'Viaduct Rigging Crew A',
    reportingManager: 'Imran Qureshi',
    availability: 'On Site',
    activeProject: 'PRJ-2026-014 Harbour Bridge',
    skills: ['Crane Signalling', 'Segment Lifting', 'Work-at-Height'],
    email: 'deepak.verma@apex-civil.local',
    phone: '+91 98201 44151',
  },
  {
    id: 'emp-8',
    employeeCode: 'WFH-142',
    fullName: 'Neha Chawla',
    designation: 'Quantity Surveyor',
    department: 'Commercial & Cost',
    team: 'Project Controls',
    reportingManager: 'Vikram Joshi',
    availability: 'On Leave',
    activeProject: 'PRJ-2026-025 Westport Warehouse',
    skills: ['BOQ Estimation', 'Vendor Billing', 'Cost Variance'],
    email: 'neha.chawla@apex-civil.local',
    phone: '+91 98201 44162',
  },
];

export const SAMPLE_TEAMS: SampleTeam[] = [
  {
    id: 'tm-1',
    name: 'Viaduct Rigging Crew A',
    department: 'Civil & Structural',
    lead: 'Imran Qureshi',
    memberCount: 14,
    assignedProject: 'PRJ-2026-014 Harbour Bridge North Approach',
    assignmentWindow: '2026-04-01 → 2027-01-31',
    utilizationPct: 92,
  },
  {
    id: 'tm-2',
    name: 'Substation Engineering',
    department: 'MEP & Substations',
    lead: 'Ananya Deshpande',
    memberCount: 11,
    assignedProject: 'PRJ-2026-019 Riverside 132kV Substation',
    assignmentWindow: '2026-06-10 → 2027-02-28',
    utilizationPct: 84,
  },
  {
    id: 'tm-3',
    name: 'Tower Core Crew B',
    department: 'Structural Steel',
    lead: 'Sandeep Patil',
    memberCount: 16,
    assignedProject: 'PRJ-2026-022 Crestview Commercial Tower',
    assignmentWindow: '2026-08-18 → 2027-06-30',
    utilizationPct: 88,
  },
  {
    id: 'tm-4',
    name: 'Project Controls & Geotech',
    department: 'Commercial & Cost',
    lead: 'Vikram Joshi',
    memberCount: 7,
    assignedProject: 'PRJ-2026-025 Westport Cold Storage',
    assignmentWindow: '2026-12-01 → 2027-04-15',
    utilizationPct: 64,
  },
];

export const ATTENDANCE_ANALYTICS: SampleAttendanceDay[] = [
  { day: 'Mon', present: 42, onSite: 86, onLeave: 4 },
  { day: 'Tue', present: 45, onSite: 84, onLeave: 3 },
  { day: 'Wed', present: 40, onSite: 89, onLeave: 3 },
  { day: 'Thu', present: 44, onSite: 85, onLeave: 3 },
  { day: 'Fri', present: 41, onSite: 82, onLeave: 6 },
  { day: 'Sat', present: 29, onSite: 74, onLeave: 8 },
];

export const SAMPLE_ATTENDANCE_LOGS: SampleAttendanceRecord[] = [
  {
    id: 'att-1',
    employeeName: 'Imran Qureshi',
    employeeCode: 'WFH-112',
    site: 'Nhava Sheva Sector 4',
    checkIn: '07:54 AM',
    checkOut: 'Active shift',
    duration: '8h 11m',
    status: 'Checked In',
  },
  {
    id: 'att-2',
    employeeName: 'Ananya Deshpande',
    employeeCode: 'WFH-118',
    site: 'Thane Industrial Belt',
    checkIn: '08:02 AM',
    checkOut: 'Active shift',
    duration: '8h 03m',
    status: 'Checked In',
  },
  {
    id: 'att-3',
    employeeName: 'Sandeep Patil',
    employeeCode: 'WFH-126',
    site: 'BKC Plot G-19',
    checkIn: '08:38 AM',
    checkOut: 'Active shift',
    duration: '7h 27m',
    status: 'Late',
  },
  {
    id: 'att-4',
    employeeName: 'Karan Malhotra',
    employeeCode: 'WFH-131',
    site: 'Thane Industrial Belt',
    checkIn: '07:45 AM',
    checkOut: '04:15 PM',
    duration: '8h 30m',
    status: 'Completed',
  },
];

export const SAMPLE_LEAVES: SampleLeaveRequest[] = [
  {
    id: 'lv-1',
    employeeName: 'Neha Chawla',
    role: 'Quantity Surveyor',
    leaveType: 'Annual',
    dateRange: 'Dec 15 – Dec 17, 2026',
    days: 3,
    reason: 'Family travel planned post-BOQ submission',
    status: 'Approved',
  },
  {
    id: 'lv-2',
    employeeName: 'Deepak Verma',
    role: 'Heavy Equipment Rigger',
    leaveType: 'Safety Off',
    dateRange: 'Dec 21 – Dec 22, 2026',
    days: 2,
    reason: 'Mandatory rest rotation following continuous crane shift',
    status: 'Pending',
  },
  {
    id: 'lv-3',
    employeeName: 'Karan Malhotra',
    role: 'Electrical Field Technician',
    leaveType: 'Sick',
    dateRange: 'Dec 24, 2026',
    days: 1,
    reason: 'Dental follow-up appointment',
    status: 'Pending',
  },
];

export const SAMPLE_EXPENSES: SampleExpense[] = [
  {
    id: 'exp-1',
    projectCode: 'PRJ-2026-014',
    category: 'Equipment Rental',
    vendor: 'Surya Heavy Cranes Pvt Ltd',
    date: '2026-12-14',
    amount: '$18,400',
    status: 'Approved',
  },
  {
    id: 'exp-2',
    projectCode: 'PRJ-2026-019',
    category: 'Materials',
    vendor: 'Konkan Copper & Earthing Co.',
    date: '2026-12-15',
    amount: '$6,250',
    status: 'Pending Review',
  },
  {
    id: 'exp-3',
    projectCode: 'PRJ-2026-022',
    category: 'Safety Gear',
    vendor: 'SafeWork Industrial PPE',
    date: '2026-12-12',
    amount: '$2,180',
    status: 'Reimbursed',
  },
];

export const SAMPLE_DOCUMENTS: SampleDocument[] = [
  {
    id: 'doc-1',
    name: 'PRJ-014_Span3_Precast_Erection_Method.pdf',
    category: 'Blueprint',
    projectCode: 'PRJ-2026-014',
    uploadedBy: 'Rohan Kulkarni',
    updatedAt: '2026-12-14',
    size: '4.8 MB',
    bucket: 'workforce-documents (private)',
  },
  {
    id: 'doc-2',
    name: 'Riverside_132kV_Earthing_Test_Log_Rev2.xlsx',
    category: 'Inspection Report',
    projectCode: 'PRJ-2026-019',
    uploadedBy: 'Ananya Deshpande',
    updatedAt: '2026-12-15',
    size: '840 KB',
    bucket: 'workforce-documents (private)',
  },
  {
    id: 'doc-3',
    name: 'Crestview_TowerCrane_Permit_Renewal.pdf',
    category: 'Permit',
    projectCode: 'PRJ-2026-022',
    uploadedBy: 'Sandeep Patil',
    updatedAt: '2026-12-11',
    size: '1.3 MB',
    bucket: 'workforce-documents (private)',
  },
];

export const INITIAL_NOTIFICATIONS: SampleNotification[] = [
  {
    id: 'notif-1',
    title: 'Task TSK-404 awaiting PM review',
    detail: 'Earthing copper strip continuity report submitted for PRJ-2026-019.',
    timeAgo: '18m ago',
    unread: true,
    category: 'approval',
  },
  {
    id: 'notif-2',
    title: 'Overdue task alert: TSK-415',
    detail: 'Tower crane anchor bolt torque verification passed due date (Dec 15).',
    timeAgo: '1h ago',
    unread: true,
    category: 'task',
  },
  {
    id: 'notif-3',
    title: 'Leave request submitted',
    detail: 'Deepak Verma requested 2 days Safety Off (Dec 21–22).',
    timeAgo: '3h ago',
    unread: false,
    category: 'project',
  },
];

export const TASK_COMPLETION_WEEKLY = [
  { week: 'W46', planned: 24, completed: 21 },
  { week: 'W47', planned: 28, completed: 25 },
  { week: 'W48', planned: 30, completed: 27 },
  { week: 'W49', planned: 26, completed: 24 },
  { week: 'W50', planned: 32, completed: 28 },
];

export const RECENT_ACTIVITY = [
  {
    id: 'act-1',
    actor: 'Ananya Deshpande',
    action: 'updated GIS hall rebar check to In Progress',
    target: 'PRJ-2026-019',
    time: '25 mins ago',
  },
  {
    id: 'act-2',
    actor: 'Karan Malhotra',
    action: 'submitted earthing continuity readings for review',
    target: 'TSK-404',
    time: '1 hour ago',
  },
  {
    id: 'act-3',
    actor: 'Rohan Kulkarni',
    action: 'uploaded Span 3 Precast Erection Method PDF',
    target: 'PRJ-2026-014',
    time: '3 hours ago',
  },
  {
    id: 'act-4',
    actor: 'System Auth',
    action: 'enforced ASP.NET Core Identity + SHA-256 token rotation',
    target: 'workforce schema',
    time: 'Today',
  },
];
