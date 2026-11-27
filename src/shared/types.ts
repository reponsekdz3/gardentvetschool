export type UserRole =
  | 'representer'
  | 'adviser'
  | 'dos'
  | 'dod'
  | 'teacher'
  | 'parent'
  | 'student'
  | 'accountant'
  | 'canteen'
  | 'patron'
  | 'matron';

export const ALL_USER_ROLES: UserRole[] = [
  'representer',
  'adviser',
  'dos',
  'dod',
  'teacher',
  'parent',
  'student',
  'accountant',
  'canteen',
  'patron',
  'matron',
];

export type TradeName =
  | 'Software Development'
  | 'Building and Construction'
  | 'Automobile Technology';

export const SCHOOL_TRADES: TradeName[] = [
  'Software Development',
  'Building and Construction',
  'Automobile Technology',
];

export type AccountStatus = 'active' | 'suspended' | 'inactive';
export type Gender = 'Male' | 'Female' | 'Unspecified';

export interface UserAccountRecord {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  phoneNumber: string;
  accountStatus: AccountStatus;
  avatarUrl?: string;
  lastLoginAt: string | null;
  studentId?: string;
  parentId?: string;
  isClassTeacher?: boolean;
  assignedClassIds?: string[];
  assignedModuleIds?: string[];
  createdAt: string;
}

export interface UserAccountWithSecret extends UserAccountRecord {
  passwordHash: string;
  passwordSalt: string;
}

export interface ParentRecord {
  id: string;
  fullName: string;
  phoneNumber: string;
  secondaryPhone: string;
  email: string;
  relationship: string;
  nationalId: string;
  homeDistrict: string;
  homeSector: string;
  homeCell: string;
  homeVillage: string;
  hasPortalCredentials: boolean;
  createdAt: string;
}

export interface ParentWithSecretRecord extends ParentRecord {
  passcodeHash: string;
  passcodeSalt: string;
}

export type FeeStatus = 'cleared' | 'partial' | 'owing' | 'exempted';
export type CampusStatus = 'on_campus' | 'off_campus' | 'overdue';
export type StudentLifecycleStatus = 'active' | 'graduated' | 'transferred' | 'archived';

export interface StudentRecord {
  id: string;
  admissionNo: string; // Permanent unique registration number e.g. GTS-2026-0001
  fullName: string;
  gender: Gender;
  dateOfBirth: string;
  email: string;
  phoneNumber: string;
  trade: TradeName;
  levelName: string; // Level 3, Level 4, Level 5
  classId: string;
  className: string; // e.g. L5 SOD A
  academicYear: string;
  admissionDate: string;
  studentStatus: StudentLifecycleStatus;
  dormitory: string;
  parentId: string;
  conductScore: number;
  feePayable: number;
  feePaid: number;
  feeAdjustments: number;
  feeBalance: number;
  feeStatus: FeeStatus;
  campusStatus: CampusStatus;
  avatarUrl?: string;
  createdAt: string;
}

// Academic Structure (Section 5.3)
export interface AcademicYearRecord {
  id: string;
  name: string; // e.g. 2026-2027
  isCurrent: boolean;
  status: 'active' | 'archived';
}

export interface AcademicTermRecord {
  id: string;
  academicYearId: string;
  name: string; // Term 1, Term 2, Term 3
  startDate: string;
  endDate: string;
  isCurrent: boolean;
}

export interface SchoolClassRecord {
  id: string;
  name: string; // e.g. L5 SOD A
  trade: TradeName;
  levelName: string;
  academicYear: string;
  classTeacherId: string | null;
  classTeacherName: string | null;
  roomName: string;
}

export interface ModuleRecord {
  id: string;
  code: string;
  name: string;
  trade: TradeName;
  levelName: string;
  classId: string;
  teacherId: string;
  teacherName: string;
  totalMarks: number; // e.g. 100 or 50
  weeklyPeriods: number;
}

// Assessment Configuration & Marks (Section 5.6, 5.7, 5.8)
export type AssessmentCategory = 'First Test' | 'Assignment' | 'Midterm Test';

export interface AssessmentConfigItem {
  id: string;
  moduleId: string;
  academicYear: string;
  termName: string;
  category: AssessmentCategory;
  title: string; // e.g. First Test 1, Assignment 2
  maxMarks: number;
  weightPercent: number; // e.g. 10, 20, 30
  deadline: string;
}

export interface MarkEntryRecord {
  id: string;
  studentId: string;
  moduleId: string;
  assessmentId: string;
  score: number;
  status: 'draft' | 'submitted' | 'approved' | 'published';
  enteredByUserId: string;
  enteredByName: string;
  updatedAt: string;
}

