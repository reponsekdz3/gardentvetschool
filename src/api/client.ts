import type {
  AcademicExcellencePublication,
  AcademicTermRecord,
  AcademicYearRecord,
  AnnouncementRecord,
  AssessmentCategory,
  AssessmentConfigItem,
  AssignmentRecord,
  AssignmentSubmissionRecord,
  CanteenProduct,
  CanteenSaleRecord,
  CaseStatus,
  DisciplineCategory,
  DisciplineRecord,
  DisciplineSeverity,
  ExamTimetableSlot,
  FeeAdjustmentRecord,
  FeePaymentRecord,
  FeeStructureRecord,
  Gender,
  LearningMaterialRecord,
  MarkCorrectionRequest,
  ModuleRecord,
  NationalExamCandidate,
  ParentRecord,
  ParentSuggestionRecord,
  PatronActivityRecord,
  PermissionCategory,
  PermissionRecord,
  PublicWebsiteSnapshot,
  SchoolClassRecord,
  SchoolSnapshot,
  SessionUser,
  SmsLogRecord,
  StudentRecord,
  SuggestionStatus,
  TeacherProgressReport,
  TimetableConflict,
  TimetableSlot,
  TradeName,
  UserAccountRecord,
  UserRole,
  WebsiteContentState,
  Weekday,
  WelfareRecord,
} from '../shared/types';

let inMemoryToken: string | null = null;

export function getSessionToken(): string | null {
  return inMemoryToken;
}

export function clearSessionToken(): void {
  inMemoryToken = null;
}

