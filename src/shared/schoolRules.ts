import type {
  AcademicExcellencePublication,
  AssessmentConfigItem,
  AttendanceRecord,
  CanteenProduct,
  CanteenSaleRecord,
  ClassAttendanceSubmission,
  DisciplineRecord,
  ExamTimetableSlot,
  FeeAdjustmentRecord,
  FeePaymentRecord,
  FeeStatus,
  MarkEntryRecord,
  ModuleRecord,
  ParentRecord,
  PermissionRecord,
  SchoolClassRecord,
  StudentRecord,
  TimetableConflict,
  TimetableSlot,
  TradeName,
  UserRole,
  Weekday,
} from './types';
import { SCHOOL_TRADES } from './types';

export type SchoolAction =
  | 'view_overview_all'
  | 'manage_users'
  | 'manage_academic_structure'
  | 'configure_assessments'
  | 'enter_marks'
  | 'request_mark_correction'
  | 'approve_marks_and_publish'
  | 'generate_timetables'
  | 'record_attendance'
  | 'correct_attendance'
  | 'view_school_attendance'
  | 'manage_materials_assignments'
  | 'submit_assignment'
  | 'submit_teacher_progress'
  | 'manage_national_exams'
  | 'publish_excellence'
  | 'manage_fees_payments'
  | 'manage_canteen'
  | 'record_discipline'
  | 'update_discipline_case'
  | 'manage_welfare'
  | 'manage_patron_activities'
  | 'request_permission'
  | 'approve_permission'
  | 'mark_returned'
  | 'manage_directory'
  | 'submit_parent_suggestion'
  | 'review_parent_suggestion'
  | 'manage_announcements_website'
  | 'send_manual_sms'
  | 'view_activity_logs';

const ROLE_PERMISSIONS: Record<UserRole, SchoolAction[]> = {
  representer: [
    'view_overview_all',
    'manage_users',
    'view_school_attendance',
    'manage_directory',
    'review_parent_suggestion',
    'manage_announcements_website',
    'send_manual_sms',
    'view_activity_logs',
  ],
  adviser: [
    'view_overview_all',
    'manage_users',
    'view_school_attendance',
    'manage_directory',
    'review_parent_suggestion',
    'manage_announcements_website',
    'send_manual_sms',
    'view_activity_logs',
  ],
  dos: [
    'manage_academic_structure',
    'configure_assessments',
    'approve_marks_and_publish',
    'generate_timetables',
    'correct_attendance',
    'view_school_attendance',
    'manage_national_exams',
    'publish_excellence',
    'manage_directory',
    'review_parent_suggestion',
    'manage_announcements_website',
    'approve_permission',
    'send_manual_sms',
    'view_activity_logs',
  ],
  dod: [
    'view_school_attendance',
    'correct_attendance',
    'record_discipline',
    'update_discipline_case',
    'approve_permission',
    'mark_returned',
    'review_parent_suggestion',
    'send_manual_sms',
    'view_activity_logs',
  ],
  teacher: [
    'enter_marks',
    'request_mark_correction',
    'record_attendance',
    'correct_attendance',
    'manage_materials_assignments',
    'submit_teacher_progress',
    'record_discipline',
  ],
  accountant: [
    'manage_fees_payments',
    'send_manual_sms',
  ],
  canteen: [
    'manage_canteen',
  ],
  patron: [
    'manage_patron_activities',
    'manage_welfare',
    'record_discipline',
    'approve_permission',
    'mark_returned',
    'manage_directory',
    'send_manual_sms',
    'view_school_attendance',
  ],
  matron: [
    'manage_welfare',
    'record_discipline',
    'approve_permission',
    'mark_returned',
    'send_manual_sms',
    'view_school_attendance',
  ],
  student: [
    'request_permission',
    'submit_assignment',
  ],
  parent: [
    'submit_parent_suggestion',
  ],
};

export function canRolePerformAction(role: UserRole, action: SchoolAction): boolean {
  return ROLE_PERMISSIONS[role]?.includes(action) ?? false;
}

export function getRoleDisplayName(role: UserRole): string {
  const labels: Record<UserRole, string> = {
    representer: 'Representer',
    adviser: 'Adviser',
    dos: 'DOS (Director of Studies)',
    dod: 'DOD (Director of Discipline)',
    teacher: 'Teacher',
    parent: 'Parent',
    student: 'Student',
    accountant: 'Accountant',
    canteen: 'Canteen',
    patron: 'Patron',
    matron: 'Matron',
  };
  return labels[role];
}

export function calculateUpdatedConduct(
  currentScore: number,
  pointsDelta: number
): { scoreBefore: number; scoreAfter: number } {
  const clampedBefore = Math.max(0, Math.min(100, Math.round(currentScore)));
  const clampedAfter = Math.max(0, Math.min(100, Math.round(clampedBefore + pointsDelta)));
  return { scoreBefore: clampedBefore, scoreAfter: clampedAfter };
}