export interface MarkCorrectionRequest {
  id: string;
  markEntryId: string;
  studentId: string;
  moduleId: string;
  assessmentId: string;
  oldScore: number;
  requestedScore: number;
  reason: string;
  requestedByUserId: string;
  requestedByName: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewedByName: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

// Timetables (Section 5.4, 5.5)
export type Weekday = 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday';

export interface TimetableSlot {
  id: string;
  academicYear: string;
  termName: string;
  day: Weekday;
  periodIndex: number;
  timeRange: string; // e.g. 08:00 - 08:50
  classId: string;
  className: string;
  trade: TradeName;
  moduleId: string;
  moduleName: string;
  teacherId: string;
  teacherName: string;
  roomName: string;
  published: boolean;
}

export interface ExamTimetableSlot {
  id: string;
  examSessionName: string;
  academicYear: string;
  termName: string;
  examDate: string;
  sessionLabel: string; // Morning 08:30 - 11:00 | Afternoon 14:00 - 16:30
  classId: string;
  className: string;
  trade: TradeName;
  moduleId: string;
  moduleName: string;
  roomName: string;
  supervisorName: string;
  published: boolean;
}

export interface TimetableConflict {
  type: 'teacher' | 'classroom' | 'class' | 'exam_overlap' | 'resource';
  message: string;
}

// Attendance (Section 5.11, 6.3, 9.5, 9.6)
export type AttendanceMarkStatus = 'present' | 'absent' | 'unmarked';

export interface AttendanceRecord {
  id: string;
  date: string; // YYYY-MM-DD
  classId: string;
  studentId: string;
  status: 'present' | 'absent';
  markedByUserId: string;
  markedByName: string;
  submitted: boolean;
  correctionReason?: string;
  correctedByName?: string;
  updatedAt: string;
}

export interface ClassAttendanceSubmission {
  id: string;
  date: string;
  classId: string;
  submittedByUserId: string;
  submittedByName: string;
  submittedAt: string;
  presentCount: number;
  absentCount: number;
}

// Learning Materials, Assignments & Teacher Progress Reports (Section 9.8, 9.9, 9.10)
export interface LearningMaterialRecord {
  id: string;
  title: string;
  description: string;
  moduleId: string;
  classId: string;
  trade: TradeName;
  levelName: string;
  fileType: 'PDF' | 'DOCX' | 'PPTX' | 'IMAGE';
  fileName: string;
  fileUrl?: string;
  fileSizeLabel: string;
  topic: string;
  uploadedByName: string;
  createdAt: string;
}

export interface AssignmentRecord {
  id: string;
  title: string;
  instructions: string;
  moduleId: string;
  classId: string;
  assessmentId: string;
  deadline: string;
  attachmentName: string | null;
  createdByName: string;
  createdAt: string;
}

export interface AssignmentSubmissionRecord {
  id: string;
  assignmentId: string;
  studentId: string;
  studentName: string;
  submissionNote: string;
  fileName: string;
  fileUrl?: string;
  submittedAt: string;
  gradeScore: number | null;
  teacherFeedback: string | null;
}

export interface TeacherProgressReport {
  id: string;
  teacherId: string;
  teacherName: string;
  moduleId: string;
  classId: string;
  completedTopics: string;
  unfinishedTopics: string;
  challenges: string;
  dosFeedback: string | null;
  status: 'submitted' | 'reviewed';
  createdAt: string;
}

// National Exams & Academic Excellence (Section 5.9, 5.10)
export interface NationalExamCandidate {
  id: string;
  studentId: string;
  admissionNo: string;
  studentName: string;
  trade: TradeName;
  levelName: string;
  indexNumber: string;
  registrationStatus: 'registered' | 'pending_docs' | 'verified';
  readinessStatus: 'ready' | 'needs_support';
  academicYear: string;
}

export interface AcademicExcellencePublication {
  id: string;
  academicYear: string;
  termName: string;
  mode: 'top_10' | 'best_per_trade';
  entries: Array<{
    rank: number;
    studentId: string;
    studentName: string;
    trade: TradeName;
    levelName: string;
    averagePercent: number;
    achievementLabel: string;
    avatarUrl?: string;
  }>;
  approvedByName: string;
  publishedAt: string;
}

// Financial Management (Section 10)
export interface FeeStructureRecord {
  id: string;
  academicYear: string;
  termName: string;
  trade: TradeName;
  levelName: string;
  tuitionAmount: number;
  boardingAndMaterials: number;
  totalAmount: number;
}

export interface FeePaymentRecord {
  id: string;
  referenceNo: string; // e.g. PAY-2026-0001
  receiptNo: string; // e.g. RCT-2026-0001
  studentId: string;
  amount: number;
  paymentMethod: 'MTN MoMo' | 'Airtel Money' | 'Bank Transfer' | 'School Pay' | 'Cash';
  paymentDate: string;
  academicYear: string;
  termName: string;
  recordedByName: string;
  note: string;
  createdAt: string;
}

export interface FeeAdjustmentRecord {
  id: string;
  studentId: string;
  adjustmentType: 'discount' | 'exemption' | 'correction' | 'obligation_add';
  amount: number;
  reason: string;
  approvedByName: string;
  createdAt: string;
}

// Canteen Management (Section 11)
export interface CanteenProduct {
  id: string;
  name: string;
  category: 'Bakery & Snacks' | 'Beverages' | 'Hot Meals' | 'Stationery';
  unitPrice: number;
  stockQty: number;
  lowStockThreshold: number;
  active: boolean;
  updatedAt: string;
}

export interface CanteenSaleRecord {
  id: string;
  receiptNo: string;
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  totalAmount: number;
  buyerNote: string;
  soldByName: string;
  createdAt: string;
}

export interface CanteenStockMovement {
  id: string;
  productId: string;
  productName: string;
  movementType: 'restock' | 'sale' | 'damaged_expired';
  quantityDelta: number;
  note: string;
  recordedByName: string;
  createdAt: string;
}

// Exit Permissions, Discipline, Patron & Matron (Sections 6, 7, 8)
export type PermissionStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'checked_out'
  | 'returned';

export type PermissionCategory =
  | 'Medical'
  | 'Family Emergency'
  | 'Weekend Home'
  | 'Industrial Attachment'
  | 'Financial Clearance';

export interface PermissionRecord {
  id: string;
  passCode: string;
  studentId: string;
  category: PermissionCategory;
  destination: string;
  reason: string;
  departureAt: string;
  expectedReturnAt: string;
  actualReturnAt: string | null;
  status: PermissionStatus;
  reviewedByName: string | null;
  reviewedByRole: UserRole | null;
  patronNote: string | null;
  smsNotified: boolean;
  createdAt: string;
  reviewedAt: string | null;
}

export type DisciplineCategory =
  | 'Punctuality'
  | 'Uniform & Workshop PPE'
  | 'Classroom & Lab Conduct'
  | 'Dormitory Rules'
  | 'Unauthorized Exit'
  | 'Academic Integrity'
  | 'Commendation';

export type DisciplineSeverity = 'minor' | 'moderate' | 'major' | 'commendation';
export type CaseStatus = 'open' | 'under_review' | 'resolved' | 'closed';

export interface DisciplineRecord {
  id: string;
  studentId: string;
  title: string;
  category: DisciplineCategory;
  severity: DisciplineSeverity;
  pointsDelta: number;
  scoreBefore: number;
  scoreAfter: number;
  location: string;
  warningIssued: string;
  followUpRequired: string;
  caseStatus: CaseStatus;
  description: string;
  actionTaken: string;
  recordedByName: string;
  recordedByRole: UserRole;
  parentSmsSent: boolean;
  createdAt: string;
}

export interface WelfareRecord {
  id: string;
  studentId: string;
  category: 'Health / Illness' | 'Hygiene & Dormitory' | 'Counseling Support' | 'Material Assistance';
  title: string;
  description: string;
  intervention: string;
  followUpNote: string;
  status: 'open' | 'monitoring' | 'resolved';
  confidentialToWelfare: boolean;
  recordedByName: string;
  recordedByRole: UserRole;
  createdAt: string;
}

export interface PatronActivityRecord {
  id: string;
  activityType: 'Club' | 'Mentoring' | 'Competition' | 'Achievement';
  title: string;
  clubOrProgram: string;
  scheduleDate: string;
  studentIds: string[];
  outcomeOrNotes: string;
  recordedByName: string;
  createdAt: string;
}

// Parent Suggestions, Announcements, Website CMS, Notifications, Audit & SMS (Sections 2.9, 2.13, 13.8, 14, 15)
export type SuggestionStatus =
  | 'Submitted'
  | 'Under review'
  | 'In progress'
  | 'Responded'
  | 'Resolved'
  | 'Closed';

export interface ParentSuggestionRecord {
  id: string;
  parentId: string;
  parentName: string;
  category: 'Academics' | 'Discipline & Welfare' | 'School Fees' | 'Canteen & Boarding' | 'General Feedback';
  title: string;
  message: string;
  status: SuggestionStatus;
  managementResponse: string | null;
  respondedByName: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AnnouncementRecord {
  id: string;
  title: string;
  content: string;
  audience: 'all' | 'staff' | 'parents' | 'students' | 'public_website';
  category: 'Academic' | 'Administration' | 'Events' | 'Admissions';
  publishedToWebsite: boolean;
  approvedByName: string;
  createdAt: string;
}

export interface WebsiteContentState {
  schoolName: string;
  locationLabel: string;
  tagline: string;
  aboutSummary: string;
  historySummary: string;
  leadershipNote: string;
  admissionsInfo: string;
  contactEmail: string;
  contactPhone: string;
  galleryItems: Array<{
    id: string;
    title: string;
    caption: string;
    trade: TradeName | 'Campus';
    imageUrl: string;
  }>;
}

export interface NotificationRecord {
  id: string;
  targetRoles: UserRole[];
  targetUserId?: string;
  targetParentId?: string;
  targetStudentId?: string;
  title: string;
  message: string;
  category: 'academics' | 'attendance' | 'fees' | 'discipline' | 'welfare' | 'permissions' | 'suggestions' | 'system';
  isReadByIds: string[];
  createdAt: string;
}

export interface ActivityLogRecord {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  details: string;
  createdAt: string;
}

export type SmsEventType =
  | 'permission_approved'
  | 'permission_rejected'
  | 'student_returned'
  | 'discipline_alert'
  | 'attendance_absent'
  | 'fee_receipt'
  | 'manual_notice';

export interface SmsLogRecord {
  id: string;
  studentId: string | null;
  parentId: string | null;
  recipientPhone: string;
  recipientName: string;
  eventType: SmsEventType;
  message: string;
  provider: 'AfricasTalking';
  providerMessageId: string | null;
  deliveryStatus: 'sent' | 'queued_preview' | 'failed';
  cost: string | null;
  createdAt: string;
}

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  phoneNumber?: string;
  lastLoginAt?: string | null;
  tradeScope?: TradeName;
  studentId?: string;
  parentId?: string;
  isClassTeacher?: boolean;
  assignedClassIds?: string[];
  assignedModuleIds?: string[];
  avatarUrl?: string;
}

export interface SystemCapabilities {
  storageBackend: 'supabase' | 'local_store';
  supabaseConfigured: boolean;
  africasTalkingConfigured: boolean;
  africasTalkingMode: 'live' | 'sandbox' | 'preview';
}

export interface PublicWebsiteSnapshot {
  website: WebsiteContentState;
  announcements: AnnouncementRecord[];
  excellencePublications: AcademicExcellencePublication[];
  tradeStats: Array<{
    trade: TradeName;
    activeStudents: number;
    levels: string[];
  }>;
}

export interface SchoolSnapshot {
  users: UserAccountRecord[];
  parents: ParentRecord[];
  students: StudentRecord[];
  academicYears: AcademicYearRecord[];
  academicTerms: AcademicTermRecord[];
  classes: SchoolClassRecord[];
  modules: ModuleRecord[];
  assessments: AssessmentConfigItem[];
  marks: MarkEntryRecord[];
  markCorrections: MarkCorrectionRequest[];
  teachingTimetable: TimetableSlot[];
  examTimetable: ExamTimetableSlot[];
  attendanceRecords: AttendanceRecord[];
  attendanceSubmissions: ClassAttendanceSubmission[];
  learningMaterials: LearningMaterialRecord[];
  assignments: AssignmentRecord[];
  assignmentSubmissions: AssignmentSubmissionRecord[];
  teacherProgressReports: TeacherProgressReport[];
  nationalExamCandidates: NationalExamCandidate[];
  excellencePublications: AcademicExcellencePublication[];
  feeStructures: FeeStructureRecord[];
  feePayments: FeePaymentRecord[];
  feeAdjustments: FeeAdjustmentRecord[];
  canteenProducts: CanteenProduct[];
  canteenSales: CanteenSaleRecord[];
  canteenStockMovements: CanteenStockMovement[];
  permissions: PermissionRecord[];
  disciplineRecords: DisciplineRecord[];
  welfareRecords: WelfareRecord[];
  patronActivities: PatronActivityRecord[];
  parentSuggestions: ParentSuggestionRecord[];
  announcements: AnnouncementRecord[];
  website: WebsiteContentState;
  notifications: NotificationRecord[];
  activityLogs: ActivityLogRecord[];
  smsLogs: SmsLogRecord[];
  capabilities: SystemCapabilities;
}