async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (inMemoryToken) {
    headers.Authorization = `Bearer ${inMemoryToken}`;
  }

  const res = await fetch(url, { ...options, headers });
  const contentType = res.headers.get('content-type') || '';
  const body = contentType.includes('application/json')
    ? await res.json()
    : await res.text();

  if (!res.ok) {
    const msg =
      typeof body === 'object' && body && 'error' in body
        ? String((body as { error: string }).error)
        : `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return body as T;
}

// ---------- PUBLIC WEBSITE & AUTHENTICATION ----------

export async function fetchPublicWebsite(): Promise<PublicWebsiteSnapshot> {
  return apiFetch<PublicWebsiteSnapshot>('/api/public/website');
}

export async function emailStep(email: string): Promise<{ ok: boolean; email: string }> {
  return apiFetch('/api/auth/email-step', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export async function loginWithEmail(params: {
  email: string;
  password: string;
}): Promise<{ token: string; user: SessionUser }> {
  const data = await apiFetch<{ token: string; user: SessionUser }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(params),
  });
  inMemoryToken = data.token;
  return data;
}

export async function forgotPassword(
  email: string
): Promise<{ message: string; previewResetToken?: string }> {
  return apiFetch('/api/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export async function resetPassword(params: {
  token: string;
  newPassword: string;
}): Promise<{ ok: boolean; message: string }> {
  return apiFetch('/api/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function changePassword(params: {
  currentPassword: string;
  newPassword: string;
}): Promise<{ ok: boolean; message: string }> {
  return apiFetch('/api/auth/change-password', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function loginParentWithCredentials(params: {
  phoneNumber: string;
  passcode: string;
}): Promise<{ token: string; user: SessionUser }> {
  const data = await apiFetch<{ token: string; user: SessionUser }>(
    '/api/auth/parent-login',
    {
      method: 'POST',
      body: JSON.stringify(params),
    }
  );
  inMemoryToken = data.token;
  return data;
}

export async function switchRoleSession(params: {
  role: UserRole;
}): Promise<{ token: string; user: SessionUser }> {
  const data = await apiFetch<{ token: string; user: SessionUser }>('/api/auth/session', {
    method: 'POST',
    body: JSON.stringify(params),
  });
  inMemoryToken = data.token;
  return data;
}

export async function uploadFile(file: File): Promise<{
  fileUrl: string;
  fileName: string;
  fileSizeLabel: string;
}> {
  const contentBase64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read selected file.'));
    reader.readAsDataURL(file);
  });
  return apiFetch('/api/files/upload', {
    method: 'POST',
    body: JSON.stringify({
      fileName: file.name,
      contentBase64,
      mimeType: file.type,
    }),
  });
}

export async function updateProfile(payload: {
  fullName?: string;
  phoneNumber?: string;
  avatarUrl?: string;
}): Promise<{ user: SessionUser; token: string }> {
  const data = await apiFetch<{ user: SessionUser; token: string }>('/api/profile', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  if (data.token) inMemoryToken = data.token;
  return data;
}

export async function fetchSchoolSnapshot(): Promise<SchoolSnapshot> {
  return apiFetch<SchoolSnapshot>('/api/snapshot');
}

// ---------- USER LIFECYCLE & DIRECTORY ----------

export async function createUserAccount(payload: {
  email: string;
  fullName: string;
  role: UserRole;
  phoneNumber?: string;
  password: string;
  isClassTeacher?: boolean;
}): Promise<{ user: UserAccountRecord }> {
  return apiFetch('/api/users', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateUserAccountStatus(
  userId: string,
  payload: { accountStatus?: 'active' | 'suspended' | 'inactive'; role?: UserRole }
): Promise<{ user: UserAccountRecord }> {
  return apiFetch(`/api/users/${encodeURIComponent(userId)}/status`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function updateUserAccount(
  userId: string,
  payload: {
    fullName?: string;
    phoneNumber?: string;
    role?: UserRole;
    accountStatus?: 'active' | 'suspended' | 'inactive';
    isClassTeacher?: boolean;
    resetPassword?: string;
  }
): Promise<{ user: UserAccountRecord }> {
  return apiFetch(`/api/users/${encodeURIComponent(userId)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function registerParent(payload: {
  fullName: string;
  phoneNumber: string;
  secondaryPhone?: string;
  email?: string;
  relationship: string;
  nationalId: string;
  homeDistrict: string;
  homeSector: string;
  homeCell: string;
  homeVillage: string;
  passcode: string;
}): Promise<{ parent: ParentRecord }> {
  return apiFetch('/api/parents', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function registerStudentAndParent(payload: {
  fullName: string;
  gender: Gender;
  dateOfBirth: string;
  email?: string;
  phoneNumber?: string;
  trade: TradeName;
  levelName: string;
  classId?: string;
  dormitory: string;
  feeBalance: number;
  avatarUrl?: string;
  existingParentId?: string;
  parentName?: string;
  parentPhone?: string;
  secondaryPhone?: string;
  parentEmail?: string;
  relationship?: string;
  nationalId?: string;
  homeDistrict?: string;
  homeSector?: string;
  homeCell?: string;
  homeVillage?: string;
  parentPasscode?: string;
}): Promise<{ parent: ParentRecord | null; student: StudentRecord }> {
  return apiFetch('/api/students', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

// ---------- ACADEMICS, TIMETABLES & EXCELLENCE ----------

export async function createAcademicYear(payload: {
  name: string;
  isCurrent?: boolean;
}): Promise<{ academicYear: AcademicYearRecord }> {
  return apiFetch('/api/academics/years', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function createAcademicTerm(payload: {
  academicYearId?: string;
  name: string;
  startDate: string;
  endDate: string;
  isCurrent?: boolean;
}): Promise<{ term: AcademicTermRecord }> {
  return apiFetch('/api/academics/terms', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function activateAcademicTerm(termId: string): Promise<{ ok: boolean }> {
  return apiFetch(`/api/academics/terms/${encodeURIComponent(termId)}/activate`, {
    method: 'PATCH',
  });
}

export async function createSchoolClass(payload: {
  name: string;
  trade: TradeName;
  levelName: string;
  roomName: string;
  classTeacherId?: string;
}): Promise<{ schoolClass: SchoolClassRecord }> {
  return apiFetch('/api/academics/classes', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function createModule(payload: {
  code: string;
  name: string;
  classId: string;
  teacherId: string;
  totalMarks: number;
  weeklyPeriods: number;
}): Promise<{ module: ModuleRecord }> {
  return apiFetch('/api/academics/modules', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateModule(
  moduleId: string,
  payload: {
    name?: string;
    teacherId?: string;
    totalMarks?: number;
    weeklyPeriods?: number;
  }
): Promise<{ module: ModuleRecord }> {
  return apiFetch(`/api/academics/modules/${encodeURIComponent(moduleId)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function deleteModule(moduleId: string): Promise<{ ok: boolean }> {
  return apiFetch(`/api/academics/modules/${encodeURIComponent(moduleId)}`, {
    method: 'DELETE',
  });
}

export async function assignClassTeacher(
  classId: string,
  teacherId: string
): Promise<{ ok: boolean }> {
  return apiFetch(`/api/academics/classes/${encodeURIComponent(classId)}/teacher`, {
    method: 'PATCH',
    body: JSON.stringify({ teacherId }),
  });
}

export async function createAssessment(payload: {
  moduleId: string;
  category: AssessmentCategory;
  title: string;
  maxMarks: number;
  weightPercent: number;
  deadline: string;
}): Promise<{ assessment: AssessmentConfigItem }> {
  return apiFetch('/api/assessments', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function deleteAssessment(assessmentId: string): Promise<{ ok: boolean }> {
  return apiFetch(`/api/assessments/${encodeURIComponent(assessmentId)}`, {
    method: 'DELETE',
  });
}

export async function saveOrSubmitMarks(payload: {
  moduleId: string;
  assessmentId: string;
  entries: Array<{ studentId: string; score: number }>;
  submitToDos: boolean;
}): Promise<{ ok: boolean }> {
  return apiFetch('/api/marks', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function publishMarks(payload?: {
  classId?: string;
}): Promise<{ ok: boolean; publishedCount: number }> {
  return apiFetch('/api/marks/publish', {
    method: 'POST',
    body: JSON.stringify(payload ?? {}),
  });
}

export async function requestMarkCorrection(payload: {
  markEntryId: string;
  requestedScore: number;
  reason: string;
}): Promise<{ correction: MarkCorrectionRequest }> {
  return apiFetch('/api/marks/correction-request', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function decideMarkCorrection(
  correctionId: string,
  decision: 'approved' | 'rejected'
): Promise<{ ok: boolean }> {
  return apiFetch(`/api/marks/corrections/${encodeURIComponent(correctionId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ decision }),
  });
}

export async function generateTeachingTimetableApi(payload?: {
  dailyPeriods?: number;
  publish?: boolean;
  availableRooms?: string[];
  termName?: string;
}): Promise<{ slots: TimetableSlot[]; conflicts: TimetableConflict[] }> {
  return apiFetch('/api/timetables/teaching/generate', {
    method: 'POST',
    body: JSON.stringify(payload ?? {}),
  });
}

export async function updateTimetableSlot(
  slotId: string,
  payload: {
    day?: Weekday;
    periodIndex?: number;
    roomName?: string;
    published?: boolean;
  }
): Promise<{ slot: TimetableSlot }> {
  return apiFetch(`/api/timetables/teaching/${encodeURIComponent(slotId)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function generateExamTimetableApi(payload?: {
  examSessionName?: string;
  examDates?: string[];
  rooms?: string[];
  supervisors?: string[];
}): Promise<{ slots: ExamTimetableSlot[]; conflicts: TimetableConflict[] }> {
  return apiFetch('/api/timetables/exam/generate', {
    method: 'POST',
    body: JSON.stringify(payload ?? {}),
  });
}

export async function uploadLearningMaterial(payload: {
  title: string;
  description: string;
  moduleId: string;
  fileType: 'PDF' | 'DOCX' | 'PPTX' | 'IMAGE';
  fileName: string;
  fileUrl?: string;
  fileSizeLabel?: string;
  topic: string;
}): Promise<{ material: LearningMaterialRecord }> {
  return apiFetch('/api/materials', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateLearningMaterial(
  materialId: string,
  payload: { title?: string; description?: string; topic?: string }
): Promise<{ material: LearningMaterialRecord }> {
  return apiFetch(`/api/materials/${encodeURIComponent(materialId)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function deleteLearningMaterial(materialId: string): Promise<{ ok: boolean }> {
  return apiFetch(`/api/materials/${encodeURIComponent(materialId)}`, {
    method: 'DELETE',
  });
}

export async function createAssignment(payload: {
  title: string;
  instructions: string;
  moduleId: string;
  assessmentId?: string;
  deadline: string;
}): Promise<{ assignment: AssignmentRecord }> {
  return apiFetch('/api/assignments', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function submitAssignment(
  assignmentId: string,
  payload: { submissionNote: string; fileName: string; fileUrl?: string }
): Promise<{ submission: AssignmentSubmissionRecord }> {
  return apiFetch(`/api/assignments/${encodeURIComponent(assignmentId)}/submit`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function gradeAssignmentSubmission(
  submissionId: string,
  payload: { gradeScore: number; teacherFeedback: string; syncToMarks?: boolean }
): Promise<{ submission: AssignmentSubmissionRecord }> {
  return apiFetch(`/api/assignments/submissions/${encodeURIComponent(submissionId)}/grade`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function submitTeacherProgress(payload: {
  moduleId: string;
  completedTopics: string;
  unfinishedTopics: string;
  challenges: string;
}): Promise<{ report: TeacherProgressReport }> {
  return apiFetch('/api/teacher-progress', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function reviewTeacherProgress(
  reportId: string,
  dosFeedback: string
): Promise<{ report: TeacherProgressReport }> {
  return apiFetch(`/api/teacher-progress/${encodeURIComponent(reportId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ dosFeedback }),
  });
}

export async function registerNationalExamCandidate(payload: {
  studentId: string;
  indexNumber: string;
  readinessStatus: 'ready' | 'needs_support';
}): Promise<{ candidate: NationalExamCandidate }> {
  return apiFetch('/api/national-exams', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateNationalExamCandidate(
  candidateId: string,
  payload: {
    registrationStatus?: 'registered' | 'pending_docs' | 'verified';
    readinessStatus?: 'ready' | 'needs_support';
  }
): Promise<{ candidate: NationalExamCandidate }> {
  return apiFetch(`/api/national-exams/${encodeURIComponent(candidateId)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function publishExcellence(
  mode: 'top_10' | 'best_per_trade'
): Promise<{ publication: AcademicExcellencePublication }> {
  return apiFetch('/api/excellence/publish', {
    method: 'POST',
    body: JSON.stringify({ mode }),
  });
}

// ---------- ATTENDANCE ----------

export async function submitClassAttendance(payload: {
  classId: string;
  date: string;
  entries: Array<{ studentId: string; status: 'present' | 'absent' }>;
}): Promise<{ ok: boolean; presentCount: number; absentCount: number }> {
  return apiFetch('/api/attendance/submit', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function correctAttendanceRecord(
  recordId: string,
  payload: { status: 'present' | 'absent'; reason: string }
): Promise<{ ok: boolean }> {
  return apiFetch(`/api/attendance/${encodeURIComponent(recordId)}/correct`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

// ---------- FINANCE & CANTEEN ----------

export async function recordFeePayment(payload: {
  studentId: string;
  amount: number;
  paymentMethod: FeePaymentRecord['paymentMethod'];
  paymentDate: string;
  note: string;
}): Promise<{ payment: FeePaymentRecord; remainingBalance: number }> {
  return apiFetch('/api/finance/payments', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function recordFeeAdjustment(payload: {
  studentId: string;
  adjustmentType: FeeAdjustmentRecord['adjustmentType'];
  amount: number;
  reason: string;
}): Promise<{ adjustment: FeeAdjustmentRecord }> {
  return apiFetch('/api/finance/adjustments', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function createFeeStructure(payload: {
  academicYear: string;
  termName: string;
  trade: TradeName;
  levelName: string;
  tuitionAmount: number;
  boardingAndMaterials: number;
  applyToMatchingStudents?: boolean;
}): Promise<{ feeStructure: FeeStructureRecord; updatedStudentsCount: number }> {
  return apiFetch('/api/finance/fee-structures', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function createCanteenProduct(payload: {
  name: string;
  category: CanteenProduct['category'];
  unitPrice: number;
  stockQty: number;
  lowStockThreshold: number;
}): Promise<{ product: CanteenProduct }> {
  return apiFetch('/api/canteen/products', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateCanteenProduct(
  productId: string,
  payload: {
    name?: string;
    category?: CanteenProduct['category'];
    unitPrice?: number;
    lowStockThreshold?: number;
    active?: boolean;
  }
): Promise<{ product: CanteenProduct }> {
  return apiFetch(`/api/canteen/products/${encodeURIComponent(productId)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function adjustCanteenStock(payload: {
  productId: string;
  movementType: 'restock' | 'damaged_expired';
  quantity: number;
  note: string;
}): Promise<{ ok: boolean }> {
  return apiFetch('/api/canteen/stock', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function recordCanteenSale(payload: {
  productId: string;
  quantity: number;
  buyerNote?: string;
}): Promise<{ sale: CanteenSaleRecord }> {
  return apiFetch('/api/canteen/sales', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

// ---------- PERMISSIONS, DISCIPLINE, WELFARE & PATRON ----------

export async function submitPermissionRequest(payload: {
  studentId: string;
  category: PermissionCategory;
  destination: string;
  reason: string;
  departureAt: string;
  expectedReturnAt: string;
}): Promise<{ permission: PermissionRecord }> {
  return apiFetch('/api/permissions', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function decidePermission(
  permissionId: string,
  payload: { decision: 'approved' | 'rejected'; patronNote?: string }
): Promise<{ ok: boolean; smsLog: SmsLogRecord }> {
  return apiFetch(`/api/permissions/${encodeURIComponent(permissionId)}/decision`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function updateGateStatus(
  permissionId: string,
  action: 'check_out' | 'return'
): Promise<{ ok: boolean; smsLog: SmsLogRecord | null }> {
  return apiFetch(`/api/permissions/${encodeURIComponent(permissionId)}/gate`, {
    method: 'PATCH',
    body: JSON.stringify({ action }),
  });
}

export async function submitDisciplineRecord(payload: {
  studentId: string;
  title: string;
  category: DisciplineCategory;
  severity: DisciplineSeverity;
  pointsDelta: number;
  location?: string;
  warningIssued?: string;
  followUpRequired?: string;
  description: string;
  actionTaken: string;
}): Promise<{ disciplineRecord: DisciplineRecord; smsLog: SmsLogRecord }> {
  return apiFetch('/api/discipline', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateDisciplineCaseStatus(
  recordId: string,
  caseStatus: CaseStatus
): Promise<{ ok: boolean }> {
  return apiFetch(`/api/discipline/${encodeURIComponent(recordId)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ caseStatus }),
  });
}

export async function createWelfareRecord(payload: {
  studentId: string;
  category: WelfareRecord['category'];
  title: string;
  description: string;
  intervention: string;
  followUpNote?: string;
  confidentialToWelfare?: boolean;
}): Promise<{ welfareRecord: WelfareRecord }> {
  return apiFetch('/api/welfare', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateWelfareRecord(
  welfareId: string,
  payload: { status?: WelfareRecord['status']; followUpNote?: string }
): Promise<{ ok: boolean }> {
  return apiFetch(`/api/welfare/${encodeURIComponent(welfareId)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function createPatronActivity(payload: {
  activityType: PatronActivityRecord['activityType'];
  title: string;
  clubOrProgram: string;
  scheduleDate: string;
  studentIds?: string[];
  outcomeOrNotes: string;
}): Promise<{ activity: PatronActivityRecord }> {
  return apiFetch('/api/patron/activities', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updatePatronActivity(
  activityId: string,
  payload: {
    title?: string;
    clubOrProgram?: string;
    scheduleDate?: string;
    studentIds?: string[];
    outcomeOrNotes?: string;
  }
): Promise<{ activity: PatronActivityRecord }> {
  return apiFetch(`/api/patron/activities/${encodeURIComponent(activityId)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

// ---------- SUGGESTIONS, ANNOUNCEMENTS, WEBSITE CMS, NOTIFICATIONS & SMS ----------

export async function submitParentSuggestion(payload: {
  category: ParentSuggestionRecord['category'];
  title: string;
  message: string;
}): Promise<{ suggestion: ParentSuggestionRecord }> {
  return apiFetch('/api/suggestions', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function reviewParentSuggestion(
  suggestionId: string,
  payload: { status: SuggestionStatus; managementResponse?: string }
): Promise<{ ok: boolean }> {
  return apiFetch(`/api/suggestions/${encodeURIComponent(suggestionId)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function createAnnouncement(payload: {
  title: string;
  content: string;
  audience: AnnouncementRecord['audience'];
  category: AnnouncementRecord['category'];
  publishedToWebsite: boolean;
}): Promise<{ announcement: AnnouncementRecord }> {
  return apiFetch('/api/announcements', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateAnnouncement(
  announcementId: string,
  payload: {
    title?: string;
    content?: string;
    audience?: AnnouncementRecord['audience'];
    category?: AnnouncementRecord['category'];
    publishedToWebsite?: boolean;
  }
): Promise<{ announcement: AnnouncementRecord }> {
  return apiFetch(`/api/announcements/${encodeURIComponent(announcementId)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function deleteAnnouncement(announcementId: string): Promise<{ ok: boolean }> {
  return apiFetch(`/api/announcements/${encodeURIComponent(announcementId)}`, {
    method: 'DELETE',
  });
}

export async function updateWebsiteContent(
  payload: Partial<Omit<WebsiteContentState, 'galleryItems'>>
): Promise<{ website: WebsiteContentState }> {
  return apiFetch('/api/website', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function addWebsiteGalleryItem(payload: {
  title: string;
  caption: string;
  trade: TradeName | 'Campus';
  imageUrl: string;
}): Promise<{ item: WebsiteContentState['galleryItems'][number] }> {
  return apiFetch('/api/website/gallery', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function deleteWebsiteGalleryItem(itemId: string): Promise<{ ok: boolean }> {
  return apiFetch(`/api/website/gallery/${encodeURIComponent(itemId)}`, {
    method: 'DELETE',
  });
}

export async function downloadSystemBackup(): Promise<SchoolSnapshot> {
  return apiFetch<SchoolSnapshot>('/api/system/backup');
}

export async function markAllNotificationsRead(): Promise<{ ok: boolean }> {
  return apiFetch('/api/notifications/read', { method: 'PATCH' });
}

export async function sendManualParentSms(payload: {
  studentId: string;
  message: string;
}): Promise<{ smsLog: SmsLogRecord }> {
  return apiFetch('/api/sms/send', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchSchemaSql(): Promise<string> {
  return apiFetch<string>('/api/schema-sql');
}