export function getConductStanding(score: number): 'Exemplary' | 'Good Standing' | 'Probation' | 'Critical' {
  if (score >= 90) return 'Exemplary';
  if (score >= 75) return 'Good Standing';
  if (score >= 60) return 'Probation';
  return 'Critical';
}

export function normalizePhoneNumber(rawPhone: string): string {
  const cleaned = rawPhone.replace(/[\s\-().]/g, '');
  if (/^07\d{8}$/.test(cleaned)) {
    return `+250${cleaned.slice(1)}`;
  }
  if (/^2507\d{8}$/.test(cleaned)) {
    return `+${cleaned}`;
  }
  if (/^\+[1-9]\d{7,14}$/.test(cleaned)) {
    return cleaned;
  }
  throw new Error('Phone number must be a valid Rwanda (+2507XXXXXXXX / 07XXXXXXXX) or E.164 number.');
}

export function formatParentHomeAddress(parent: Pick<ParentRecord, 'homeVillage' | 'homeCell' | 'homeSector' | 'homeDistrict'>): string {
  return [parent.homeVillage, parent.homeCell, parent.homeSector, parent.homeDistrict]
    .map((p) => p?.trim())
    .filter(Boolean)
    .join(', ');
}

export function generatePermanentAdmissionNo(existingCount: number, year = new Date().getFullYear()): string {
  return `GTS-${year}-${String(existingCount + 1).padStart(4, '0')}`;
}

export function generatePassCode(existingCount: number): string {
  const year = new Date().getFullYear();
  return `GTV-${year}-${String(101 + existingCount).padStart(3, '0')}`;
}

// ---------- ACADEMIC MARKS & REPORT CARDS (Sections 5.6, 5.7, 5.10) ----------

export interface ModulePerformanceSummary {
  module: ModuleRecord;
  assessments: Array<{
    config: AssessmentConfigItem;
    score: number | null;
    weightedContribution: number;
    status: MarkEntryRecord['status'] | 'missing';
  }>;
  totalPercent: number;
  scaledScore: number; // out of module.totalMarks
  grade: string;
  hasMissingMarks: boolean;
  allPublished: boolean;
}

export function getCompetenceGrade(percent: number): string {
  if (percent >= 80) return 'A (Distinction)';
  if (percent >= 70) return 'B (Credit)';
  if (percent >= 60) return 'C (Satisfactory)';
  if (percent >= 50) return 'D (Pass)';
  return 'F (Fail)';
}

export function calculateStudentModulePerformance(params: {
  studentId: string;
  module: ModuleRecord;
  assessments: AssessmentConfigItem[];
  marks: MarkEntryRecord[];
  publishedOnly?: boolean;
}): ModulePerformanceSummary {
  const moduleAssessments = params.assessments.filter((a) => a.moduleId === params.module.id);
  const totalWeight = moduleAssessments.reduce((sum, a) => sum + a.weightPercent, 0) || 100;

  let weightedSum = 0;
  let hasMissingMarks = false;
  let allPublished = moduleAssessments.length > 0;

  const breakdown = moduleAssessments.map((cfg) => {
    const entry = params.marks.find(
      (m) =>
        m.studentId === params.studentId &&
        m.moduleId === params.module.id &&
        m.assessmentId === cfg.id
    );
    const visibleEntry =
      params.publishedOnly && entry && entry.status !== 'published' ? undefined : entry;

    if (!visibleEntry) {
      hasMissingMarks = true;
      allPublished = false;
      return {
        config: cfg,
        score: null,
        weightedContribution: 0,
        status: 'missing' as const,
      };
    }

    if (visibleEntry.status !== 'published') {
      allPublished = false;
    }

    const ratio = cfg.maxMarks > 0 ? Math.max(0, Math.min(1, visibleEntry.score / cfg.maxMarks)) : 0;
    const weightedContribution = Number((ratio * cfg.weightPercent).toFixed(2));
    weightedSum += weightedContribution;

    return {
      config: cfg,
      score: visibleEntry.score,
      weightedContribution,
      status: visibleEntry.status,
    };
  });

  const normalizedPercent = Number(((weightedSum / totalWeight) * 100).toFixed(1));
  const scaledScore = Number(((normalizedPercent / 100) * params.module.totalMarks).toFixed(1));

  return {
    module: params.module,
    assessments: breakdown,
    totalPercent: moduleAssessments.length === 0 ? 0 : normalizedPercent,
    scaledScore,
    grade: getCompetenceGrade(normalizedPercent),
    hasMissingMarks,
    allPublished,
  };
}

export interface StudentAcademicReport {
  student: StudentRecord;
  modules: ModulePerformanceSummary[];
  overallPercent: number;
  overallGrade: string;
  rankInClass: number;
  classSize: number;
}

