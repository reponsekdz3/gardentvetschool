import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  Edit3,
  FileText,
  GraduationCap,
  LayoutGrid,
  List,
  Plus,
  Printer,
  Send,
  Sparkles,
  Trash2,
  Trophy,
  Upload,
} from 'lucide-react';
import {
  activateAcademicTerm,
  assignClassTeacher,
  createAcademicTerm,
  createAcademicYear,
  createAssessment,
  createAssignment,
  createModule,
  createSchoolClass,
  decideMarkCorrection,
  deleteAssessment,
  deleteLearningMaterial,
  deleteModule,
  generateExamTimetableApi,
  generateTeachingTimetableApi,
  gradeAssignmentSubmission,
  publishExcellence,
  publishMarks,
  registerNationalExamCandidate,
  requestMarkCorrection,
  reviewTeacherProgress,
  saveOrSubmitMarks,
  submitAssignment,
  submitTeacherProgress,
  updateLearningMaterial,
  updateModule,
  updateNationalExamCandidate,
  updateTimetableSlot,
  uploadFile,
  uploadLearningMaterial,
} from '../api/client';
import {
  buildClassAcademicReports,
  canRolePerformAction,
  computeMissingMarksAudit,
  detectTeachingTimetableConflicts,
  formatShortDateTime,
} from '../shared/schoolRules';
import {
  SCHOOL_TRADES,
  type AssessmentCategory,
  type SchoolSnapshot,
  type SessionUser,
  type StudentRecord,
  type TimetableConflict,
  type TimetableSlot,
  type TradeName,
  type Weekday,
} from '../shared/types';

interface AcademicsSectionProps {
  snapshot: SchoolSnapshot;
  user: SessionUser;
  selectedChildId?: string;
  onRefresh: () => Promise<void>;
  onOpenReportCard: (student: StudentRecord) => void;
  onNotify: (msg: string) => void;
}

type AcademicTab =
  | 'marks'
  | 'timetables'
  | 'reports'
  | 'materials'
  | 'structure'
  | 'excellence_exams';

