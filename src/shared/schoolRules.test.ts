import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildClassAcademicReports,
  buildOffCampusRoster,
  calculateStudentModulePerformance,
  calculateUpdatedConduct,
  canRolePerformAction,
  computeAttendanceSummary,
  computeDisciplineSummaryByTrade,
  computeFinanceBreakdownByTrade,
  computeMissingMarksAudit,
  computeRepeatedAbsences,
  detectTeachingTimetableConflicts,
  formatParentHomeAddress,
  formatPermissionApprovalSms,
  generateExamTimetable,
  generatePermanentAdmissionNo,
  generateTeachingTimetable,
  isAllowedUploadExtension,
  normalizePhoneNumber,
  recalculateStudentFeeTotals,
  sanitizeUploadedFileName,
} from './schoolRules';
import type {
  AssessmentConfigItem,
  AttendanceRecord,
  ClassAttendanceSubmission,
  DisciplineRecord,
  MarkEntryRecord,
  ModuleRecord,
  PermissionRecord,
  SchoolClassRecord,
  StudentRecord,
} from './types';

test('11-role RBAC enforces PDF Section 17 boundaries strictly', () => {
  assert.equal(canRolePerformAction('representer', 'manage_users'), true);
  assert.equal(canRolePerformAction('adviser', 'review_parent_suggestion'), true);
  assert.equal(canRolePerformAction('dos', 'configure_assessments'), true);
  assert.equal(canRolePerformAction('dos', 'generate_timetables'), true);
  assert.equal(canRolePerformAction('dod', 'record_discipline'), true);
  assert.equal(canRolePerformAction('dod', 'manage_fees_payments'), false);
  assert.equal(canRolePerformAction('teacher', 'enter_marks'), true);
  assert.equal(canRolePerformAction('teacher', 'manage_fees_payments'), false);
  assert.equal(canRolePerformAction('accountant', 'manage_fees_payments'), true);
  assert.equal(canRolePerformAction('accountant', 'approve_marks_and_publish'), false);
  assert.equal(canRolePerformAction('canteen', 'manage_canteen'), true);
  assert.equal(canRolePerformAction('canteen', 'manage_fees_payments'), false);
  assert.equal(canRolePerformAction('patron', 'manage_patron_activities'), true);
  assert.equal(canRolePerformAction('matron', 'manage_welfare'), true);
  assert.equal(canRolePerformAction('student', 'request_permission'), true);
  assert.equal(canRolePerformAction('parent', 'submit_parent_suggestion'), true);
});

test('weighted assessment normalization and ranking calculate accurately', () => {
  const mod: ModuleRecord = {
    id: 'mod-1',
    code: 'SOD501',
    name: 'Full-Stack Web Systems',
    trade: 'Software Development',
    levelName: 'Level 5',
    classId: 'cls-1',
    teacherId: 'usr-t1',
    teacherName: 'Tr. Jean Claude',
    totalMarks: 100,
    weeklyPeriods: 4,
  };
  const assessments: AssessmentConfigItem[] = [
    { id: 'a1', moduleId: 'mod-1', academicYear: '2026-2027', termName: 'Term 1', category: 'First Test', title: 'First Test 1', maxMarks: 20, weightPercent: 20, deadline: '2026-10-15' },
    { id: 'a2', moduleId: 'mod-1', academicYear: '2026-2027', termName: 'Term 1', category: 'Assignment', title: 'Assignment 1', maxMarks: 10, weightPercent: 20, deadline: '2026-10-25' },
    { id: 'a3', moduleId: 'mod-1', academicYear: '2026-2027', termName: 'Term 1', category: 'Midterm Test', title: 'Midterm Test 1', maxMarks: 50, weightPercent: 60, deadline: '2026-11-10' },
  ];
  const marks: MarkEntryRecord[] = [
    { id: 'm1', studentId: 's1', moduleId: 'mod-1', assessmentId: 'a1', score: 18, status: 'published', enteredByUserId: 'usr-t1', enteredByName: 'Tr. Jean Claude', updatedAt: '' },
    { id: 'm2', studentId: 's1', moduleId: 'mod-1', assessmentId: 'a2', score: 9, status: 'published', enteredByUserId: 'usr-t1', enteredByName: 'Tr. Jean Claude', updatedAt: '' },
    { id: 'm3', studentId: 's1', moduleId: 'mod-1', assessmentId: 'a3', score: 45, status: 'published', enteredByUserId: 'usr-t1', enteredByName: 'Tr. Jean Claude', updatedAt: '' },
  ];
  const perf = calculateStudentModulePerformance({
    studentId: 's1',
    module: mod,
    assessments,
    marks,
    publishedOnly: true,
  });
  // (18/20)*20 + (9/10)*20 + (45/50)*60 = 18 + 18 + 54 = 90%
  assert.equal(perf.totalPercent, 90);
  assert.equal(perf.grade, 'A (Distinction)');
  assert.equal(perf.allPublished, true);

  // Unpublished marks must not leak when publishedOnly=true
  const unpublishedPerf = calculateStudentModulePerformance({
    studentId: 's1',
    module: mod,
    assessments,
    marks: marks.map((m) => ({ ...m, status: 'draft' })),
    publishedOnly: true,
  });
  assert.equal(unpublishedPerf.totalPercent, 0);
  assert.equal(unpublishedPerf.hasMissingMarks, true);
});