export function buildClassAcademicReports(params: {
  students: StudentRecord[];
  classId: string;
  modules: ModuleRecord[];
  assessments: AssessmentConfigItem[];
  marks: MarkEntryRecord[];
  publishedOnly?: boolean;
}): StudentAcademicReport[] {
  const classStudents = params.students.filter((s) => s.classId === params.classId && s.studentStatus === 'active');
  const classModules = params.modules.filter((m) => m.classId === params.classId);

  const rawReports = classStudents.map((student) => {
    const moduleSummaries = classModules.map((mod) =>
      calculateStudentModulePerformance({
        studentId: student.id,
        module: mod,
        assessments: params.assessments,
        marks: params.marks,
        publishedOnly: params.publishedOnly,
      })
    );
    const avg =
      moduleSummaries.length > 0
        ? Number(
            (
              moduleSummaries.reduce((acc, m) => acc + m.totalPercent, 0) /
              moduleSummaries.length
            ).toFixed(1)
          )
        : 0;

    return {
      student,
      modules: moduleSummaries,
      overallPercent: avg,
      overallGrade: getCompetenceGrade(avg),
      rankInClass: 1,
      classSize: classStudents.length,
    };
  });

  const sorted = [...rawReports].sort((a, b) => b.overallPercent - a.overallPercent);
  return sorted.map((report, idx) => ({
    ...report,
    rankInClass: idx + 1,
  }));
}

export function buildExcellenceList(params: {
  mode: 'top_10' | 'best_per_trade';
  students: StudentRecord[];
  modules: ModuleRecord[];
  assessments: AssessmentConfigItem[];
  marks: MarkEntryRecord[];
}): AcademicExcellencePublication['entries'] {
  const activeStudents = params.students.filter((s) => s.studentStatus === 'active');
  const scored = activeStudents
    .map((student) => {
      const stuModules = params.modules.filter((m) => m.classId === student.classId);
      const summaries = stuModules.map((mod) =>
        calculateStudentModulePerformance({
          studentId: student.id,
          module: mod,
          assessments: params.assessments,
          marks: params.marks,
        })
      );
      const gradedSummaries = summaries.filter((s) =>
        s.assessments.some((a) => a.score !== null)
      );
      const avg =
        gradedSummaries.length > 0
          ? Number(
              (
                gradedSummaries.reduce((acc, m) => acc + m.totalPercent, 0) /
                gradedSummaries.length
              ).toFixed(1)
            )
          : 0;
      return { student, avg };
    })
    .filter((item) => item.avg > 0);

  if (params.mode === 'top_10') {
    return scored
      .sort((a, b) => b.avg - a.avg)
      .slice(0, 10)
      .map((item, idx) => ({
        rank: idx + 1,
        studentId: item.student.id,
        studentName: item.student.fullName,
        trade: item.student.trade,
        levelName: item.student.levelName,
        averagePercent: item.avg,
        achievementLabel: `Top ${idx + 1} Overall School Performer`,
        avatarUrl: item.student.avatarUrl,
      }));
  }

  return SCHOOL_TRADES.map((trade, idx) => {
    const best = scored
      .filter((s) => s.student.trade === trade)
      .sort((a, b) => b.avg - a.avg)[0];
    if (!best) return null;
    return {
      rank: idx + 1,
      studentId: best.student.id,
      studentName: best.student.fullName,
      trade: best.student.trade,
      levelName: best.student.levelName,
      averagePercent: best.avg,
      achievementLabel: `Best Student — ${trade}`,
      avatarUrl: best.student.avatarUrl,
    };
  }).filter((e): e is NonNullable<typeof e> => e !== null);
}

// ---------- AUTOMATIC TIMETABLE GENERATORS WITH CONFLICT DETECTION (Sections 5.4, 5.5) ----------

const DEFAULT_PERIOD_RANGES = [
  '08:00 - 08:50',
  '08:50 - 09:40',
  '10:00 - 10:50',
  '10:50 - 11:40',
  '11:40 - 12:30',
  '14:00 - 14:50',
  '14:50 - 15:40',
];