export function AcademicsSection({
  snapshot,
  user,
  selectedChildId,
  onRefresh,
  onOpenReportCard,
  onNotify,
}: AcademicsSectionProps) {
  const isDos = canRolePerformAction(user.role, 'manage_academic_structure');
  const isTeacher = user.role === 'teacher';
  const isStudent = user.role === 'student';
  const isParent = user.role === 'parent';

  const defaultTab: AcademicTab = isStudent || isParent ? 'reports' : isDos ? 'marks' : 'marks';
  const [tab, setTab] = useState<AcademicTab>(defaultTab);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [timetableConflicts, setTimetableConflicts] = useState<TimetableConflict[]>([]);

  // Teacher / DOS marks state
  const availableModules = useMemo(() => {
    if (isTeacher) {
      const assigned = snapshot.modules.filter((m) => m.teacherId === user.id);
      return assigned.length > 0 ? assigned : snapshot.modules;
    }
    return snapshot.modules;
  }, [isTeacher, snapshot.modules, user.id]);

  const [selectedModuleId, setSelectedModuleId] = useState(availableModules[0]?.id ?? '');
  const activeModule =
    availableModules.find((m) => m.id === selectedModuleId) ?? availableModules[0];

  const moduleAssessments = snapshot.assessments.filter(
    (a) => a.moduleId === activeModule?.id
  );
  const [selectedAssessmentId, setSelectedAssessmentId] = useState(
    moduleAssessments[0]?.id ?? ''
  );
  const activeAssessment =
    moduleAssessments.find((a) => a.id === selectedAssessmentId) ?? moduleAssessments[0];

  const classStudents = snapshot.students.filter(
    (s) => s.classId === activeModule?.classId && s.studentStatus === 'active'
  );

  const [markDrafts, setMarkDrafts] = useState<Record<string, string>>({});
  const [corrTargetId, setCorrTargetId] = useState('');
  const [corrScore, setCorrScore] = useState('');
  const [corrReason, setCorrReason] = useState('');

  // DOS structure forms
  const [newYearName, setNewYearName] = useState('2027-2028');
  const [termName, setTermName] = useState('Term 2');
  const [termStart, setTermStart] = useState('2027-01-12');
  const [termEnd, setTermEnd] = useState('2027-04-02');
  const [clsName, setClsName] = useState('');
  const [clsTrade, setClsTrade] = useState<TradeName>('Software Development');
  const [clsLevel, setClsLevel] = useState('Level 4');
  const [clsRoom, setClsRoom] = useState('ICT Lab 2');
  const [clsTeacherId, setClsTeacherId] = useState(
    snapshot.users.find((u) => u.role === 'teacher')?.id ?? ''
  );

  const [modCode, setModCode] = useState('');
  const [modName, setModName] = useState('');
  const [modClassId, setModClassId] = useState(snapshot.classes[0]?.id ?? '');
  const [modTeacherId, setModTeacherId] = useState(
    snapshot.users.find((u) => u.role === 'teacher')?.id ?? ''
  );
  const [modTotalMarks, setModTotalMarks] = useState('100');
  const [modPeriods, setModPeriods] = useState('4');
  const [editingModId, setEditingModId] = useState<string | null>(null);
  const [editModName, setEditModName] = useState('');
  const [editModTeacherId, setEditModTeacherId] = useState('');
  const [editModMarks, setEditModMarks] = useState('100');
  const [editModPeriods, setEditModPeriods] = useState('4');

  // Assessment config form
  const [asmCategory, setAsmCategory] = useState<AssessmentCategory>('First Test');
  const [asmTitle, setAsmTitle] = useState('');
  const [asmMax, setAsmMax] = useState('20');
  const [asmWeight, setAsmWeight] = useState('20');
  const [asmDeadline, setAsmDeadline] = useState('2026-12-05');

  // Materials / Assignments / Progress
  const [matTitle, setMatTitle] = useState('');
  const [matTopic, setMatTopic] = useState('');
  const [matFileName, setMatFileName] = useState('');
  const [matFileUrl, setMatFileUrl] = useState<string | undefined>(undefined);
  const [matFileSize, setMatFileSize] = useState<string | undefined>(undefined);
  const [matUploading, setMatUploading] = useState(false);
  const [matType, setMatType] = useState<'PDF' | 'DOCX' | 'PPTX' | 'IMAGE'>('PDF');
  const [editingMatId, setEditingMatId] = useState<string | null>(null);
  const [editMatTitle, setEditMatTitle] = useState('');
  const [editMatTopic, setEditMatTopic] = useState('');

  const [asgnTitle, setAsgnTitle] = useState('');
  const [asgnInstructions, setAsgnInstructions] = useState('');
  const [asgnDeadline, setAsgnDeadline] = useState('2026-12-10');
  const [subFileByAsgn, setSubFileByAsgn] = useState<Record<string, string>>({});
  const [subFileUrlByAsgn, setSubFileUrlByAsgn] = useState<Record<string, string>>({});
  const [subNoteByAsgn, setSubNoteByAsgn] = useState<Record<string, string>>({});
  const [subUploadingId, setSubUploadingId] = useState<string | null>(null);
  const [gradeDrafts, setGradeDrafts] = useState<
    Record<string, { score: string; feedback: string; syncToMarks: boolean }>
  >({});

  // Progress report & national exam
  const [progCompleted, setProgCompleted] = useState('');
  const [progUnfinished, setProgUnfinished] = useState('');
  const [progChallenges, setProgChallenges] = useState('');
  const [dosReviewDrafts, setDosReviewDrafts] = useState<Record<string, string>>({});
  const [natStudentId, setNatStudentId] = useState(snapshot.students[0]?.id ?? '');
  const [natIndexNo, setNatIndexNo] = useState('');

  // Timetable config & slot edit
  const [ttDailyPeriods, setTtDailyPeriods] = useState('5');
  const [ttRoomsText, setTtRoomsText] = useState(
    'ICT Lab 1, Masonry Studio, Auto Workshop, Room B2, Room C1'
  );
  const [exSessionName, setExSessionName] = useState('Term 1 Final Examinations');
  const [exDatesText, setExDatesText] = useState(
    '2026-12-01, 2026-12-02, 2026-12-03, 2026-12-04'
  );
  const [editingSlot, setEditingSlot] = useState<TimetableSlot | null>(null);
  const [slotEditDay, setSlotEditDay] = useState<Weekday>('Monday');
  const [slotEditPeriod, setSlotEditPeriod] = useState('1');
  const [slotEditRoom, setSlotEditRoom] = useState('');

  const [reportClassId, setReportClassId] = useState(snapshot.classes[0]?.id ?? '');
  const [timetableFilterClass, setTimetableFilterClass] = useState<string>('all');
  const [timetableViewMode, setTimetableViewMode] = useState<'grid' | 'list'>('grid');

  const teachers = snapshot.users.filter((u) => u.role === 'teacher');

  const missingMarksAudit = useMemo(
    () =>
      computeMissingMarksAudit({
        students: snapshot.students,
        modules: snapshot.modules,
        assessments: snapshot.assessments,
        marks: snapshot.marks,
      }),
    [snapshot.students, snapshot.modules, snapshot.assessments, snapshot.marks]
  );

  const runAction = async (fn: () => Promise<unknown>, successMsg: string) => {
    setError(null);
    setBusy(true);
    try {
      await fn();
      await onRefresh();
      onNotify(successMsg);
    } catch (err: any) {
      setError(err.message || 'Action failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveMarks = async (submitToDos: boolean) => {
    if (!activeModule || !activeAssessment) return;
    const entries = classStudents.map((stu) => {
      const existing = snapshot.marks.find(
        (m) =>
          m.studentId === stu.id &&
          m.moduleId === activeModule.id &&
          m.assessmentId === activeAssessment.id
      );
      const raw = markDrafts[stu.id] ?? (existing ? String(existing.score) : '0');
      return { studentId: stu.id, score: Number(raw) };
    });

    await runAction(
      () =>
        saveOrSubmitMarks({
          moduleId: activeModule.id,
          assessmentId: activeAssessment.id,
          entries,
          submitToDos,
        }),
      submitToDos
        ? `Submitted ${activeAssessment.title} marks to DOS.`
        : `Saved draft marks for ${activeAssessment.title}.`
    );
  };

  const existingConflicts = useMemo(
    () => detectTeachingTimetableConflicts(snapshot.teachingTimetable),
    [snapshot.teachingTimetable]
  );

  // Scoped Report Cards
  const displayedReports = useMemo(() => {
    if (isStudent) {
      const me = snapshot.students[0];
      if (!me) return [];
      return buildClassAcademicReports({
        students: snapshot.students,
        classId: me.classId,
        modules: snapshot.modules,
        assessments: snapshot.assessments,
        marks: snapshot.marks,
        publishedOnly: true,
      }).filter((r) => r.student.id === me.id);
    }
    if (isParent) {
      const child =
        snapshot.students.find((s) => s.id === selectedChildId) ?? snapshot.students[0];
      if (!child) return [];
      return buildClassAcademicReports({
        students: snapshot.students,
        classId: child.classId,
        modules: snapshot.modules,
        assessments: snapshot.assessments,
        marks: snapshot.marks,
        publishedOnly: true,
      }).filter((r) => r.student.id === child.id);
    }
    return buildClassAcademicReports({
      students: snapshot.students,
      classId: reportClassId || snapshot.classes[0]?.id || '',
      modules: snapshot.modules,
      assessments: snapshot.assessments,
      marks: snapshot.marks,
      publishedOnly: false,
    });
  }, [
    isStudent,
    isParent,
    selectedChildId,
    snapshot.students,
    snapshot.modules,
    snapshot.assessments,
    snapshot.marks,
    snapshot.classes,
    reportClassId,
  ]);

  const allTabs: Array<{ id: AcademicTab; label: string; show: boolean }> = [
    {
      id: 'marks',
      label: isDos ? 'Assessments & Marks Approval' : 'Marks Entry & Corrections',
      show: isDos || isTeacher,
    },
    { id: 'timetables', label: 'Teaching & Exam Timetables', show: true },
    {
      id: 'reports',
      label: isParent || isStudent ? 'Published Results & Report Cards' : 'Class Report Cards',
      show: true,
    },
    {
      id: 'materials',
      label: 'Materials, Assignments & Progress',
      show: isDos || isTeacher || isStudent,
    },
    {
      id: 'structure',
      label: 'Academic Structure & Classes',
      show: isDos,
    },
    {
      id: 'excellence_exams',
      label: 'National Exams & Top 10 Publisher',
      show: isDos || user.role === 'representer' || user.role === 'adviser',
    },
  ];
  const tabs = allTabs.filter((t) => t.show);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-green-950">
            Academic Management &amp; Timetables
          </h1>
          <p className="text-sm text-stone-600 mt-0.5">
            {isParent || isStudent
              ? 'Only DOS-approved and published academic results, report cards, and timetables are displayed.'
              : 'Configure assessments, validate marks, generate conflict-free timetables, and publish official report cards.'}
          </p>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 bg-white border border-green-900/15 rounded-2xl p-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3 py-2 min-h-[38px] rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer ${
              tab === t.id
                ? 'bg-green-900 text-yellow-300'
                : 'text-stone-700 hover:bg-yellow-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}

      {/* TAB 1: ASSESSMENTS & MARKS */}
      {tab === 'marks' && (isDos || isTeacher) && (
        <div className="space-y-5">
          {/* Module & Assessment Picker */}
          <div className="rounded-2xl border border-green-900/15 bg-white p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 items-end">
            <label className="block text-xs font-bold text-green-950">
              Module ({availableModules.length})
              <select
                value={activeModule?.id ?? ''}
                onChange={(e) => {
                  setSelectedModuleId(e.target.value);
                  const firstAsm = snapshot.assessments.find((a) => a.moduleId === e.target.value);
                  setSelectedAssessmentId(firstAsm?.id ?? '');
                }}
                className="mt-1 w-full px-3 py-2.5 min-h-[42px] rounded-xl border border-stone-200 bg-stone-50 text-sm"
              >
                {availableModules.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.code} — {m.name} ({m.teacherName})
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-bold text-green-950">
              Assessment Item
              <select
                value={activeAssessment?.id ?? ''}
                onChange={(e) => setSelectedAssessmentId(e.target.value)}
                className="mt-1 w-full px-3 py-2.5 min-h-[42px] rounded-xl border border-stone-200 bg-stone-50 text-sm"
              >
                {moduleAssessments.length === 0 ? (
                  <option value="">No assessment configured yet</option>
                ) : (
                  moduleAssessments.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.title} ({a.category} · Max {a.maxMarks} · Weight {a.weightPercent}%)
                    </option>
                  ))
                )}
              </select>
            </label>

            {isDos && (
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  runAction(
                    () => publishMarks({ classId: activeModule?.classId }),
                    'Published verified marks to Student & Parent portals.'
                  )
                }
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl bg-yellow-400 hover:bg-yellow-300 text-green-950 text-xs font-extrabold cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                Approve &amp; Publish Class Marks
              </button>
            )}
          </div>

          {/* DOS Assessment Configuration Form */}
          {isDos && activeModule && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runAction(
                  () =>
                    createAssessment({
                      moduleId: activeModule.id,
                      category: asmCategory,
                      title: asmTitle,
                      maxMarks: Number(asmMax),
                      weightPercent: Number(asmWeight),
                      deadline: asmDeadline,
                    }),
                  'Assessment component added.'
                ).then(() => setAsmTitle(''));
              }}
              className="rounded-2xl border border-yellow-300 bg-yellow-50/60 p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-green-950">
                  DOS Assessment Setup — {activeModule.name}
                </h2>
                {activeAssessment && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runAction(
                        () => deleteAssessment(activeAssessment.id),
                        `Deleted assessment ${activeAssessment.title}.`
                      )
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-red-200 bg-red-50 text-red-700 text-[11px] font-bold cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    Delete Selected Assessment
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 items-end">
                <label className="text-xs font-semibold text-green-950">
                  Category
                  <select
                    value={asmCategory}
                    onChange={(e) => setAsmCategory(e.target.value as AssessmentCategory)}
                    className="mt-1 w-full px-2.5 py-2 rounded-lg border border-stone-300 bg-white text-xs"
                  >
                    <option value="First Test">First Test</option>
                    <option value="Assignment">Assignment</option>
                    <option value="Midterm Test">Midterm Test</option>
                  </select>
                </label>
                <label className="text-xs font-semibold text-green-950 lg:col-span-2">
                  Assessment Title
                  <input
                    type="text"
                    required
                    value={asmTitle}
                    onChange={(e) => setAsmTitle(e.target.value)}
                    placeholder="e.g. Midterm Practical Test"
                    className="mt-1 w-full px-2.5 py-2 rounded-lg border border-stone-300 bg-white text-xs"
                  />
                </label>
                <label className="text-xs font-semibold text-green-950">
                  Max Marks
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={asmMax}
                    onChange={(e) => setAsmMax(e.target.value)}
                    className="mt-1 w-full px-2.5 py-2 rounded-lg border border-stone-300 bg-white text-xs font-mono"
                  />
                </label>
                <label className="text-xs font-semibold text-green-950">
                  Weight (%)
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={asmWeight}
                    onChange={(e) => setAsmWeight(e.target.value)}
                    className="mt-1 w-full px-2.5 py-2 rounded-lg border border-stone-300 bg-white text-xs font-mono"
                  />
                </label>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-3 py-2 min-h-[38px] rounded-lg bg-green-900 text-yellow-300 text-xs font-bold cursor-pointer"
                >
                  + Add Assessment
                </button>
              </div>
            </form>
          )}

          {/* Marks Table */}
          {activeModule && activeAssessment && (
            <div className="rounded-2xl border border-green-900/15 bg-white overflow-hidden">
              <div className="p-4 border-b border-green-900/10 flex flex-wrap items-center justify-between gap-2 bg-yellow-50/40">
                <div>
                  <h2 className="text-sm font-extrabold text-green-950">
                    {activeModule.name} · {activeAssessment.title} (Out of {activeAssessment.maxMarks})
                  </h2>
                  <p className="text-xs text-stone-600">
                    Strict bounds validation: scores must be between 0 and {activeAssessment.maxMarks}. Published marks require DOS Correction Approval.
                  </p>
                </div>
                {isTeacher && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleSaveMarks(false)}
                      className="px-3.5 py-2 rounded-xl border border-green-900/20 bg-white hover:bg-yellow-50 text-xs font-bold text-green-950 cursor-pointer"
                    >
                      Save Draft
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleSaveMarks(true)}
                      className="px-4 py-2 rounded-xl bg-green-900 hover:bg-green-800 text-yellow-300 text-xs font-bold cursor-pointer"
                    >
                      Submit Marks to DOS
                    </button>
                  </div>
                )}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-stone-200 text-xs font-bold text-green-950 bg-stone-50">
                      <th className="py-3 px-4">Student</th>
                      <th className="py-3 px-4">Reg No</th>
                      <th className="py-3 px-4">Score / {activeAssessment.maxMarks}</th>
                      <th className="py-3 px-4">Workflow Status</th>
                      <th className="py-3 px-4 text-right">Correction</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 text-sm">
                    {classStudents.map((stu) => {
                      const entry = snapshot.marks.find(
                        (m) =>
                          m.studentId === stu.id &&
                          m.moduleId === activeModule.id &&
                          m.assessmentId === activeAssessment.id
                      );
                      const isLocked =
                        entry?.status === 'published' || entry?.status === 'approved';
                      const value = markDrafts[stu.id] ?? (entry ? String(entry.score) : '');

                      return (
                        <tr key={stu.id}>
                          <td className="py-3 px-4 font-bold text-green-950">{stu.fullName}</td>
                          <td className="py-3 px-4 font-mono text-xs text-stone-600">
                            {stu.admissionNo}
                          </td>
                          <td className="py-3 px-4">
                            {isTeacher && !isLocked ? (
                              <input
                                type="number"
                                min={0}
                                max={activeAssessment.maxMarks}
                                step="0.5"
                                value={value}
                                onChange={(e) =>
                                  setMarkDrafts((prev) => ({
                                    ...prev,
                                    [stu.id]: e.target.value,
                                  }))
                                }
                                className="w-24 px-2.5 py-1.5 rounded-lg border border-stone-300 font-mono text-sm"
                              />
                            ) : (
                              <span className="font-mono font-bold text-green-950">
                                {entry ? entry.score : '—'}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`inline-block px-2.5 py-0.5 rounded-md text-xs font-bold capitalize ${
                                entry?.status === 'published'
                                  ? 'bg-green-100 text-green-900'
                                  : entry?.status === 'submitted'
                                  ? 'bg-yellow-100 text-amber-900'
                                  : 'bg-stone-100 text-stone-600'
                              }`}
                            >
                              {entry?.status ?? 'not entered'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            {isTeacher && entry && isLocked && (
                              <button
                                type="button"
                                onClick={() => {
                                  setCorrTargetId(entry.id);
                                  setCorrScore(String(entry.score));
                                }}
                                className="text-xs font-bold text-green-900 underline cursor-pointer"
                              >
                                Request Correction
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Teacher Mark Correction Form */}
          {isTeacher && corrTargetId && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runAction(
                  () =>
                    requestMarkCorrection({
                      markEntryId: corrTargetId,
                      requestedScore: Number(corrScore),
                      reason: corrReason,
                    }),
                  'Mark correction request sent to DOS.'
                ).then(() => {
                  setCorrTargetId('');
                  setCorrReason('');
                });
              }}
              className="rounded-2xl border border-amber-300 bg-amber-50 p-4 space-y-3"
            >
              <h3 className="text-xs font-extrabold text-green-950">
                Audited Mark Correction Request (Requires DOS Approval)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="number"
                  required
                  min={0}
                  max={activeAssessment?.maxMarks ?? 100}
                  value={corrScore}
                  onChange={(e) => setCorrScore(e.target.value)}
                  placeholder="Corrected Score"
                  className="px-3 py-2 rounded-lg border border-stone-300 bg-white text-sm font-mono"
                />
                <input
                  type="text"
                  required
                  value={corrReason}
                  onChange={(e) => setCorrReason(e.target.value)}
                  placeholder="Justification (e.g. Transcription error on script #4)"
                  className="sm:col-span-2 px-3 py-2 rounded-lg border border-stone-300 bg-white text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCorrTargetId('')}
                  className="px-3 py-1.5 rounded-lg border border-stone-300 bg-white text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-green-900 text-yellow-300 text-xs font-bold cursor-pointer"
                >
                  Submit Request to DOS
                </button>
              </div>
            </form>
          )}

          {/* DOS Mark Correction Queue */}
          {snapshot.markCorrections.length > 0 && (
            <div className="rounded-2xl border border-green-900/15 bg-white p-4 space-y-3">
              <h3 className="text-sm font-extrabold text-green-950">
                Mark Correction Audit Queue ({snapshot.markCorrections.length})
              </h3>
              <div className="space-y-2">
                {snapshot.markCorrections.map((mc) => {
                  const stu = snapshot.students.find((s) => s.id === mc.studentId);
                  return (
                    <div
                      key={mc.id}
                      className="rounded-xl border border-stone-200 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <p className="font-bold text-green-950">
                          {stu?.fullName ?? mc.studentId} · Score {mc.oldScore} → {mc.requestedScore}
                        </p>
                        <p className="text-stone-600">
                          Reason: {mc.reason} · By {mc.requestedByName}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {mc.status === 'pending' && isDos ? (
                          <>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                runAction(
                                  () => decideMarkCorrection(mc.id, 'approved'),
                                  'Approved mark correction & notified student/parent.'
                                )
                              }
                              className="px-3 py-1.5 rounded-lg bg-yellow-400 text-green-950 font-bold cursor-pointer"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                runAction(
                                  () => decideMarkCorrection(mc.id, 'rejected'),
                                  'Correction request rejected.'
                                )
                              }
                              className="px-3 py-1.5 rounded-lg bg-red-50 text-red-700 border border-red-200 font-bold cursor-pointer"
                            >
                              Reject
                            </button>
                          </>
                        ) : (
                          <span className="font-bold uppercase text-stone-600">{mc.status}</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* DOS Missing Marks Audit (Section 5.7) */}
          {isDos && (
            <div className="rounded-2xl border border-green-900/15 bg-white p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-green-950">
                    Missing Marks &amp; Submission Audit ({missingMarksAudit.length} pending items)
                  </h3>
                  <p className="text-xs text-stone-600">
                    Highlights assessments with unentered student scores or pending submission to DOS.
                  </p>
                </div>
                {missingMarksAudit.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const csvRows = [
                        'Module Code,Module,Teacher,Assessment,Expected,Entered,Submitted/Published,Missing',
                        ...missingMarksAudit.map((r) =>
                          [
                            r.moduleCode,
                            `"${r.moduleName.replace(/"/g, '""')}"`,
                            `"${r.teacherName.replace(/"/g, '""')}"`,
                            `"${r.assessmentTitle.replace(/"/g, '""')}"`,
                            r.expectedStudents,
                            r.enteredCount,
                            r.submittedOrPublishedCount,
                            r.missingCount,
                          ].join(',')
                        ),
                      ].join('\n');
                      const blob = new Blob([csvRows], { type: 'text/csv;charset=utf-8;' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = 'missing-marks-audit.csv';
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-green-900/20 bg-yellow-50 text-green-950 text-xs font-bold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export CSV
                  </button>
                )}
              </div>
              {missingMarksAudit.length === 0 ? (
                <p className="text-xs font-semibold text-green-800 bg-green-50 border border-green-200 rounded-xl px-3 py-2">
                  All configured module assessments have complete marks submitted.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-stone-200 bg-stone-50 font-bold text-green-950">
                        <th className="py-2 px-3">Module</th>
                        <th className="py-2 px-3">Assessment</th>
                        <th className="py-2 px-3">Teacher</th>
                        <th className="py-2 px-3">Entered</th>
                        <th className="py-2 px-3">Missing</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {missingMarksAudit.map((item) => (
                        <tr key={`${item.moduleId}-${item.assessmentId}`}>
                          <td className="py-2 px-3 font-bold text-green-950">
                            {item.moduleCode} · {item.moduleName}
                          </td>
                          <td className="py-2 px-3">{item.assessmentTitle}</td>
                          <td className="py-2 px-3 text-stone-600">{item.teacherName}</td>
                          <td className="py-2 px-3 font-mono">
                            {item.enteredCount}/{item.expectedStudents}
                          </td>
                          <td className="py-2 px-3">
                            <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-mono font-bold">
                              {item.missingCount} missing
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: AUTOMATIC TEACHING & EXAM TIMETABLES */}
      {tab === 'timetables' && (
        <div className="space-y-5">
          {isDos && (
            <div className="rounded-2xl border border-yellow-300 bg-yellow-50/70 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-extrabold text-green-950">
                    Automatic Timetable Engines (Configurable &amp; Conflict-Free)
                  </h2>
                  <p className="text-xs text-stone-600">
                    Configure rooms, daily periods, and exam dates, or click Edit on any slot below to adjust manually.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      setError(null);
                      try {
                        const rooms = ttRoomsText
                          .split(',')
                          .map((r) => r.trim())
                          .filter(Boolean);
                        const res = await generateTeachingTimetableApi({
                          dailyPeriods: Number(ttDailyPeriods) || 5,
                          availableRooms: rooms,
                          publish: true,
                        });
                        setTimetableConflicts(res.conflicts);
                        await onRefresh();
                        onNotify(
                          `Generated ${res.slots.length} weekly periods (${res.conflicts.length} conflicts).`
                        );
                      } catch (err: any) {
                        setError(err.message || 'Timetable generation failed.');
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-green-900 hover:bg-green-800 text-yellow-300 text-xs font-bold cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4" />
                    Generate Teaching Timetable
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      setError(null);
                      try {
                        const examDates = exDatesText
                          .split(',')
                          .map((d) => d.trim())
                          .filter(Boolean);
                        const rooms = ttRoomsText
                          .split(',')
                          .map((r) => r.trim())
                          .filter(Boolean);
                        const res = await generateExamTimetableApi({
                          examSessionName: exSessionName,
                          examDates,
                          rooms,
                        });
                        setTimetableConflicts(res.conflicts);
                        await onRefresh();
                        onNotify(`Generated ${res.slots.length} exam sessions.`);
                      } catch (err: any) {
                        setError(err.message || 'Exam timetable generation failed.');
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-green-950 text-xs font-extrabold cursor-pointer"
                  >
                    <Calendar className="w-4 h-4" />
                    Generate Exam Timetable
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
                <label className="font-semibold text-green-950">
                  Periods / Day
                  <input
                    type="number"
                    min={3}
                    max={8}
                    value={ttDailyPeriods}
                    onChange={(e) => setTtDailyPeriods(e.target.value)}
                    className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white font-mono"
                  />
                </label>
                <label className="font-semibold text-green-950">
                  Rooms / Workshops
                  <input
                    type="text"
                    value={ttRoomsText}
                    onChange={(e) => setTtRoomsText(e.target.value)}
                    className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white"
                  />
                </label>
                <label className="font-semibold text-green-950">
                  Exam Session Name
                  <input
                    type="text"
                    value={exSessionName}
                    onChange={(e) => setExSessionName(e.target.value)}
                    className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white"
                  />
                </label>
                <label className="font-semibold text-green-950">
                  Exam Dates (YYYY-MM-DD)
                  <input
                    type="text"
                    value={exDatesText}
                    onChange={(e) => setExDatesText(e.target.value)}
                    className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white font-mono"
                  />
                </label>
              </div>
            </div>
          )}

          {isDos && editingSlot && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runAction(
                  () =>
                    updateTimetableSlot(editingSlot.id, {
                      day: slotEditDay,
                      periodIndex: Number(slotEditPeriod),
                      roomName: slotEditRoom,
                    }),
                  `Updated ${editingSlot.className} slot (${editingSlot.moduleName}).`
                ).then(() => setEditingSlot(null));
              }}
              className="rounded-2xl border border-green-900/20 bg-white p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold text-green-950">
                  Edit Timetable Slot — {editingSlot.className}: {editingSlot.moduleName} ({editingSlot.teacherName})
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingSlot(null)}
                  className="text-xs font-bold text-stone-500 underline cursor-pointer"
                >
                  Cancel
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
                <select
                  aria-label="Slot day"
                  value={slotEditDay}
                  onChange={(e) => setSlotEditDay(e.target.value as Weekday)}
                  className="px-3 py-2 rounded-lg border border-stone-300 bg-stone-50"
                >
                  {(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'] as Weekday[]).map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  max={8}
                  aria-label="Slot period"
                  value={slotEditPeriod}
                  onChange={(e) => setSlotEditPeriod(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-stone-300 bg-stone-50 font-mono"
                />
                <input
                  type="text"
                  required
                  aria-label="Slot room"
                  value={slotEditRoom}
                  onChange={(e) => setSlotEditRoom(e.target.value)}
                  placeholder="Room / Workshop"
                  className="px-3 py-2 rounded-lg border border-stone-300 bg-stone-50"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 rounded-lg bg-green-900 text-yellow-300 font-bold cursor-pointer"
                >
                  Save Slot Change
                </button>
              </div>
            </form>
          )}

          {(timetableConflicts.length > 0 || existingConflicts.length > 0) && (
            <div className="rounded-xl bg-amber-50 border border-amber-300 p-4 text-xs text-amber-900 space-y-1">
              <p className="font-bold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" />
                Timetable Conflict Check Warnings:
              </p>
              {[...timetableConflicts, ...existingConflicts].map((c, idx) => (
                <p key={idx}>• {c.message}</p>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-base font-extrabold text-green-950 tabular-nums">
              Weekly Teaching Timetable ({snapshot.teachingTimetable.length} periods)
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label="Timetable layout"
                className="inline-flex rounded-xl border border-stone-200 bg-white p-0.5 text-xs font-bold"
              >
                <button
                  type="button"
                  onClick={() => setTimetableViewMode('grid')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg cursor-pointer whitespace-nowrap ${
                    timetableViewMode === 'grid'
                      ? 'bg-green-900 text-yellow-300'
                      : 'text-stone-600 hover:text-green-950'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  Grid Matrix
                </button>
                <button
                  type="button"
                  onClick={() => setTimetableViewMode('list')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg cursor-pointer whitespace-nowrap ${
                    timetableViewMode === 'list'
                      ? 'bg-green-900 text-yellow-300'
                      : 'text-stone-600 hover:text-green-950'
                  }`}
                >
                  <List className="w-3.5 h-3.5" />
                  List View
                </button>
              </div>

              <select
                aria-label="Filter timetable by class"
                value={timetableFilterClass}
                onChange={(e) => setTimetableFilterClass(e.target.value)}
                className="px-3 py-2 rounded-xl border border-stone-200 bg-white text-xs font-semibold"
              >
                <option value="all">All Visible Classes</option>
                {snapshot.classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.trade})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {timetableViewMode === 'grid' ? (
            (() => {
              const filteredSlots = snapshot.teachingTimetable.filter(
                (s) => timetableFilterClass === 'all' || s.classId === timetableFilterClass
              );
              const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
              const periodIndices = Array.from(
                new Set(filteredSlots.map((s) => s.periodIndex))
              ).sort((a, b) => a - b);

              if (filteredSlots.length === 0) {
                return (
                  <div className="rounded-2xl border border-green-900/15 bg-white p-8 text-center text-xs text-stone-500">
                    No timetable periods generated for this filter yet.
                  </div>
                );
              }

              return (
                <div className="rounded-2xl border border-green-900/15 bg-white overflow-x-auto">
                  <table className="w-full min-w-[760px] text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-green-900/15 bg-green-950 text-white font-bold">
                        <th className="py-3 px-3 w-28">Period</th>
                        {days.map((day) => (
                          <th key={day} className="py-3 px-3 border-l border-white/10">
                            {day}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-200">
                      {periodIndices.map((pIdx) => {
                        const sample = filteredSlots.find((s) => s.periodIndex === pIdx);
                        return (
                          <tr key={pIdx} className="align-top">
                            <td className="py-3 px-3 bg-yellow-50/60 border-r border-stone-200 font-bold text-green-950 tabular-nums">
                              <div>Period {pIdx}</div>
                              {sample && (
                                <div className="text-[11px] font-mono font-normal text-stone-500 mt-0.5">
                                  {sample.timeRange}
                                </div>
                              )}
                            </td>
                            {days.map((day) => {
                              const cellSlots = filteredSlots.filter(
                                (s) => s.day === day && s.periodIndex === pIdx
                              );
                              return (
                                <td
                                  key={day}
                                  className="p-2 border-l border-stone-100 align-top min-w-[140px]"
                                >
                                  {cellSlots.length === 0 ? (
                                    <span className="text-[11px] text-stone-300">—</span>
                                  ) : (
                                    <div className="space-y-1.5">
                                      {cellSlots.map((slot) => (
                                        <div
                                          key={slot.id}
                                          className="rounded-lg border border-green-900/15 bg-[#F7F9F6] p-2 space-y-0.5"
                                        >
                                          <div className="flex items-center justify-between gap-1">
                                            <span className="font-extrabold text-green-950 text-[11px]">
                                              {slot.className}
                                            </span>
                                            <span className="font-mono text-[10px] font-bold text-green-800">
                                              {slot.roomName}
                                            </span>
                                          </div>
                                          <p className="font-semibold text-stone-800 leading-snug">
                                            {slot.moduleName}
                                          </p>
                                          <div className="flex items-center justify-between gap-1">
                                            <p className="text-[10px] text-stone-500 truncate">
                                              {slot.teacherName}
                                            </p>
                                            {isDos && (
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  setEditingSlot(slot);
                                                  setSlotEditDay(slot.day);
                                                  setSlotEditPeriod(String(slot.periodIndex));
                                                  setSlotEditRoom(slot.roomName);
                                                }}
                                                aria-label={`Edit ${slot.moduleName} slot`}
                                                className="text-[10px] font-bold text-green-900 underline cursor-pointer shrink-0"
                                              >
                                                Edit
                                              </button>
                                            )}
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              );
            })()
          ) : (
            <div className="rounded-2xl border border-green-900/15 bg-white overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-green-900/10 bg-yellow-50/70 text-green-950 font-bold">
                    <th className="py-3 px-4">Day &amp; Period</th>
                    <th className="py-3 px-4">Class</th>
                    <th className="py-3 px-4">Module</th>
                    <th className="py-3 px-4">Teacher</th>
                    <th className="py-3 px-4">Room / Workshop</th>
                    {isDos && <th className="py-3 px-4 text-right">Edit</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {snapshot.teachingTimetable
                    .filter(
                      (s) =>
                        timetableFilterClass === 'all' || s.classId === timetableFilterClass
                    )
                    .map((slot) => (
                      <tr key={slot.id} className="hover:bg-yellow-50/30">
                        <td className="py-2.5 px-4 font-semibold text-green-950 tabular-nums">
                          {slot.day} · P{slot.periodIndex}{' '}
                          <span className="font-mono text-stone-500">({slot.timeRange})</span>
                        </td>
                        <td className="py-2.5 px-4 font-bold">{slot.className}</td>
                        <td className="py-2.5 px-4">{slot.moduleName}</td>
                        <td className="py-2.5 px-4 text-stone-700">{slot.teacherName}</td>
                        <td className="py-2.5 px-4 font-mono text-green-800">{slot.roomName}</td>
                        {isDos && (
                          <td className="py-2.5 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingSlot(slot);
                                setSlotEditDay(slot.day);
                                setSlotEditPeriod(String(slot.periodIndex));
                                setSlotEditRoom(slot.roomName);
                              }}
                              className="text-xs font-bold text-green-900 underline cursor-pointer"
                            >
                              Edit
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="space-y-2">
            <h3 className="text-base font-extrabold text-green-950">
              Examination Timetable ({snapshot.examTimetable.length} papers)
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {snapshot.examTimetable.map((ex) => (
                <div
                  key={ex.id}
                  className="rounded-2xl border border-green-900/15 bg-white p-4 space-y-1.5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-bold text-green-900 bg-yellow-100 px-2 py-0.5 rounded">
                      {ex.examDate}
                    </span>
                    <span className="text-stone-500">{ex.sessionLabel}</span>
                  </div>
                  <p className="text-sm font-extrabold text-green-950">{ex.moduleName}</p>
                  <p className="text-xs text-stone-600">
                    {ex.className} · Room: <strong>{ex.roomName}</strong>
                  </p>
                  <p className="text-[11px] text-stone-500">Supervisor: {ex.supervisorName}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: REPORT CARDS (PUBLISHED ONLY FOR PARENTS & STUDENTS) */}
      {tab === 'reports' && (
        <div className="space-y-4">
          {!isStudent && !isParent && (
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-green-900/15 rounded-2xl p-3">
              <label className="text-xs font-bold text-green-950 flex items-center gap-2">
                Class:
                <select
                  value={reportClassId}
                  onChange={(e) => setReportClassId(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs"
                >
                  {snapshot.classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.trade})
                    </option>
                  ))}
                </select>
              </label>
              <span className="text-xs text-stone-500">
                Ranked dynamically from weighted module assessments
              </span>
            </div>
          )}

          {displayedReports.length === 0 ? (
            <div className="rounded-2xl border border-green-900/15 bg-white p-10 text-center">
              <GraduationCap className="w-8 h-8 text-green-700 mx-auto" />
              <p className="text-sm font-bold text-green-950 mt-2">
                No academic report cards available yet
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {displayedReports.map((rep) => (
                <article
                  key={rep.student.id}
                  className="rounded-2xl border border-green-900/15 bg-white p-5 space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-mono text-green-800 font-bold">
                        {rep.student.admissionNo} · Rank #{rep.rankInClass} of {rep.classSize}
                      </p>
                      <h2 className="text-base font-extrabold text-green-950">
                        {rep.student.fullName}
                      </h2>
                      <p className="text-xs text-stone-600">
                        {rep.student.className} · {rep.student.trade}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-2xl font-extrabold font-mono text-green-900 tabular-nums">
                        {rep.overallPercent}%
                      </p>
                      <p className="text-xs font-bold text-stone-600">{rep.overallGrade}</p>
                    </div>
                  </div>

                  <div className="space-y-2 border-t border-stone-100 pt-3">
                    {rep.modules.map((mod) => (
                      <div
                        key={mod.module.id}
                        className="flex items-center justify-between gap-2 text-xs bg-yellow-50/40 rounded-lg px-3 py-2"
                      >
                        <div>
                          <p className="font-bold text-green-950">{mod.module.name}</p>
                          <p className="text-[11px] text-stone-500">
                            {mod.allPublished ? 'Published' : 'In Progress / Partial'} · {mod.grade}
                          </p>
                        </div>
                        <span className="font-mono font-extrabold text-green-950">
                          {mod.totalPercent}%
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-end">
                    <button
                      type="button"
                      onClick={() => onOpenReportCard(rep.student)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-green-900 hover:bg-green-800 text-yellow-300 text-xs font-bold cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      Open Official Report Card
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: LEARNING MATERIALS, ASSIGNMENTS & PROGRESS */}
      {tab === 'materials' && (isDos || isTeacher || isStudent) && (
        <div className="space-y-6">
          {isTeacher && activeModule && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runAction(
                    () =>
                      uploadLearningMaterial({
                        title: matTitle,
                        description: `Topic: ${matTopic || activeModule.name}`,
                        moduleId: activeModule.id,
                        fileType: matType,
                        fileName: matFileName,
                        fileUrl: matFileUrl,
                        fileSizeLabel: matFileSize,
                        topic: matTopic || activeModule.name,
                      }),
                    'Learning material uploaded for students.'
                  ).then(() => {
                    setMatTitle('');
                    setMatFileName('');
                    setMatFileUrl(undefined);
                    setMatFileSize(undefined);
                  });
                }}
                className="rounded-2xl border border-green-900/15 bg-white p-5 space-y-3"
              >
                <h2 className="text-sm font-extrabold text-green-950 flex items-center gap-2">
                  <Upload className="w-4 h-4 text-green-800" />
                  Upload Learning Material ({activeModule.code})
                </h2>
                <input
                  type="text"
                  required
                  value={matTitle}
                  onChange={(e) => setMatTitle(e.target.value)}
                  placeholder="Material title (e.g. Week 4 Workshop Guide)"
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs"
                />
                <label className="block text-xs font-semibold text-green-950">
                  Attach File (PDF, DOCX, PPTX, Image, TXT, ZIP)
                  <input
                    type="file"
                    accept=".pdf,.docx,.pptx,.png,.jpg,.jpeg,.txt,.csv,.zip"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      setMatUploading(true);
                      setError(null);
                      try {
                        const res = await uploadFile(f);
                        setMatFileName(res.fileName);
                        setMatFileUrl(res.fileUrl);
                        setMatFileSize(res.fileSizeLabel);
                        const ext = res.fileName.split('.').pop()?.toUpperCase();
                        if (ext === 'DOCX') setMatType('DOCX');
                        else if (ext === 'PPTX') setMatType('PPTX');
                        else if (ext === 'PNG' || ext === 'JPG' || ext === 'JPEG') setMatType('IMAGE');
                        else setMatType('PDF');
                      } catch (err: any) {
                        setError(err.message || 'File upload failed.');
                      } finally {
                        setMatUploading(false);
                      }
                    }}
                    className="mt-1 w-full px-2.5 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs"
                  />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    value={matFileName}
                    onChange={(e) => setMatFileName(e.target.value)}
                    placeholder="guide.pdf"
                    className="px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs font-mono"
                  />
                  <select
                    value={matType}
                    onChange={(e) => setMatType(e.target.value as any)}
                    className="px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs"
                  >
                    <option value="PDF">PDF</option>
                    <option value="DOCX">DOCX</option>
                    <option value="PPTX">PPTX</option>
                    <option value="IMAGE">IMAGE</option>
                  </select>
                </div>
                <input
                  type="text"
                  value={matTopic}
                  onChange={(e) => setMatTopic(e.target.value)}
                  placeholder="Module topic"
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs"
                />
                <button
                  type="submit"
                  disabled={busy || matUploading}
                  className="px-4 py-2 rounded-xl bg-yellow-400 text-green-950 text-xs font-extrabold cursor-pointer disabled:opacity-50"
                >
                  {matUploading ? 'Uploading File...' : 'Publish Resource'}
                </button>
              </form>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runAction(
                    () =>
                      createAssignment({
                        title: asgnTitle,
                        instructions: asgnInstructions,
                        moduleId: activeModule.id,
                        assessmentId: activeAssessment?.id,
                        deadline: asgnDeadline,
                      }),
                    'Assignment published to class.'
                  ).then(() => {
                    setAsgnTitle('');
                    setAsgnInstructions('');
                  });
                }}
                className="rounded-2xl border border-green-900/15 bg-white p-5 space-y-3"
              >
                <h2 className="text-sm font-extrabold text-green-950 flex items-center gap-2">
                  <ClipboardCheck className="w-4 h-4 text-green-800" />
                  Create Class Assignment
                </h2>
                <input
                  type="text"
                  required
                  value={asgnTitle}
                  onChange={(e) => setAsgnTitle(e.target.value)}
                  placeholder="Assignment title"
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs"
                />
                <textarea
                  rows={2}
                  required
                  value={asgnInstructions}
                  onChange={(e) => setAsgnInstructions(e.target.value)}
                  placeholder="Submission instructions..."
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs"
                />
                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    value={asgnDeadline}
                    onChange={(e) => setAsgnDeadline(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs font-mono"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-4 py-2 rounded-xl bg-green-900 text-yellow-300 text-xs font-bold cursor-pointer"
                  >
                    Publish Assignment
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Learning Materials List */}
          <div className="space-y-3">
            <h2 className="text-base font-extrabold text-green-950 flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-green-800" />
              Class Learning Materials ({snapshot.learningMaterials.length})
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {snapshot.learningMaterials.map((mat) => (
                <div
                  key={mat.id}
                  className="rounded-2xl border border-green-900/15 bg-white p-4 space-y-2.5"
                >
                  {editingMatId === mat.id ? (
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={editMatTitle}
                        onChange={(e) => setEditMatTitle(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 text-xs font-bold"
                      />
                      <input
                        type="text"
                        value={editMatTopic}
                        onChange={(e) => setEditMatTopic(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 text-xs"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            runAction(
                              () =>
                                updateLearningMaterial(mat.id, {
                                  title: editMatTitle,
                                  topic: editMatTopic,
                                }),
                              'Updated learning material.'
                            ).then(() => setEditingMatId(null))
                          }
                          className="px-3 py-1 rounded-lg bg-green-900 text-yellow-300 text-xs font-bold cursor-pointer"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingMatId(null)}
                          className="px-3 py-1 rounded-lg border border-stone-200 text-xs font-semibold cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="text-[11px] font-mono font-bold text-green-800 bg-yellow-100 px-2 py-0.5 rounded">
                          {mat.fileType} · {mat.fileSizeLabel}
                        </span>
                        <h3 className="text-sm font-bold text-green-950 mt-1">{mat.title}</h3>
                        <p className="text-xs text-stone-600">{mat.description}</p>
                        <p className="text-[11px] text-stone-500 mt-1">
                          File: <span className="font-mono">{mat.fileName}</span> · By{' '}
                          {mat.uploadedByName}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-1.5 shrink-0">
                        {mat.fileUrl && (
                          <a
                            href={mat.fileUrl}
                            download={mat.fileName}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-green-900 text-yellow-300 text-[11px] font-bold"
                          >
                            <Download className="w-3 h-3" />
                            Download
                          </a>
                        )}
                        {(isTeacher || isDos) && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingMatId(mat.id);
                                setEditMatTitle(mat.title);
                                setEditMatTopic(mat.topic);
                              }}
                              aria-label={`Edit ${mat.title}`}
                              className="p-1.5 rounded-lg border border-stone-200 text-stone-700 hover:bg-yellow-50 cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                runAction(
                                  () => deleteLearningMaterial(mat.id),
                                  `Removed ${mat.title}.`
                                )
                              }
                              aria-label={`Delete ${mat.title}`}
                              className="p-1.5 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Assignments & Student Submission + Teacher Grading */}
          <div className="space-y-3">
            <h2 className="text-base font-extrabold text-green-950 flex items-center gap-2">
              <FileText className="w-4 h-4 text-green-800" />
              Assignments ({snapshot.assignments.length})
            </h2>
            <div className="space-y-3">
              {snapshot.assignments.map((asgn) => {
                const subs = snapshot.assignmentSubmissions.filter(
                  (s) => s.assignmentId === asgn.id
                );
                return (
                  <div
                    key={asgn.id}
                    className="rounded-2xl border border-green-900/15 bg-white p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-extrabold text-green-950">{asgn.title}</h3>
                        <p className="text-xs text-stone-600">{asgn.instructions}</p>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-mono font-bold text-amber-800 bg-yellow-100 px-2.5 py-1 rounded-lg">
                        <Clock className="w-3.5 h-3.5" />
                        Due {asgn.deadline}
                      </span>
                    </div>

                    {isStudent && (
                      <div className="flex flex-col gap-2 pt-2 border-t border-stone-100">
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                          <input
                            type="file"
                            accept=".pdf,.docx,.pptx,.png,.jpg,.jpeg,.txt,.csv,.zip"
                            aria-label={`Upload work for ${asgn.title}`}
                            onChange={async (e) => {
                              const f = e.target.files?.[0];
                              if (!f) return;
                              setSubUploadingId(asgn.id);
                              setError(null);
                              try {
                                const res = await uploadFile(f);
                                setSubFileByAsgn((p) => ({ ...p, [asgn.id]: res.fileName }));
                                setSubFileUrlByAsgn((p) => ({ ...p, [asgn.id]: res.fileUrl }));
                              } catch (err: any) {
                                setError(err.message || 'Assignment upload failed.');
                              } finally {
                                setSubUploadingId(null);
                              }
                            }}
                            className="px-2.5 py-1.5 rounded-lg border border-stone-200 bg-stone-50 text-xs"
                          />
                          <input
                            type="text"
                            value={subFileByAsgn[asgn.id] ?? ''}
                            onChange={(e) =>
                              setSubFileByAsgn((p) => ({ ...p, [asgn.id]: e.target.value }))
                            }
                            placeholder="Attachment file name (e.g. assignment_solution.zip)"
                            className="flex-1 px-3 py-2 rounded-lg border border-stone-200 bg-stone-50 text-xs font-mono"
                          />
                          <input
                            type="text"
                            value={subNoteByAsgn[asgn.id] ?? ''}
                            onChange={(e) =>
                              setSubNoteByAsgn((p) => ({ ...p, [asgn.id]: e.target.value }))
                            }
                            placeholder="Notes for teacher"
                            className="flex-1 px-3 py-2 rounded-lg border border-stone-200 bg-stone-50 text-xs"
                          />
                          <button
                            type="button"
                            disabled={
                              busy ||
                              subUploadingId === asgn.id ||
                              !(subFileByAsgn[asgn.id] ?? '').trim()
                            }
                            onClick={() =>
                              runAction(
                                () =>
                                  submitAssignment(asgn.id, {
                                    fileName: subFileByAsgn[asgn.id],
                                    fileUrl: subFileUrlByAsgn[asgn.id],
                                    submissionNote: subNoteByAsgn[asgn.id] || 'Completed work',
                                  }),
                                'Assignment submitted!'
                              )
                            }
                            className="px-4 py-2 rounded-lg bg-green-900 text-yellow-300 text-xs font-bold cursor-pointer disabled:opacity-50"
                          >
                            {subUploadingId === asgn.id ? 'Uploading...' : 'Submit Work'}
                          </button>
                        </div>
                      </div>
                    )}

                    {subs.length > 0 && (
                      <div className="text-xs bg-stone-50 rounded-xl p-3 space-y-2.5">
                        <p className="font-bold text-green-950">Submissions ({subs.length}):</p>
                        {subs.map((sub) => {
                          const draft = gradeDrafts[sub.id] ?? {
                            score: sub.gradeScore !== null ? String(sub.gradeScore) : '',
                            feedback: sub.teacherFeedback ?? '',
                            syncToMarks: Boolean(asgn.assessmentId),
                          };
                          return (
                            <div
                              key={sub.id}
                              className="rounded-lg bg-white border border-stone-200 p-2.5 space-y-2"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="text-stone-700">
                                  <strong>{sub.studentName}</strong> —{' '}
                                  <span className="font-mono">{sub.fileName}</span> (
                                  {formatShortDateTime(sub.submittedAt)})
                                </p>
                                <div className="flex items-center gap-2">
                                  {sub.gradeScore !== null && (
                                    <span className="px-2 py-0.5 rounded bg-green-100 text-green-900 font-mono font-bold">
                                      Score: {sub.gradeScore}
                                    </span>
                                  )}
                                  {sub.fileUrl && (
                                    <a
                                      href={sub.fileUrl}
                                      download={sub.fileName}
                                      className="inline-flex items-center gap-1 text-green-800 font-bold underline"
                                    >
                                      <Download className="w-3 h-3" />
                                      Download
                                    </a>
                                  )}
                                </div>
                              </div>
                              {sub.teacherFeedback && (
                                <p className="text-[11px] text-stone-600">
                                  Teacher Feedback: <strong>{sub.teacherFeedback}</strong>
                                </p>
                              )}
                              {isTeacher && (
                                <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-stone-100">
                                  <input
                                    type="number"
                                    min={0}
                                    step="0.5"
                                    placeholder="Score"
                                    value={draft.score}
                                    onChange={(e) =>
                                      setGradeDrafts((p) => ({
                                        ...p,
                                        [sub.id]: { ...draft, score: e.target.value },
                                      }))
                                    }
                                    className="w-20 px-2 py-1 rounded border border-stone-300 font-mono"
                                  />
                                  <input
                                    type="text"
                                    placeholder="Grading feedback..."
                                    value={draft.feedback}
                                    onChange={(e) =>
                                      setGradeDrafts((p) => ({
                                        ...p,
                                        [sub.id]: { ...draft, feedback: e.target.value },
                                      }))
                                    }
                                    className="flex-1 min-w-[160px] px-2.5 py-1 rounded border border-stone-300"
                                  />
                                  {asgn.assessmentId && (
                                    <label className="inline-flex items-center gap-1 text-[11px] text-stone-700">
                                      <input
                                        type="checkbox"
                                        checked={draft.syncToMarks}
                                        onChange={(e) =>
                                          setGradeDrafts((p) => ({
                                            ...p,
                                            [sub.id]: { ...draft, syncToMarks: e.target.checked },
                                          }))
                                        }
                                      />
                                      Sync to Marks
                                    </label>
                                  )}
                                  <button
                                    type="button"
                                    disabled={busy || !draft.score.trim()}
                                    onClick={() =>
                                      runAction(
                                        () =>
                                          gradeAssignmentSubmission(sub.id, {
                                            gradeScore: Number(draft.score),
                                            teacherFeedback: draft.feedback || 'Graded cleanly',
                                            syncToMarks: draft.syncToMarks,
                                          }),
                                        `Graded ${sub.studentName}'s submission.`
                                      )
                                    }
                                    className="px-3 py-1 rounded-lg bg-green-900 text-yellow-300 font-bold cursor-pointer disabled:opacity-50"
                                  >
                                    Save Grade
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Teacher Progress Reports */}
          {(isTeacher || isDos) && (
            <div className="rounded-2xl border border-green-900/15 bg-white p-5 space-y-4">
              <h2 className="text-base font-extrabold text-green-950">
                Teaching Progress Reports to DOS ({snapshot.teacherProgressReports.length})
              </h2>
              {isTeacher && activeModule && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    runAction(
                      () =>
                        submitTeacherProgress({
                          moduleId: activeModule.id,
                          completedTopics: progCompleted,
                          unfinishedTopics: progUnfinished,
                          challenges: progChallenges,
                        }),
                      'Progress report submitted to DOS.'
                    ).then(() => {
                      setProgCompleted('');
                      setProgUnfinished('');
                      setProgChallenges('');
                    });
                  }}
                  className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-yellow-50/50 p-3 rounded-xl border border-yellow-200"
                >
                  <input
                    type="text"
                    required
                    value={progCompleted}
                    onChange={(e) => setProgCompleted(e.target.value)}
                    placeholder="Completed topics..."
                    className="px-3 py-2 rounded-lg border border-stone-200 bg-white text-xs"
                  />
                  <input
                    type="text"
                    value={progUnfinished}
                    onChange={(e) => setProgUnfinished(e.target.value)}
                    placeholder="Unfinished topics..."
                    className="px-3 py-2 rounded-lg border border-stone-200 bg-white text-xs"
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={progChallenges}
                      onChange={(e) => setProgChallenges(e.target.value)}
                      placeholder="Challenges / Workshop needs"
                      className="flex-1 px-3 py-2 rounded-lg border border-stone-200 bg-white text-xs"
                    />
                    <button
                      type="submit"
                      disabled={busy}
                      className="px-3 py-2 rounded-lg bg-green-900 text-yellow-300 text-xs font-bold cursor-pointer shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-2">
                {snapshot.teacherProgressReports.map((pr) => (
                  <div key={pr.id} className="rounded-xl border border-stone-200 p-3 text-xs space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-bold text-green-950">
                        {pr.teacherName} · Covered: {pr.completedTopics}
                      </p>
                      <span
                        className={`px-2 py-0.5 rounded font-bold uppercase text-[10px] ${
                          pr.status === 'reviewed'
                            ? 'bg-green-100 text-green-900'
                            : 'bg-yellow-100 text-amber-900'
                        }`}
                      >
                        {pr.status}
                      </span>
                    </div>
                    <p className="text-stone-600">
                      Remaining: {pr.unfinishedTopics} · Challenges: {pr.challenges}
                    </p>
                    {pr.dosFeedback && (
                      <p className="text-green-900 bg-yellow-50 border border-yellow-200 rounded-lg px-2.5 py-1.5 font-semibold">
                        DOS Feedback: {pr.dosFeedback}
                      </p>
                    )}
                    {isDos && (
                      <div className="flex items-center gap-2 pt-1">
                        <input
                          type="text"
                          value={dosReviewDrafts[pr.id] ?? pr.dosFeedback ?? ''}
                          onChange={(e) =>
                            setDosReviewDrafts((p) => ({ ...p, [pr.id]: e.target.value }))
                          }
                          placeholder="DOS review remarks..."
                          className="flex-1 px-2.5 py-1.5 rounded-lg border border-stone-200 bg-stone-50"
                        />
                        <button
                          type="button"
                          disabled={busy || !(dosReviewDrafts[pr.id] ?? '').trim()}
                          onClick={() =>
                            runAction(
                              () => reviewTeacherProgress(pr.id, dosReviewDrafts[pr.id]),
                              'Marked syllabus progress report reviewed.'
                            )
                          }
                          className="px-3 py-1.5 rounded-lg bg-green-900 text-yellow-300 font-bold cursor-pointer disabled:opacity-50"
                        >
                          Mark Reviewed
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: DOS ACADEMIC STRUCTURE */}
      {tab === 'structure' && isDos && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="rounded-2xl border border-green-900/15 bg-white p-5 space-y-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runAction(
                    () => createAcademicYear({ name: newYearName, isCurrent: false }),
                    'Academic year added.'
                  );
                }}
                className="space-y-2.5"
              >
                <h2 className="text-sm font-extrabold text-green-950">Academic Years &amp; Terms</h2>
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    value={newYearName}
                    onChange={(e) => setNewYearName(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs font-mono"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-green-900 text-yellow-300 text-xs font-bold cursor-pointer"
                  >
                    + Add Year
                  </button>
                </div>
                <div className="space-y-1 text-xs">
                  {snapshot.academicYears.map((y) => (
                    <div key={y.id} className="flex justify-between p-2 rounded-lg bg-stone-50">
                      <span className="font-mono font-bold text-green-950">{y.name}</span>
                      <span className="text-green-800 font-semibold">
                        {y.isCurrent ? 'Current Year' : y.status}
                      </span>
                    </div>
                  ))}
                </div>
              </form>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runAction(
                    () =>
                      createAcademicTerm({
                        name: termName,
                        startDate: termStart,
                        endDate: termEnd,
                        isCurrent: false,
                      }),
                    `Added academic term ${termName}.`
                  );
                }}
                className="pt-3 border-t border-stone-200 space-y-2"
              >
                <p className="text-xs font-extrabold text-green-950">Academic Terms</p>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
                  <input
                    type="text"
                    required
                    value={termName}
                    onChange={(e) => setTermName(e.target.value)}
                    placeholder="Term 2"
                    className="px-2.5 py-1.5 rounded-lg border border-stone-200 bg-stone-50"
                  />
                  <input
                    type="date"
                    required
                    value={termStart}
                    onChange={(e) => setTermStart(e.target.value)}
                    className="px-2 py-1.5 rounded-lg border border-stone-200 bg-stone-50 font-mono"
                  />
                  <input
                    type="date"
                    required
                    value={termEnd}
                    onChange={(e) => setTermEnd(e.target.value)}
                    className="px-2 py-1.5 rounded-lg border border-stone-200 bg-stone-50 font-mono"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-lg bg-yellow-400 text-green-950 font-bold cursor-pointer"
                  >
                    + Add Term
                  </button>
                </div>
                <div className="space-y-1 text-xs">
                  {snapshot.academicTerms.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between gap-2 p-2 rounded-lg bg-stone-50"
                    >
                      <span>
                        <strong className="text-green-950">{t.name}</strong> ({t.startDate} →{' '}
                        {t.endDate})
                      </span>
                      {t.isCurrent ? (
                        <span className="px-2 py-0.5 rounded bg-green-100 text-green-900 font-bold text-[11px]">
                          Active Term
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            runAction(
                              () => activateAcademicTerm(t.id),
                              `Activated ${t.name}.`
                            )
                          }
                          className="text-[11px] font-bold text-green-900 underline cursor-pointer"
                        >
                          Activate
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </form>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                runAction(
                  () =>
                    createModule({
                      code: modCode,
                      name: modName,
                      classId: modClassId,
                      teacherId: modTeacherId,
                      totalMarks: Number(modTotalMarks),
                      weeklyPeriods: Number(modPeriods),
                    }),
                  'Module created and assigned to teacher.'
                ).then(() => {
                  setModCode('');
                  setModName('');
                });
              }}
              className="rounded-2xl border border-green-900/15 bg-white p-5 space-y-3"
            >
              <h2 className="text-sm font-extrabold text-green-950">Add Trade Module &amp; Assign Teacher</h2>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  value={modCode}
                  onChange={(e) => setModCode(e.target.value)}
                  placeholder="Code (e.g. SOD-503)"
                  className="px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs font-mono"
                />
                <input
                  type="text"
                  required
                  value={modName}
                  onChange={(e) => setModName(e.target.value)}
                  placeholder="Module Name"
                  className="px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={modClassId}
                  onChange={(e) => setModClassId(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs"
                >
                  {snapshot.classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <select
                  value={modTeacherId}
                  onChange={(e) => setModTeacherId(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs"
                >
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.fullName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  value={modTotalMarks}
                  onChange={(e) => setModTotalMarks(e.target.value)}
                  placeholder="Total Marks"
                  className="px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs font-mono"
                />
                <input
                  type="number"
                  value={modPeriods}
                  onChange={(e) => setModPeriods(e.target.value)}
                  placeholder="Periods/Wk"
                  className="px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs font-mono"
                />
                <button
                  type="submit"
                  className="px-3 py-2 rounded-xl bg-yellow-400 text-green-950 text-xs font-extrabold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 inline mr-1" />
                  Create
                </button>
              </div>

              <div className="pt-3 border-t border-stone-200 space-y-2 max-h-60 overflow-y-auto">
                <p className="text-xs font-extrabold text-green-950">
                  Existing Modules ({snapshot.modules.length})
                </p>
                {snapshot.modules.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-lg border border-stone-200 p-2 text-xs space-y-1.5"
                  >
                    {editingModId === m.id ? (
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          type="text"
                          value={editModName}
                          onChange={(e) => setEditModName(e.target.value)}
                          className="col-span-2 px-2 py-1 rounded border border-stone-300"
                        />
                        <select
                          value={editModTeacherId}
                          onChange={(e) => setEditModTeacherId(e.target.value)}
                          className="px-2 py-1 rounded border border-stone-300"
                        >
                          {teachers.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.fullName}
                            </option>
                          ))}
                        </select>
                        <div className="flex gap-1">
                          <input
                            type="number"
                            value={editModMarks}
                            onChange={(e) => setEditModMarks(e.target.value)}
                            className="w-16 px-2 py-1 rounded border border-stone-300 font-mono"
                          />
                          <input
                            type="number"
                            value={editModPeriods}
                            onChange={(e) => setEditModPeriods(e.target.value)}
                            className="w-12 px-2 py-1 rounded border border-stone-300 font-mono"
                          />
                        </div>
                        <div className="col-span-2 flex gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              runAction(
                                () =>
                                  updateModule(m.id, {
                                    name: editModName,
                                    teacherId: editModTeacherId,
                                    totalMarks: Number(editModMarks),
                                    weeklyPeriods: Number(editModPeriods),
                                  }),
                                `Updated module ${m.code}.`
                              ).then(() => setEditingModId(null))
                            }
                            className="px-2.5 py-1 rounded bg-green-900 text-yellow-300 font-bold cursor-pointer"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingModId(null)}
                            className="px-2.5 py-1 rounded border border-stone-200 font-semibold cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <span className="font-mono font-bold text-green-900">{m.code}</span>{' '}
                          <strong className="text-green-950">{m.name}</strong>
                          <p className="text-[11px] text-stone-500">
                            {m.teacherName} · {m.totalMarks} marks · {m.weeklyPeriods}p/wk
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingModId(m.id);
                              setEditModName(m.name);
                              setEditModTeacherId(m.teacherId);
                              setEditModMarks(String(m.totalMarks));
                              setEditModPeriods(String(m.weeklyPeriods));
                            }}
                            aria-label={`Edit ${m.code}`}
                            className="p-1 rounded border border-stone-200 text-stone-700 cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              runAction(() => deleteModule(m.id), `Removed module ${m.code}.`)
                            }
                            aria-label={`Delete ${m.code}`}
                            className="p-1 rounded border border-red-200 text-red-700 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </form>
          </div>

          <div className="rounded-2xl border border-green-900/15 bg-white p-5 space-y-4">
            <h2 className="text-sm font-extrabold text-green-950">
              Classes &amp; Class Teachers Assignment ({snapshot.classes.length})
            </h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runAction(
                  () =>
                    createSchoolClass({
                      name: clsName,
                      trade: clsTrade,
                      levelName: clsLevel,
                      roomName: clsRoom,
                      classTeacherId: clsTeacherId || undefined,
                    }),
                  `Created class ${clsName}.`
                ).then(() => setClsName(''));
              }}
              className="grid grid-cols-1 sm:grid-cols-6 gap-2 bg-yellow-50/50 border border-yellow-200 rounded-xl p-3 text-xs"
            >
              <input
                type="text"
                required
                value={clsName}
                onChange={(e) => setClsName(e.target.value)}
                placeholder="Class (e.g. L3 SOD A)"
                className="px-2.5 py-2 rounded-lg border border-stone-200 bg-white"
              />
              <select
                value={clsTrade}
                onChange={(e) => setClsTrade(e.target.value as TradeName)}
                className="px-2.5 py-2 rounded-lg border border-stone-200 bg-white"
              >
                {SCHOOL_TRADES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <select
                value={clsLevel}
                onChange={(e) => setClsLevel(e.target.value)}
                className="px-2.5 py-2 rounded-lg border border-stone-200 bg-white"
              >
                <option value="Level 3">Level 3</option>
                <option value="Level 4">Level 4</option>
                <option value="Level 5">Level 5</option>
              </select>
              <input
                type="text"
                required
                value={clsRoom}
                onChange={(e) => setClsRoom(e.target.value)}
                placeholder="Room"
                className="px-2.5 py-2 rounded-lg border border-stone-200 bg-white"
              />
              <select
                value={clsTeacherId}
                onChange={(e) => setClsTeacherId(e.target.value)}
                className="px-2.5 py-2 rounded-lg border border-stone-200 bg-white"
              >
                <option value="">Class Teacher (optional)</option>
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.fullName}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={busy}
                className="px-3 py-2 rounded-lg bg-green-900 text-yellow-300 font-bold cursor-pointer"
              >
                + Add Class
              </button>
            </form>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {snapshot.classes.map((cls) => (
                <div key={cls.id} className="rounded-xl border border-stone-200 p-3 space-y-2 text-xs">
                  <p className="font-extrabold text-green-950">
                    {cls.name} · {cls.trade}
                  </p>
                  <p className="text-stone-600">
                    Room: {cls.roomName} · Class Teacher:{' '}
                    <strong>{cls.classTeacherName ?? 'Unassigned'}</strong>
                  </p>
                  <select
                    value={cls.classTeacherId ?? ''}
                    onChange={(e) =>
                      runAction(
                        () => assignClassTeacher(cls.id, e.target.value),
                        `Assigned class teacher to ${cls.name}.`
                      )
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-stone-200 bg-stone-50 text-xs"
                  >
                    <option value="">Select class teacher...</option>
                    {teachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.fullName}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: NATIONAL EXAMS & ACADEMIC EXCELLENCE PUBLISHER */}
      {tab === 'excellence_exams' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="rounded-2xl border border-green-900/15 bg-white p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-green-950 flex items-center gap-2">
                <Trophy className="w-5 h-5 text-yellow-500" />
                Public Academic Excellence Publisher
              </h2>
            </div>
            <p className="text-xs text-stone-600">
              Calculate and publish verified Top 10 and Best Student Per Trade lists directly onto the public Garden TVET website (private registration numbers stay hidden).
            </p>
            {isDos && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    runAction(
                      () => publishExcellence('top_10'),
                      'Published Top 10 Academic Excellence to Public Website!'
                    )
                  }
                  className="px-4 py-2.5 rounded-xl bg-green-900 text-yellow-300 text-xs font-bold cursor-pointer"
                >
                  Publish Top 10 Overall
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    runAction(
                      () => publishExcellence('best_per_trade'),
                      'Published Best Student Per Trade to Public Website!'
                    )
                  }
                  className="px-4 py-2.5 rounded-xl bg-yellow-400 text-green-950 text-xs font-extrabold cursor-pointer"
                >
                  Publish Best Per Trade
                </button>
              </div>
            )}

            <div className="space-y-2 pt-2 border-t border-stone-100">
              {snapshot.excellencePublications.map((pub) => (
                <div key={pub.id} className="rounded-xl bg-yellow-50/60 border border-yellow-200 p-3 text-xs">
                  <p className="font-bold text-green-950">
                    {pub.mode === 'top_10' ? 'Top 10 School Ranking' : 'Best Per Trade'} ·{' '}
                    {pub.entries.length} honorees
                  </p>
                  <p className="text-stone-600">
                    Approved by {pub.approvedByName} · {formatShortDateTime(pub.publishedAt)}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-green-900/15 bg-white p-5 space-y-4">
            <h2 className="text-base font-extrabold text-green-950 flex items-center gap-2">
              <Award className="w-5 h-5 text-green-800" />
              RTB National Examination Candidates ({snapshot.nationalExamCandidates.length})
            </h2>
            {isDos && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runAction(
                    () =>
                      registerNationalExamCandidate({
                        studentId: natStudentId,
                        indexNumber: natIndexNo,
                        readinessStatus: 'ready',
                      }),
                    'Registered student for RTB national exam.'
                  ).then(() => setNatIndexNo(''));
                }}
                className="flex flex-col sm:flex-row gap-2"
              >
                <select
                  value={natStudentId}
                  onChange={(e) => setNatStudentId(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs"
                >
                  {snapshot.students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName} ({s.trade} · {s.levelName})
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  value={natIndexNo}
                  onChange={(e) => setNatIndexNo(e.target.value)}
                  placeholder="RTB Index (e.g. RTB-2026-NG-019)"
                  className="px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs font-mono"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-green-900 text-yellow-300 text-xs font-bold cursor-pointer"
                >
                  Register
                </button>
              </form>
            )}

            <div className="space-y-2">
              {snapshot.nationalExamCandidates.map((c) => (
                <div
                  key={c.id}
                  className="rounded-xl border border-stone-200 p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <p className="font-bold text-green-950">{c.studentName}</p>
                    <p className="text-stone-600">
                      {c.trade} · {c.levelName} ·{' '}
                      <span className="font-mono font-semibold">{c.indexNumber}</span>
                    </p>
                  </div>
                  {isDos ? (
                    <div className="flex items-center gap-1.5">
                      <select
                        aria-label={`Registration status for ${c.studentName}`}
                        value={c.registrationStatus}
                        onChange={(e) =>
                          runAction(
                            () =>
                              updateNationalExamCandidate(c.id, {
                                registrationStatus: e.target.value as any,
                              }),
                            `Updated registration status for ${c.studentName}.`
                          )
                        }
                        className="px-2 py-1 rounded-lg border border-stone-200 bg-stone-50 text-[11px] font-bold"
                      >
                        <option value="registered">Registered</option>
                        <option value="pending_docs">Pending Docs</option>
                        <option value="verified">Verified</option>
                      </select>
                      <select
                        aria-label={`Readiness status for ${c.studentName}`}
                        value={c.readinessStatus}
                        onChange={(e) =>
                          runAction(
                            () =>
                              updateNationalExamCandidate(c.id, {
                                readinessStatus: e.target.value as any,
                              }),
                            `Updated readiness status for ${c.studentName}.`
                          )
                        }
                        className="px-2 py-1 rounded-lg border border-stone-200 bg-yellow-50 text-[11px] font-bold"
                      >
                        <option value="ready">Ready</option>
                        <option value="needs_support">Needs Support</option>
                      </select>
                    </div>
                  ) : (
                    <span className="font-bold text-green-800 uppercase">{c.readinessStatus}</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