test('automatic teaching & exam timetable generators avoid conflicts', () => {
  const classes: SchoolClassRecord[] = [
    { id: 'c1', name: 'L5 SOD A', trade: 'Software Development', levelName: 'Level 5', academicYear: '2026-2027', classTeacherId: 't1', classTeacherName: 'Tr. Claude', roomName: 'ICT Lab 1' },
    { id: 'c2', name: 'L4 BDC A', trade: 'Building and Construction', levelName: 'Level 4', academicYear: '2026-2027', classTeacherId: 't2', classTeacherName: 'Tr. Jeanne', roomName: 'Masonry Studio' },
  ];
  const modules: ModuleRecord[] = [
    { id: 'm1', code: 'SOD501', name: 'Backend APIs', trade: 'Software Development', levelName: 'Level 5', classId: 'c1', teacherId: 't1', teacherName: 'Tr. Claude', totalMarks: 100, weeklyPeriods: 4 },
    { id: 'm2', code: 'SOD502', name: 'UI Systems', trade: 'Software Development', levelName: 'Level 5', classId: 'c1', teacherId: 't1', teacherName: 'Tr. Claude', totalMarks: 100, weeklyPeriods: 3 },
    { id: 'm3', code: 'BDC401', name: 'Structural Drafting', trade: 'Building and Construction', levelName: 'Level 4', classId: 'c2', teacherId: 't2', teacherName: 'Tr. Jeanne', totalMarks: 100, weeklyPeriods: 4 },
  ];

  const teaching = generateTeachingTimetable({
    academicYear: '2026-2027',
    termName: 'Term 1',
    classes,
    modules,
    dailyPeriods: 5,
    availableRooms: ['ICT Lab 1', 'Masonry Studio', 'Room B2'],
    published: true,
  });
  assert.equal(teaching.conflicts.length, 0);
  assert.equal(teaching.slots.length, 11);
  assert.equal(detectTeachingTimetableConflicts(teaching.slots).length, 0);

  const exams = generateExamTimetable({
    examSessionName: 'Term 1 Final Exams',
    academicYear: '2026-2027',
    termName: 'Term 1',
    examDates: ['2026-12-01', '2026-12-02'],
    rooms: ['Main Hall A', 'ICT Lab 1'],
    supervisors: ['Tr. Claude', 'Tr. Jeanne'],
    classes,
    modules,
    published: true,
  });
  assert.equal(exams.conflicts.length, 0);
  assert.equal(exams.slots.length, 3);
});