const WEEKDAYS: Weekday[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

export function generateTeachingTimetable(params: {
  academicYear: string;
  termName: string;
  classes: SchoolClassRecord[];
  modules: ModuleRecord[];
  dailyPeriods?: number;
  availableRooms?: string[];
  published?: boolean;
}): { slots: TimetableSlot[]; conflicts: TimetableConflict[] } {
  const periodsCount = Math.max(3, Math.min(DEFAULT_PERIOD_RANGES.length, params.dailyPeriods ?? 5));
  const rooms =
    params.availableRooms && params.availableRooms.length > 0
      ? params.availableRooms
      : params.classes.map((c) => c.roomName);

  const slots: TimetableSlot[] = [];
  const conflicts: TimetableConflict[] = [];

  const teacherBusy = new Set<string>(); // `${day}:${period}:${teacherId}`
  const classBusy = new Set<string>(); // `${day}:${period}:${classId}`
  const roomBusy = new Set<string>(); // `${day}:${period}:${roomName}`

  const classMap = new Map(params.classes.map((c) => [c.id, c]));

  for (const mod of params.modules) {
    const cls = classMap.get(mod.classId);
    if (!cls) {
      conflicts.push({
        type: 'resource',
        message: `Module "${mod.name}" references unknown class (${mod.classId}).`,
      });
      continue;
    }

    let remaining = Math.max(1, mod.weeklyPeriods || 2);
    for (let dayIdx = 0; dayIdx < WEEKDAYS.length && remaining > 0; dayIdx++) {
      for (let p = 1; p <= periodsCount && remaining > 0; p++) {
        const day = WEEKDAYS[(dayIdx + p) % WEEKDAYS.length];
        const tKey = `${day}:${p}:${mod.teacherId}`;
        const cKey = `${day}:${p}:${cls.id}`;
        if (teacherBusy.has(tKey) || classBusy.has(cKey)) continue;

        const chosenRoom =
          rooms.find((rm) => !roomBusy.has(`${day}:${p}:${rm}`)) ??
          (!roomBusy.has(`${day}:${p}:${cls.roomName}`) ? cls.roomName : null);

        if (!chosenRoom) continue;

        teacherBusy.add(tKey);
        classBusy.add(cKey);
        roomBusy.add(`${day}:${p}:${chosenRoom}`);

        slots.push({
          id: `tt-${mod.id}-${day}-${p}`,
          academicYear: params.academicYear,
          termName: params.termName,
          day,
          periodIndex: p,
          timeRange: DEFAULT_PERIOD_RANGES[p - 1] ?? `Period ${p}`,
          classId: cls.id,
          className: cls.name,
          trade: cls.trade,
          moduleId: mod.id,
          moduleName: mod.name,
          teacherId: mod.teacherId,
          teacherName: mod.teacherName,
          roomName: chosenRoom,
          published: Boolean(params.published),
        });
        remaining--;
      }
    }

    if (remaining > 0) {
      conflicts.push({
        type: 'teacher',
        message: `Could not schedule ${remaining} period(s) for ${mod.name} (${cls.name}) without teacher/classroom conflict.`,
      });
    }
  }

  return { slots, conflicts };
}

export function detectTeachingTimetableConflicts(slots: TimetableSlot[]): TimetableConflict[] {
  const conflicts: TimetableConflict[] = [];
  const byTeacher = new Map<string, TimetableSlot>();
  const byClass = new Map<string, TimetableSlot>();
  const byRoom = new Map<string, TimetableSlot>();

  for (const s of slots) {
    const tk = `${s.day}:${s.periodIndex}:${s.teacherId}`;
    const ck = `${s.day}:${s.periodIndex}:${s.classId}`;
    const rk = `${s.day}:${s.periodIndex}:${s.roomName}`;
    if (byTeacher.has(tk)) {
      conflicts.push({
        type: 'teacher',
        message: `Teacher conflict: ${s.teacherName} assigned twice on ${s.day} Period ${s.periodIndex}.`,
      });
    } else {
      byTeacher.set(tk, s);
    }
    if (byClass.has(ck)) {
      conflicts.push({
        type: 'class',
        message: `Class conflict: ${s.className} has overlapping modules on ${s.day} Period ${s.periodIndex}.`,
      });
    } else {
      byClass.set(ck, s);
    }
    if (byRoom.has(rk)) {
      conflicts.push({
        type: 'classroom',
        message: `Room conflict: ${s.roomName} double-booked on ${s.day} Period ${s.periodIndex}.`,
      });
    } else {
      byRoom.set(rk, s);
    }
  }
  return conflicts;
}

export function generateExamTimetable(params: {
  examSessionName: string;
  academicYear: string;
  termName: string;
  examDates: string[];
  rooms: string[];
  supervisors: string[];
  classes: SchoolClassRecord[];
  modules: ModuleRecord[];
  published?: boolean;
}): { slots: ExamTimetableSlot[]; conflicts: TimetableConflict[] } {
  const sessions = ['Morning (08:30 - 11:00)', 'Afternoon (14:00 - 16:30)'];
  const slots: ExamTimetableSlot[] = [];
  const conflicts: TimetableConflict[] = [];

  const classBusy = new Set<string>();
  const roomBusy = new Set<string>();
  const supervisorBusy = new Set<string>();
  const classMap = new Map(params.classes.map((c) => [c.id, c]));

  for (const mod of params.modules) {
    const cls = classMap.get(mod.classId);
    if (!cls) continue;

    let placed = false;
    for (const date of params.examDates) {
      if (placed) break;
      for (const sessionLabel of sessions) {
        if (placed) break;
        const ck = `${date}:${sessionLabel}:${cls.id}`;
        if (classBusy.has(ck)) continue;

        const room = params.rooms.find((r) => !roomBusy.has(`${date}:${sessionLabel}:${r}`));
        const supervisor = params.supervisors.find(
          (sup) => !supervisorBusy.has(`${date}:${sessionLabel}:${sup}`)
        );
        if (!room || !supervisor) continue;

        classBusy.add(ck);
        roomBusy.add(`${date}:${sessionLabel}:${room}`);
        supervisorBusy.add(`${date}:${sessionLabel}:${supervisor}`);

        slots.push({
          id: `exam-${mod.id}-${date}-${sessionLabel.startsWith('Morning') ? 'am' : 'pm'}`,
          examSessionName: params.examSessionName,
          academicYear: params.academicYear,
          termName: params.termName,
          examDate: date,
          sessionLabel,
          classId: cls.id,
          className: cls.name,
          trade: cls.trade,
          moduleId: mod.id,
          moduleName: mod.name,
          roomName: room,
          supervisorName: supervisor,
          published: Boolean(params.published),
        });
        placed = true;
      }
    }

    if (!placed) {
      conflicts.push({
        type: 'exam_overlap',
        message: `Insufficient exam dates/rooms/supervisors to place ${mod.name} (${cls.name}) without conflict.`,
      });
    }
  }

  return { slots, conflicts };
}

// ---------- ATTENDANCE ANALYTICS (Sections 5.11, 6.3, 9.5, 9.6) ----------

export interface AttendanceSummaryResult {
  date: string;
  totalStudents: number;
  presentCount: number;
  absentCount: number;
  unmarkedCount: number;
  maleTotal: number;
  malePresent: number;
  maleAbsent: number;
  femaleTotal: number;
  femalePresent: number;
  femaleAbsent: number;
  incompleteGenderCount: number;
  submittedClassesCount: number;
  pendingClassesCount: number;
  byClass: Array<{
    schoolClass: SchoolClassRecord;
    total: number;
    present: number;
    absent: number;
    unmarked: number;
    malePresent: number;
    femalePresent: number;
    maleAbsent: number;
    femaleAbsent: number;
    submitted: boolean;
  }>;
}

export function computeAttendanceSummary(params: {
  date: string;
  students: StudentRecord[];
  classes: SchoolClassRecord[];
  attendanceRecords: AttendanceRecord[];
  submissions: ClassAttendanceSubmission[];
  tradeFilter?: 'all' | TradeName;
  levelFilter?: string;
}): AttendanceSummaryResult {
  const activeStudents = params.students.filter((s) => {
    if (s.studentStatus !== 'active') return false;
    if (params.tradeFilter && params.tradeFilter !== 'all' && s.trade !== params.tradeFilter) return false;
    if (params.levelFilter && params.levelFilter !== 'all' && s.levelName !== params.levelFilter) return false;
    return true;
  });

  const filteredClasses = params.classes.filter((c) => {
    if (params.tradeFilter && params.tradeFilter !== 'all' && c.trade !== params.tradeFilter) return false;
    if (params.levelFilter && params.levelFilter !== 'all' && c.levelName !== params.levelFilter) return false;
    return true;
  });

  const recordByStudent = new Map(
    params.attendanceRecords
      .filter((r) => r.date === params.date)
      .map((r) => [r.studentId, r])
  );
  const submittedClassIds = new Set(
    params.submissions.filter((sub) => sub.date === params.date).map((sub) => sub.classId)
  );

  let presentCount = 0;
  let absentCount = 0;
  let unmarkedCount = 0;
  let maleTotal = 0;
  let malePresent = 0;
  let maleAbsent = 0;
  let femaleTotal = 0;
  let femalePresent = 0;
  let femaleAbsent = 0;
  let incompleteGenderCount = 0;

  for (const stu of activeStudents) {
    if (stu.gender === 'Male') maleTotal++;
    else if (stu.gender === 'Female') femaleTotal++;
    else incompleteGenderCount++;

    const rec = recordByStudent.get(stu.id);
    if (!rec) {
      unmarkedCount++;
      continue;
    }
    if (rec.status === 'present') {
      presentCount++;
      if (stu.gender === 'Male') malePresent++;
      if (stu.gender === 'Female') femalePresent++;
    } else {
      absentCount++;
      if (stu.gender === 'Male') maleAbsent++;
      if (stu.gender === 'Female') femaleAbsent++;
    }
  }

  const byClass = filteredClasses.map((cls) => {
    const stuList = activeStudents.filter((s) => s.classId === cls.id);
    let p = 0;
    let a = 0;
    let u = 0;
    let mp = 0;
    let fp = 0;
    let ma = 0;
    let fa = 0;
    for (const s of stuList) {
      const rec = recordByStudent.get(s.id);
      if (!rec) {
        u++;
      } else if (rec.status === 'present') {
        p++;
        if (s.gender === 'Male') mp++;
        if (s.gender === 'Female') fp++;
      } else {
        a++;
        if (s.gender === 'Male') ma++;
        if (s.gender === 'Female') fa++;
      }
    }
    return {
      schoolClass: cls,
      total: stuList.length,
      present: p,
      absent: a,
      unmarked: u,
      malePresent: mp,
      femalePresent: fp,
      maleAbsent: ma,
      femaleAbsent: fa,
      submitted: submittedClassIds.has(cls.id),
    };
  });

  const submittedClassesCount = byClass.filter((c) => c.submitted).length;

  return {
    date: params.date,
    totalStudents: activeStudents.length,
    presentCount,
    absentCount,
    unmarkedCount,
    maleTotal,
    malePresent,
    maleAbsent,
    femaleTotal,
    femalePresent,
    femaleAbsent,
    incompleteGenderCount,
    submittedClassesCount,
    pendingClassesCount: Math.max(0, byClass.length - submittedClassesCount),
    byClass,
  };
}

// ---------- FINANCIAL BALANCE ENGINE (Section 10.5) ----------

export function recalculateStudentFeeTotals(params: {
  feePayable: number;
  payments: FeePaymentRecord[];
  adjustments: FeeAdjustmentRecord[];
}): {
  feePayable: number;
  feePaid: number;
  feeAdjustments: number;
  feeBalance: number;
  feeStatus: FeeStatus;
} {
  const payable = Math.max(0, Math.round(params.feePayable));
  const paid = params.payments.reduce((sum, p) => sum + Math.max(0, Math.round(p.amount)), 0);
  const netAdjustment = params.adjustments.reduce((sum, a) => {
    if (a.adjustmentType === 'obligation_add') return sum - Math.round(a.amount);
    return sum + Math.round(a.amount);
  }, 0);

  const balance = Math.max(0, payable - paid - netAdjustment);
  const hasExemption = params.adjustments.some((a) => a.adjustmentType === 'exemption') && balance === 0;

  let status: FeeStatus = 'owing';
  if (hasExemption) status = 'exempted';
  else if (balance === 0) status = 'cleared';
  else if (paid > 0 || netAdjustment > 0) status = 'partial';

  return {
    feePayable: payable,
    feePaid: paid,
    feeAdjustments: netAdjustment,
    feeBalance: balance,
    feeStatus: status,
  };
}

export function computeFinanceOverview(students: StudentRecord[], payments: FeePaymentRecord[]) {
  const active = students.filter((s) => s.studentStatus === 'active');
  const totalExpected = active.reduce((s, stu) => s + stu.feePayable, 0);
  const totalCollected = active.reduce((s, stu) => s + stu.feePaid, 0);
  const totalOutstanding = active.reduce((s, stu) => s + stu.feeBalance, 0);
  const todayIso = new Date().toISOString().slice(0, 10);
  const todayCollected = payments
    .filter((p) => p.paymentDate.slice(0, 10) === todayIso)
    .reduce((s, p) => s + p.amount, 0);

  return {
    totalExpected,
    totalCollected,
    totalOutstanding,
    todayCollected,
    clearedCount: active.filter((s) => s.feeStatus === 'cleared' || s.feeStatus === 'exempted').length,
    partialCount: active.filter((s) => s.feeStatus === 'partial').length,
    owingCount: active.filter((s) => s.feeStatus === 'owing').length,
  };
}

// ---------- CANTEEN ENGINE (Section 11) ----------

export function computeCanteenOverview(products: CanteenProduct[], sales: CanteenSaleRecord[]) {
  const todayIso = new Date().toISOString().slice(0, 10);
  const todaySales = sales.filter((s) => s.createdAt.slice(0, 10) === todayIso);
  return {
    totalProducts: products.length,
    availableProducts: products.filter((p) => p.active && p.stockQty > 0).length,
    lowStockCount: products.filter((p) => p.active && p.stockQty > 0 && p.stockQty <= p.lowStockThreshold).length,
    outOfStockCount: products.filter((p) => p.stockQty === 0).length,
    todaySalesCount: todaySales.length,
    todaySalesValue: todaySales.reduce((s, x) => s + x.totalAmount, 0),
    totalSalesValue: sales.reduce((s, x) => s + x.totalAmount, 0),
  };
}

// ---------- EXIT PERMISSIONS & SMS HELPERS ----------

export function isPermissionOverdue(
  permission: PermissionRecord,
  now: Date = new Date()
): boolean {
  if (permission.status !== 'approved' && permission.status !== 'checked_out') {
    return false;
  }
  return now.getTime() > new Date(permission.expectedReturnAt).getTime();
}

export interface OffCampusRosterItem {
  permission: PermissionRecord;
  student: StudentRecord;
  isOverdue: boolean;
}

export function buildOffCampusRoster(
  permissions: PermissionRecord[],
  students: StudentRecord[],
  filters?: {
    query?: string;
    tradeFilter?: 'all' | TradeName;
    statusFilter?: 'all' | 'active_out' | 'pending' | 'returned' | 'rejected';
    feeFilter?: 'all' | FeeStatus;
  },
  now: Date = new Date()
): OffCampusRosterItem[] {
  const studentMap = new Map(students.map((s) => [s.id, s]));
  const query = filters?.query?.trim().toLowerCase() ?? '';
  const tradeFilter = filters?.tradeFilter ?? 'all';
  const statusFilter = filters?.statusFilter ?? 'all';
  const feeFilter = filters?.feeFilter ?? 'all';

  return permissions
    .map((permission) => {
      const student = studentMap.get(permission.studentId);
      if (!student) return null;
      return {
        permission,
        student,
        isOverdue: isPermissionOverdue(permission, now),
      };
    })
    .filter((item): item is OffCampusRosterItem => item !== null)
    .filter((item) => {
      if (tradeFilter !== 'all' && item.student.trade !== tradeFilter) return false;
      if (statusFilter === 'active_out') {
        if (item.permission.status !== 'approved' && item.permission.status !== 'checked_out') {
          return false;
        }
      } else if (statusFilter !== 'all' && item.permission.status !== statusFilter) {
        return false;
      }
      if (feeFilter !== 'all' && item.student.feeStatus !== feeFilter) return false;
      if (query) {
        const hay = `${item.student.fullName} ${item.student.admissionNo} ${item.student.trade} ${item.permission.destination} ${item.permission.passCode}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    })
    .sort((a, b) => new Date(b.permission.createdAt).getTime() - new Date(a.permission.createdAt).getTime());
}

export function formatShortDateTime(isoString: string): string {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return isoString;
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatPermissionApprovalSms(params: {
  parentName: string;
  studentName: string;
  trade: TradeName;
  levelName: string;
  passCode: string;
  destination: string;
  departureAt: string;
  expectedReturnAt: string;
  approvedBy: string;
}): string {
  return (
    `Garden TSS Ngoma: Dear ${params.parentName}, ${params.studentName} (${params.levelName} ${params.trade}) ` +
    `is GRANTED exit permission (${params.passCode}) to ${params.destination}. ` +
    `Depart: ${formatShortDateTime(params.departureAt)}. Return by: ${formatShortDateTime(params.expectedReturnAt)}. ` +
    `Approved by ${params.approvedBy}.`
  );
}

export function formatPermissionRejectionSms(params: {
  parentName: string;
  studentName: string;
  passCode: string;
  reason: string;
  reviewedBy: string;
}): string {
  return (
    `Garden TSS Ngoma: Dear ${params.parentName}, exit permission (${params.passCode}) for ${params.studentName} ` +
    `was NOT approved by ${params.reviewedBy}. Note: ${params.reason}. Student remains on campus.`
  );
}

export function formatReturnConfirmationSms(params: {
  parentName: string;
  studentName: string;
  passCode: string;
  returnedAt: string;
}): string {
  return (
    `Garden TSS Ngoma: Dear ${params.parentName}, ${params.studentName} has safely returned to campus ` +
    `(Pass ${params.passCode}) at ${formatShortDateTime(params.returnedAt)}.`
  );
}

export function formatDisciplineAlertSms(params: {
  parentName: string;
  studentName: string;
  trade: TradeName;
  levelName: string;
  title: string;
  pointsDelta: number;
  scoreAfter: number;
  actionTaken: string;
  recordedBy: string;
}): string {
  const deltaLabel = params.pointsDelta < 0
    ? `${params.pointsDelta} conduct pts deducted`
    : `+${params.pointsDelta} conduct pts awarded`;
  return (
    `Garden TSS Ngoma Discipline Alert: Dear ${params.parentName}, ${params.studentName} (${params.levelName} ${params.trade}) ` +
    `logged "${params.title}" (${deltaLabel}). Conduct Score: ${params.scoreAfter}/100. ` +
    `Action: ${params.actionTaken}. Logged by ${params.recordedBy}.`
  );
}

export function formatAbsenceAlertSms(params: {
  parentName: string;
  studentName: string;
  className: string;
  date: string;
}): string {
  return (
    `Garden TSS Ngoma Attendance Alert: Dear ${params.parentName}, ${params.studentName} (${params.className}) ` +
    `was marked ABSENT on ${params.date}. Please contact DOS/DOD if excused.`
  );
}

export function formatFeePaymentSms(params: {
  parentName: string;
  studentName: string;
  amount: number;
  receiptNo: string;
  remainingBalance: number;
}): string {
  return (
    `Garden TSS Ngoma Fees: Dear ${params.parentName}, payment of ${params.amount.toLocaleString()} RWF for ${params.studentName} ` +
    `confirmed (Receipt ${params.receiptNo}). Remaining balance: ${params.remainingBalance.toLocaleString()} RWF.`
  );
}

export function computeCampusMetrics(
  students: StudentRecord[],
  permissions: PermissionRecord[],
  disciplineRecords: DisciplineRecord[],
  now: Date = new Date()
) {
  const activeOffCampus = permissions.filter(
    (p) => p.status === 'approved' || p.status === 'checked_out'
  );
  const pendingCount = permissions.filter((p) => p.status === 'pending').length;
  const overdueCount = activeOffCampus.filter((p) => isPermissionOverdue(p, now)).length;
  const avgConduct =
    students.length > 0
      ? Math.round(students.reduce((sum, s) => sum + s.conductScore, 0) / students.length)
      : 100;
  const infractionsCount = disciplineRecords.filter((d) => d.pointsDelta < 0).length;

  return {
    totalStudents: students.length,
    offCampusCount: activeOffCampus.length,
    pendingCount,
    overdueCount,
    avgConduct,
    infractionsCount,
  };
}

// ---------- DEPARTMENTAL REPORTS & AUDIT HELPERS (Sections 5.6, 5.11, 6, 10, 16) ----------

export interface MissingMarksAuditItem {
  moduleId: string;
  moduleCode: string;
  moduleName: string;
  classId: string;
  teacherId: string;
  teacherName: string;
  assessmentId: string;
  assessmentTitle: string;
  expectedStudents: number;
  enteredCount: number;
  submittedOrPublishedCount: number;
  missingCount: number;
}

export function computeMissingMarksAudit(params: {
  students: StudentRecord[];
  modules: ModuleRecord[];
  assessments: AssessmentConfigItem[];
  marks: MarkEntryRecord[];
}): MissingMarksAuditItem[] {
  const rows: MissingMarksAuditItem[] = [];
  for (const mod of params.modules) {
    const classStudents = params.students.filter(
      (s) => s.classId === mod.classId && s.studentStatus === 'active'
    );
    const modAssessments = params.assessments.filter((a) => a.moduleId === mod.id);
    for (const asm of modAssessments) {
      const entries = params.marks.filter(
        (m) => m.moduleId === mod.id && m.assessmentId === asm.id
      );
      const enteredIds = new Set(entries.map((e) => e.studentId));
      const enteredCount = classStudents.filter((s) => enteredIds.has(s.id)).length;
      const submittedOrPublishedCount = entries.filter(
        (e) =>
          enteredIds.has(e.studentId) &&
          (e.status === 'submitted' || e.status === 'approved' || e.status === 'published')
      ).length;
      const missingCount = Math.max(0, classStudents.length - enteredCount);
      if (missingCount > 0 || submittedOrPublishedCount < classStudents.length) {
        rows.push({
          moduleId: mod.id,
          moduleCode: mod.code,
          moduleName: mod.name,
          classId: mod.classId,
          teacherId: mod.teacherId,
          teacherName: mod.teacherName,
          assessmentId: asm.id,
          assessmentTitle: asm.title,
          expectedStudents: classStudents.length,
          enteredCount,
          submittedOrPublishedCount,
          missingCount,
        });
      }
    }
  }
  return rows.sort((a, b) => b.missingCount - a.missingCount);
}

export interface RepeatedAbsenceItem {
  student: StudentRecord;
  absentDates: string[];
  absentCount: number;
  presentCount: number;
}

export function computeRepeatedAbsences(params: {
  students: StudentRecord[];
  attendanceRecords: AttendanceRecord[];
  minAbsences?: number;
}): RepeatedAbsenceItem[] {
  const threshold = params.minAbsences ?? 1;
  return params.students
    .filter((s) => s.studentStatus === 'active')
    .map((student) => {
      const recs = params.attendanceRecords.filter((r) => r.studentId === student.id);
      const absentDates = recs
        .filter((r) => r.status === 'absent')
        .map((r) => r.date)
        .sort()
        .reverse();
      const presentCount = recs.filter((r) => r.status === 'present').length;
      return {
        student,
        absentDates,
        absentCount: absentDates.length,
        presentCount,
      };
    })
    .filter((item) => item.absentCount >= threshold)
    .sort((a, b) => b.absentCount - a.absentCount);
}

export function computeFinanceBreakdownByTrade(students: StudentRecord[]) {
  return SCHOOL_TRADES.map((trade) => {
    const group = students.filter((s) => s.trade === trade && s.studentStatus === 'active');
    const payable = group.reduce((sum, s) => sum + s.feePayable, 0);
    const paid = group.reduce((sum, s) => sum + s.feePaid, 0);
    const balance = group.reduce((sum, s) => sum + s.feeBalance, 0);
    const collectionRate = payable > 0 ? Math.round((paid / payable) * 100) : 100;
    return {
      trade,
      studentCount: group.length,
      payable,
      paid,
      balance,
      collectionRate,
    };
  });
}

export function computeDisciplineSummaryByTrade(
  students: StudentRecord[],
  records: DisciplineRecord[]
) {
  return SCHOOL_TRADES.map((trade) => {
    const group = students.filter((s) => s.trade === trade && s.studentStatus === 'active');
    const studentIds = new Set(group.map((s) => s.id));
    const tradeRecs = records.filter((r) => studentIds.has(r.studentId));
    const avgConduct =
      group.length > 0
        ? Math.round(group.reduce((sum, s) => sum + s.conductScore, 0) / group.length)
        : 100;
    return {
      trade,
      studentCount: group.length,
      avgConduct,
      incidentsCount: tradeRecs.filter((r) => r.pointsDelta < 0).length,
      openCasesCount: tradeRecs.filter(
        (r) => r.caseStatus === 'open' || r.caseStatus === 'under_review'
      ).length,
    };
  });
}

const ALLOWED_UPLOAD_EXTENSIONS = new Set([
  'pdf',
  'docx',
  'pptx',
  'png',
  'jpg',
  'jpeg',
  'txt',
  'csv',
  'zip',
]);

export function sanitizeUploadedFileName(rawName: string): {
  safeDisplayName: string;
  extension: string;
} {
  const base = rawName.split(/[\\/]/).pop()?.trim() || 'document.pdf';
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, '_');
  const dotIdx = cleaned.lastIndexOf('.');
  const extension = dotIdx >= 0 ? cleaned.slice(dotIdx + 1).toLowerCase() : '';
  return { safeDisplayName: cleaned, extension };
}

export function isAllowedUploadExtension(ext: string): boolean {
  return ALLOWED_UPLOAD_EXTENSIONS.has(ext.toLowerCase());
}