test('attendance summary distinguishes unmarked from absent and breaks down gender accurately', () => {
  const classes: SchoolClassRecord[] = [
    { id: 'c1', name: 'L5 SOD A', trade: 'Software Development', levelName: 'Level 5', academicYear: '2026-2027', classTeacherId: 't1', classTeacherName: 'Tr. Claude', roomName: 'ICT Lab 1' },
    { id: 'c2', name: 'L4 AUT A', trade: 'Automobile Technology', levelName: 'Level 4', academicYear: '2026-2027', classTeacherId: 't2', classTeacherName: 'Tr. Eric', roomName: 'Auto Bay' },
  ];
  const makeStu = (id: string, classId: string, gender: StudentRecord['gender']): StudentRecord => ({
    id,
    admissionNo: `GTS-2026-${id}`,
    fullName: `Student ${id}`,
    gender,
    dateOfBirth: '2007-05-01',
    email: `${id}@gardentvet.rw`,
    phoneNumber: '+250788000001',
    trade: classId === 'c1' ? 'Software Development' : 'Automobile Technology',
    levelName: 'Level 5',
    classId,
    className: classId === 'c1' ? 'L5 SOD A' : 'L4 AUT A',
    academicYear: '2026-2027',
    admissionDate: '2026-09-01',
    studentStatus: 'active',
    dormitory: 'Ngoma Hall',
    parentId: 'p1',
    conductScore: 90,
    feePayable: 150000,
    feePaid: 150000,
    feeAdjustments: 0,
    feeBalance: 0,
    feeStatus: 'cleared',
    campusStatus: 'on_campus',
    createdAt: '2026-09-01T00:00:00Z',
  });
  const students = [
    makeStu('1', 'c1', 'Female'),
    makeStu('2', 'c1', 'Male'),
    makeStu('3', 'c2', 'Male'), // c2 has not submitted yet -> unmarked!
  ];
  const attendanceRecords: AttendanceRecord[] = [
    { id: 'ar1', date: '2026-11-27', classId: 'c1', studentId: '1', status: 'present', markedByUserId: 't1', markedByName: 'Tr. Claude', submitted: true, updatedAt: '' },
    { id: 'ar2', date: '2026-11-27', classId: 'c1', studentId: '2', status: 'absent', markedByUserId: 't1', markedByName: 'Tr. Claude', submitted: true, updatedAt: '' },
  ];
  const submissions: ClassAttendanceSubmission[] = [
    { id: 'sub1', date: '2026-11-27', classId: 'c1', submittedByUserId: 't1', submittedByName: 'Tr. Claude', submittedAt: '', presentCount: 1, absentCount: 1 },
  ];

  const summary = computeAttendanceSummary({
    date: '2026-11-27',
    students,
    classes,
    attendanceRecords,
    submissions,
  });

  assert.equal(summary.presentCount, 1);
  assert.equal(summary.absentCount, 1);
  assert.equal(summary.unmarkedCount, 1);
  assert.equal(summary.femalePresent, 1);
  assert.equal(summary.maleAbsent, 1);
  assert.equal(summary.submittedClassesCount, 1);
  assert.equal(summary.pendingClassesCount, 1);
});

test('financial calculator computes Outstanding = Payable - Confirmed Payments - Adjustments', () => {
  const result = recalculateStudentFeeTotals({
    feePayable: 180000,
    payments: [
      { id: 'p1', referenceNo: 'PAY-1', receiptNo: 'RCT-1', studentId: 's1', amount: 100000, paymentMethod: 'MTN MoMo', paymentDate: '2026-10-01', academicYear: '2026-2027', termName: 'Term 1', recordedByName: 'Claire', note: '', createdAt: '' },
    ],
    adjustments: [
      { id: 'adj1', studentId: 's1', adjustmentType: 'discount', amount: 20000, reason: 'Scholarship', approvedByName: 'Representer', createdAt: '' },
    ],
  });
  assert.equal(result.feePaid, 100000);
  assert.equal(result.feeAdjustments, 20000);
  assert.equal(result.feeBalance, 60000);
  assert.equal(result.feeStatus, 'partial');
});

test('phone normalization, address, permanent reg no, conduct, and SMS work cleanly', () => {
  assert.equal(normalizePhoneNumber('0788310442'), '+250788310442');
  assert.equal(generatePermanentAdmissionNo(7, 2026), 'GTS-2026-0008');
  assert.deepEqual(calculateUpdatedConduct(15, -30), { scoreBefore: 15, scoreAfter: 0 });
  assert.equal(
    formatParentHomeAddress({ homeVillage: 'Gahima', homeCell: 'Cyasemakamba', homeSector: 'Kibungo', homeDistrict: 'Ngoma' }),
    'Gahima, Cyasemakamba, Kibungo, Ngoma'
  );
  const sms = formatPermissionApprovalSms({
    parentName: 'Grace Mukamana',
    studentName: 'Aline Keza',
    trade: 'Software Development',
    levelName: 'Level 5',
    passCode: 'GTV-2026-101',
    destination: 'Kibungo',
    departureAt: '2026-11-27T08:00:00Z',
    expectedReturnAt: '2026-11-27T17:00:00Z',
    approvedBy: 'Patron Jean Bosco',
  });
  assert.match(sms, /Garden TSS Ngoma/);
  assert.match(sms, /Software Development/);

  const dummyReport = buildClassAcademicReports({
    students: [],
    classId: 'c1',
    modules: [],
    assessments: [],
    marks: [],
  });
  assert.equal(dummyReport.length, 0);

  const roster = buildOffCampusRoster([], [] as StudentRecord[], { tradeFilter: 'Automobile Technology' });
  assert.equal(roster.length, 0);
  const dummyPerm: PermissionRecord | null = null;
  assert.equal(dummyPerm, null);
});

test('missing marks audit, repeated absences, trade breakdowns, and safe upload filenames work', () => {
  const stu: StudentRecord = {
    id: 's1',
    admissionNo: 'GTS-2026-0001',
    fullName: 'Aline Keza',
    gender: 'Female',
    dateOfBirth: '2007-04-10',
    email: 'aline@gardentvet.rw',
    phoneNumber: '+250788000001',
    trade: 'Software Development',
    levelName: 'Level 5',
    classId: 'cls-1',
    className: 'L5 SOD A',
    academicYear: '2026-2027',
    admissionDate: '2026-09-01',
    studentStatus: 'active',
    dormitory: 'Ngoma North',
    parentId: 'p1',
    conductScore: 85,
    feePayable: 180000,
    feePaid: 90000,
    feeAdjustments: 0,
    feeBalance: 90000,
    feeStatus: 'partial',
    campusStatus: 'on_campus',
    createdAt: '2026-09-01T00:00:00Z',
  };
  const mod: ModuleRecord = {
    id: 'mod-1',
    code: 'SOD501',
    name: 'Backend APIs',
    trade: 'Software Development',
    levelName: 'Level 5',
    classId: 'cls-1',
    teacherId: 't1',
    teacherName: 'Tr. Claude',
    totalMarks: 100,
    weeklyPeriods: 4,
  };
  const asm: AssessmentConfigItem = {
    id: 'asm-1',
    moduleId: 'mod-1',
    academicYear: '2026-2027',
    termName: 'Term 1',
    category: 'First Test',
    title: 'First Test 1',
    maxMarks: 20,
    weightPercent: 20,
    deadline: '2026-10-15',
  };

  const missing = computeMissingMarksAudit({
    students: [stu],
    modules: [mod],
    assessments: [asm],
    marks: [],
  });
  assert.equal(missing.length, 1);
  assert.equal(missing[0].missingCount, 1);

  const abs = computeRepeatedAbsences({
    students: [stu],
    attendanceRecords: [
      { id: 'a1', date: '2026-11-25', classId: 'cls-1', studentId: 's1', status: 'absent', markedByUserId: 't1', markedByName: 'Tr. Claude', submitted: true, updatedAt: '' },
      { id: 'a2', date: '2026-11-26', classId: 'cls-1', studentId: 's1', status: 'absent', markedByUserId: 't1', markedByName: 'Tr. Claude', submitted: true, updatedAt: '' },
    ],
    minAbsences: 2,
  });
  assert.equal(abs.length, 1);
  assert.equal(abs[0].absentCount, 2);

  const finTrade = computeFinanceBreakdownByTrade([stu]);
  const sodFin = finTrade.find((f) => f.trade === 'Software Development');
  assert.equal(sodFin?.collectionRate, 50);

  const discTrade = computeDisciplineSummaryByTrade([stu], [] as DisciplineRecord[]);
  const sodDisc = discTrade.find((d) => d.trade === 'Software Development');
  assert.equal(sodDisc?.avgConduct, 85);

  const safe = sanitizeUploadedFileName('../../etc/passwd/my notes!.pdf');
  assert.equal(safe.safeDisplayName, 'my_notes_.pdf');
  assert.equal(safe.extension, 'pdf');
  assert.equal(isAllowedUploadExtension(safe.extension), true);
  assert.equal(isAllowedUploadExtension('exe'), false);
});
