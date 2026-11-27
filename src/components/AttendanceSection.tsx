import { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCheck,
  CheckCircle2,
  ClipboardList,
  Download,
  History,
  Search,
  UserCheck,
  UserX,
} from 'lucide-react';
import { correctAttendanceRecord, submitClassAttendance } from '../api/client';
import {
  canRolePerformAction,
  computeAttendanceSummary,
  computeRepeatedAbsences,
} from '../shared/schoolRules';
import {
  SCHOOL_TRADES,
  type SchoolSnapshot,
  type SessionUser,
  type TradeName,
} from '../shared/types';

interface AttendanceSectionProps {
  snapshot: SchoolSnapshot;
  user: SessionUser;
  selectedChildId?: string;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export function AttendanceSection({
  snapshot,
  user,
  selectedChildId,
  onRefresh,
  onNotify,
}: AttendanceSectionProps) {
  const todayIso = new Date().toISOString().slice(0, 10);
  const [dateFilter, setDateFilter] = useState(todayIso);
  const [tradeFilter, setTradeFilter] = useState<'all' | TradeName>('all');
  const [levelFilter, setLevelFilter] = useState('all');

  const canRecord = canRolePerformAction(user.role, 'record_attendance');
  const canCorrect = canRolePerformAction(user.role, 'correct_attendance');
  const canSubmitRollCall = canRecord || canCorrect;
  const isOversight = canRolePerformAction(user.role, 'view_school_attendance');
  const isParentOrStudent = user.role === 'parent' || user.role === 'student';

  const myClasses = useMemo(() => {
    if (user.role === 'teacher') {
      const assigned = snapshot.classes.filter((c) => c.classTeacherId === user.id);
      return assigned.length > 0 ? assigned : snapshot.classes;
    }
    return snapshot.classes;
  }, [snapshot.classes, user.id, user.role]);

  const [selectedClassId, setSelectedClassId] = useState(myClasses[0]?.id ?? '');
  const activeClass = myClasses.find((c) => c.id === selectedClassId) ?? myClasses[0];
  const classStudents = useMemo(
    () =>
      snapshot.students.filter(
        (s) => s.classId === activeClass?.id && s.studentStatus === 'active'
      ),
    [snapshot.students, activeClass?.id]
  );

  // Roll call search & filter
  const [rollSearch, setRollSearch] = useState('');
  const [rollFilter, setRollFilter] = useState<'all' | 'present' | 'absent' | 'unmarked'>('all');

  // Repeated absence & student history oversight
  const [minAbsences, setMinAbsences] = useState(1);
  const [historyStudentId, setHistoryStudentId] = useState(snapshot.students[0]?.id ?? '');

  // Local marks map: studentId -> 'present' | 'absent'
  const [statusMap, setStatusMap] = useState<Record<string, 'present' | 'absent'>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [correctingRecordId, setCorrectingRecordId] = useState<string | null>(null);
  const [correctionReason, setCorrectionReason] = useState('');
  const [correctionStatus, setCorrectionStatus] = useState<'present' | 'absent'>('present');

  const summary = useMemo(
    () =>
      computeAttendanceSummary({
        date: dateFilter,
        students: snapshot.students,
        classes: snapshot.classes,
        attendanceRecords: snapshot.attendanceRecords,
        submissions: snapshot.attendanceSubmissions,
        tradeFilter,
        levelFilter,
      }),
    [
      dateFilter,
      snapshot.students,
      snapshot.classes,
      snapshot.attendanceRecords,
      snapshot.attendanceSubmissions,
      tradeFilter,
      levelFilter,
    ]
  );

  const repeatedAbsences = useMemo(
    () =>
      computeRepeatedAbsences({
        students: snapshot.students,
        attendanceRecords: snapshot.attendanceRecords,
        minAbsences,
      }),
    [snapshot.students, snapshot.attendanceRecords, minAbsences]
  );

  const getEffectiveStatus = (studentId: string): 'present' | 'absent' | undefined => {
    if (statusMap[studentId]) return statusMap[studentId];
    const rec = snapshot.attendanceRecords.find(
      (r) => r.studentId === studentId && r.date === dateFilter && r.classId === activeClass?.id
    );
    return rec?.status;
  };

  const filteredClassStudents = useMemo(() => {
    const q = rollSearch.trim().toLowerCase();
    return classStudents.filter((stu) => {
      const effective = getEffectiveStatus(stu.id);
      if (rollFilter === 'present' && effective !== 'present') return false;
      if (rollFilter === 'absent' && effective !== 'absent') return false;
      if (rollFilter === 'unmarked' && effective !== undefined) return false;
      if (!q) return true;
      return (
        stu.fullName.toLowerCase().includes(q) ||
        stu.admissionNo.toLowerCase().includes(q) ||
        stu.dormitory.toLowerCase().includes(q)
      );
    });
  }, [classStudents, rollSearch, rollFilter, statusMap, snapshot.attendanceRecords, dateFilter, activeClass?.id]);

  const handleMarkAllPresent = () => {
    const next: Record<string, 'present' | 'absent'> = { ...statusMap };
    classStudents.forEach((s) => {
      next[s.id] = 'present';
    });
    setStatusMap(next);
  };

  const handleSubmitClassRegister = async () => {
    if (!activeClass) return;
    setError(null);
    const unmarked = classStudents.filter((s) => !getEffectiveStatus(s.id));
    if (unmarked.length > 0) {
      setError(
        `${unmarked.length} student(s) are still Unmarked. Mark every student Present/Absent or click "Mark All Present" before submitting.`
      );
      return;
    }
    setBusy(true);
    try {
      const entries = classStudents.map((s) => ({
        studentId: s.id,
        status: getEffectiveStatus(s.id) ?? 'present',
      }));
      const res = await submitClassAttendance({
        classId: activeClass.id,
        date: dateFilter,
        entries,
      });
      await onRefresh();
      onNotify(
        `Submitted ${activeClass.name} attendance (${res.presentCount} present, ${res.absentCount} absent). Parent SMS sent for absences.`
      );
    } catch (err: any) {
      setError(err.message || 'Attendance submission failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!correctingRecordId) return;
    setBusy(true);
    setError(null);
    try {
      await correctAttendanceRecord(correctingRecordId, {
        status: correctionStatus,
        reason: correctionReason,
      });
      setCorrectingRecordId(null);
      setCorrectionReason('');
      await onRefresh();
      onNotify('Audited attendance correction saved.');
    } catch (err: any) {
      setError(err.message || 'Could not save correction.');
    } finally {
      setBusy(false);
    }
  };

  const handleExportCsv = () => {
    const header = ['Class', 'Trade', 'Total', 'Present', 'Absent', 'Unmarked', 'Submitted'];
    const rows = summary.byClass.map((c) => [
      `"${c.schoolClass.name}"`,
      `"${c.schoolClass.trade}"`,
      c.total,
      c.present,
      c.absent,
      c.unmarked,
      c.submitted ? 'Submitted' : 'Pending',
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `garden-tss-attendance-${dateFilter}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Parent or Student personal timeline view
  if (isParentOrStudent) {
    const targetStudent =
      user.role === 'parent'
        ? snapshot.students.find((s) => s.id === selectedChildId) ?? snapshot.students[0]
        : snapshot.students[0];
    const records = targetStudent
      ? snapshot.attendanceRecords.filter((r) => r.studentId === targetStudent.id)
      : [];
    const presentCount = records.filter((r) => r.status === 'present').length;
    const absentCount = records.filter((r) => r.status === 'absent').length;

    return (
      <div className="space-y-5">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-green-950">
            Attendance Summary &amp; Daily Record
          </h1>
          <p className="text-sm text-stone-600 mt-0.5">
            {targetStudent
              ? `${targetStudent.fullName} (${targetStudent.admissionNo} · ${targetStudent.className})`
              : 'Your verified attendance logs'}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-green-900/15 bg-white p-5">
            <p className="text-xs font-bold text-stone-500">Days Recorded Present</p>
            <p className="text-2xl font-extrabold font-mono text-green-900 mt-1">{presentCount}</p>
          </div>
          <div className="rounded-2xl border border-green-900/15 bg-white p-5">
            <p className="text-xs font-bold text-stone-500">Absences Logged</p>
            <p className="text-2xl font-extrabold font-mono text-red-700 mt-1">{absentCount}</p>
          </div>
          <div className="rounded-2xl border border-yellow-300 bg-yellow-50/70 p-5">
            <p className="text-xs font-bold text-green-950">Attendance Rate</p>
            <p className="text-2xl font-extrabold font-mono text-green-950 mt-1">
              {records.length > 0 ? Math.round((presentCount / records.length) * 100) : 100}%
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-green-900/15 bg-white divide-y divide-stone-100">
          {records.length === 0 ? (
            <p className="p-8 text-center text-sm text-stone-500">
              No attendance records logged yet.
            </p>
          ) : (
            records.map((rec) => (
              <div key={rec.id} className="p-4 flex items-center justify-between text-xs sm:text-sm">
                <div>
                  <p className="font-bold text-green-950 font-mono">{rec.date}</p>
                  <p className="text-xs text-stone-500">Recorded by {rec.markedByName}</p>
                </div>
                <span
                  className={`px-3 py-1 rounded-lg text-xs font-bold uppercase ${
                    rec.status === 'present'
                      ? 'bg-green-100 text-green-900'
                      : 'bg-red-100 text-red-700'
                  }`}
                >
                  {rec.status}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  const historyStudent =
    snapshot.students.find((s) => s.id === historyStudentId) ?? snapshot.students[0];
  const historyRecords = historyStudent
    ? snapshot.attendanceRecords
        .filter((r) => r.studentId === historyStudent.id)
        .sort((a, b) => b.date.localeCompare(a.date))
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-green-950">
            School &amp; Class Attendance
          </h1>
          <p className="text-sm text-stone-600 mt-0.5">
            Strict separation of Present, Absent, and Unmarked students with Male/Female analytics &amp; audited corrections.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            aria-label="Select attendance date"
            className="px-3 py-2 min-h-[42px] rounded-xl border border-stone-200 bg-white text-xs font-mono font-semibold"
          />
          {isOversight && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[42px] rounded-xl border border-green-900/20 bg-white hover:bg-yellow-50 text-xs font-bold text-green-950 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Export CSV
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}

      {/* School-Wide Oversight KPI Strip (DOS, DOD, Representer, Adviser, Patron, Matron) */}
      {isOversight && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="rounded-2xl border border-green-900/15 bg-white p-4">
              <p className="text-xs font-semibold text-stone-500">Total Active Students</p>
              <p className="text-2xl font-extrabold font-mono text-green-950 mt-1">
                {summary.totalStudents}
              </p>
              <p className="text-[11px] text-stone-500 mt-0.5">
                M: {summary.maleTotal} · F: {summary.femaleTotal}
              </p>
            </div>
            <div className="rounded-2xl border border-green-900/15 bg-white p-4">
              <p className="text-xs font-semibold text-green-800">Present Today</p>
              <p className="text-2xl font-extrabold font-mono text-green-900 mt-1">
                {summary.presentCount}
              </p>
              <p className="text-[11px] text-stone-500 mt-0.5">
                M: {summary.malePresent} · F: {summary.femalePresent}
              </p>
            </div>
            <div className="rounded-2xl border border-red-200 bg-red-50/40 p-4">
              <p className="text-xs font-semibold text-red-700">Absent Today</p>
              <p className="text-2xl font-extrabold font-mono text-red-700 mt-1">
                {summary.absentCount}
              </p>
              <p className="text-[11px] text-stone-500 mt-0.5">
                M: {summary.maleAbsent} · F: {summary.femaleAbsent}
              </p>
            </div>
            <div className="rounded-2xl border border-yellow-300 bg-yellow-50/80 p-4">
              <p className="text-xs font-semibold text-amber-900">Unmarked (Pending)</p>
              <p className="text-2xl font-extrabold font-mono text-amber-900 mt-1">
                {summary.unmarkedCount}
              </p>
              <p className="text-[11px] text-amber-800 mt-0.5">Never counted as absent</p>
            </div>
            <div className="rounded-2xl border border-green-900/15 bg-green-950 text-white p-4">
              <p className="text-xs font-semibold text-yellow-300">Class Submissions</p>
              <p className="text-2xl font-extrabold font-mono text-white mt-1">
                {summary.submittedClassesCount}/{summary.byClass.length}
              </p>
              <p className="text-[11px] text-green-200 mt-0.5">
                {summary.pendingClassesCount} class(es) pending
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 bg-white border border-green-900/15 rounded-2xl p-3">
            <select
              value={tradeFilter}
              onChange={(e) => setTradeFilter(e.target.value as 'all' | TradeName)}
              aria-label="Filter attendance summary by trade"
              className="px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs font-semibold"
            >
              <option value="all">All 3 Trades</option>
              {SCHOOL_TRADES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <select
              value={levelFilter}
              onChange={(e) => setLevelFilter(e.target.value)}
              aria-label="Filter attendance summary by level"
              className="px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs font-semibold"
            >
              <option value="all">All Levels</option>
              <option value="Level 3">Level 3</option>
              <option value="Level 4">Level 4</option>
              <option value="Level 5">Level 5</option>
            </select>
            {summary.incompleteGenderCount > 0 && (
              <span className="text-xs text-amber-800 font-semibold flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" />
                {summary.incompleteGenderCount} student profile(s) missing gender data
              </span>
            )}
          </div>

          {/* Class-by-Class Attendance Submission Status */}
          <div className="rounded-2xl border border-green-900/15 bg-white overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-green-900/10 bg-yellow-50/70 text-green-950 font-bold">
                  <th className="py-3 px-4">Class &amp; Teacher</th>
                  <th className="py-3 px-4">Total</th>
                  <th className="py-3 px-4">Present</th>
                  <th className="py-3 px-4">Absent</th>
                  <th className="py-3 px-4">Unmarked</th>
                  <th className="py-3 px-4">M / F Breakdown</th>
                  <th className="py-3 px-4 text-right">Status &amp; Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {summary.byClass.map((row) => (
                  <tr key={row.schoolClass.id}>
                    <td className="py-3 px-4">
                      <p className="font-bold text-green-950">{row.schoolClass.name}</p>
                      <p className="text-stone-500">
                        {row.schoolClass.trade} · {row.schoolClass.classTeacherName ?? 'Unassigned'}
                      </p>
                    </td>
                    <td className="py-3 px-4 font-mono font-bold">{row.total}</td>
                    <td className="py-3 px-4 font-mono font-bold text-green-800">{row.present}</td>
                    <td className="py-3 px-4 font-mono font-bold text-red-700">{row.absent}</td>
                    <td className="py-3 px-4 font-mono font-bold text-amber-700">{row.unmarked}</td>
                    <td className="py-3 px-4 text-stone-600">
                      Present: {row.malePresent}M / {row.femalePresent}F
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        {row.submitted ? (
                          <span className="inline-flex items-center gap-1 text-green-800 font-bold">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Submitted
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-amber-800 font-bold">
                            <ClipboardList className="w-3.5 h-3.5" />
                            Pending Register
                          </span>
                        )}
                        {canSubmitRollCall && (
                          <button
                            type="button"
                            onClick={() => setSelectedClassId(row.schoolClass.id)}
                            className="px-2.5 py-1 rounded-lg border border-green-900/20 bg-yellow-50 hover:bg-yellow-100 text-[11px] font-bold text-green-950 cursor-pointer"
                          >
                            {canCorrect && !canRecord ? 'Substitute' : 'Open'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Class Teacher / DOS & DOD Substitute Daily Roll Call Register */}
      {canSubmitRollCall && activeClass && (
        <section className="rounded-2xl border border-green-900/15 bg-white overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-green-900/10 bg-yellow-50/50 flex flex-col gap-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-extrabold text-green-950">
                    Daily Attendance Register — {activeClass.name}
                  </h2>
                  {canCorrect && !canRecord && (
                    <span className="px-2.5 py-0.5 rounded-full bg-green-900 text-yellow-300 text-[11px] font-bold">
                      DOS / DOD Substitute Roll Call
                    </span>
                  )}
                </div>
                <p className="text-xs text-stone-600">
                  Mark each student Present or Absent before submitting. Absence triggers Africa&apos;s Talking parent SMS.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {myClasses.length > 1 && (
                  <select
                    value={activeClass.id}
                    onChange={(e) => setSelectedClassId(e.target.value)}
                    aria-label="Select class for roll call"
                    className="px-3 py-2 rounded-xl border border-stone-200 bg-white text-xs font-semibold"
                  >
                    {myClasses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                )}
                <button
                  type="button"
                  onClick={handleMarkAllPresent}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-green-900/20 bg-white hover:bg-yellow-50 text-xs font-bold text-green-950 cursor-pointer"
                >
                  <CheckCheck className="w-4 h-4 text-green-800" />
                  Mark All Present
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleSubmitClassRegister}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-green-900 hover:bg-green-800 disabled:opacity-50 text-yellow-300 text-xs font-extrabold cursor-pointer"
                >
                  {busy ? 'Submitting...' : 'Submit Class Attendance'}
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="relative flex-1 max-w-xs">
                <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={rollSearch}
                  onChange={(e) => setRollSearch(e.target.value)}
                  placeholder="Search student, ID, dormitory..."
                  aria-label="Search students in class roll call"
                  className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-stone-200 bg-white text-xs"
                />
              </div>
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white border border-green-900/10 self-start">
                {(['all', 'present', 'absent', 'unmarked'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setRollFilter(f)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold capitalize cursor-pointer ${
                      rollFilter === f
                        ? 'bg-green-900 text-yellow-300'
                        : 'text-stone-600 hover:text-green-950'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="divide-y divide-stone-100">
            {filteredClassStudents.length === 0 ? (
              <p className="p-6 text-center text-xs text-stone-500">
                No students in {activeClass.name} match the selected filter.
              </p>
            ) : (
              filteredClassStudents.map((stu) => {
                const currentStatus = getEffectiveStatus(stu.id);
                const existingRecord = snapshot.attendanceRecords.find(
                  (r) =>
                    r.studentId === stu.id && r.date === dateFilter && r.classId === activeClass.id
                );

                return (
                  <div
                    key={stu.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-bold text-green-950">{stu.fullName}</p>
                      <p className="text-xs text-stone-600">
                        <span className="font-mono">{stu.admissionNo}</span> · {stu.gender} ·{' '}
                        {stu.dormitory}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setStatusMap((prev) => ({ ...prev, [stu.id]: 'present' }))
                        }
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                          currentStatus === 'present'
                            ? 'bg-green-900 text-yellow-300'
                            : 'border border-stone-200 bg-stone-50 text-stone-700'
                        }`}
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        Present
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setStatusMap((prev) => ({ ...prev, [stu.id]: 'absent' }))
                        }
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                          currentStatus === 'absent'
                            ? 'bg-red-700 text-white'
                            : 'border border-stone-200 bg-stone-50 text-stone-700'
                        }`}
                      >
                        <UserX className="w-3.5 h-3.5" />
                        Absent
                      </button>
                      {!currentStatus && (
                        <span className="text-[11px] font-bold text-amber-700 px-2">Unmarked</span>
                      )}
                      {existingRecord && canCorrect && (
                        <button
                          type="button"
                          onClick={() => {
                            setCorrectingRecordId(existingRecord.id);
                            setCorrectionStatus(
                              existingRecord.status === 'present' ? 'absent' : 'present'
                            );
                          }}
                          className="text-xs font-bold text-green-900 underline ml-2 cursor-pointer"
                        >
                          Audit Correct
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* Audited Attendance Correction Dialog */}
      {correctingRecordId && canCorrect && (
        <form
          onSubmit={handleSaveCorrection}
          className="rounded-2xl border border-amber-300 bg-amber-50 p-4 space-y-3"
        >
          <h3 className="text-sm font-extrabold text-green-950">
            Audited Attendance Correction
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              value={correctionStatus}
              onChange={(e) => setCorrectionStatus(e.target.value as 'present' | 'absent')}
              className="px-3 py-2 rounded-xl border border-stone-300 bg-white text-xs font-bold"
            >
              <option value="present">Change to Present</option>
              <option value="absent">Change to Absent</option>
            </select>
            <input
              type="text"
              required
              value={correctionReason}
              onChange={(e) => setCorrectionReason(e.target.value)}
              placeholder="Mandatory audit reason (e.g. Verified at infirmary)"
              className="sm:col-span-2 px-3 py-2 rounded-xl border border-stone-300 bg-white text-xs"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCorrectingRecordId(null)}
              className="px-3 py-1.5 rounded-lg border border-stone-300 bg-white text-xs font-bold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-1.5 rounded-lg bg-green-900 text-yellow-300 text-xs font-bold cursor-pointer"
            >
              Save Audited Correction
            </button>
          </div>
        </form>
      )}

      {/* Repeated Absence Report & Student Attendance History (Oversight) */}
      {isOversight && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <section className="rounded-2xl border border-green-900/15 bg-white p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-extrabold text-green-950">
                  Repeated Absence Alert Report ({repeatedAbsences.length})
                </h2>
                <p className="text-xs text-stone-500">
                  Students flagged across all logged dates for follow-up by DOS/DOD.
                </p>
              </div>
              <select
                value={minAbsences}
                onChange={(e) => setMinAbsences(Number(e.target.value))}
                aria-label="Minimum absences threshold"
                className="px-2.5 py-1.5 rounded-xl border border-stone-200 bg-stone-50 text-xs font-bold"
              >
                <option value={1}>1+ Absences</option>
                <option value={2}>2+ Absences</option>
                <option value={3}>3+ Absences</option>
                <option value={5}>5+ Absences</option>
              </select>
            </div>
            {repeatedAbsences.length === 0 ? (
              <p className="text-xs text-stone-500 py-4">
                No students meet the selected absence threshold.
              </p>
            ) : (
              <div className="divide-y divide-stone-100 max-h-72 overflow-y-auto">
                {repeatedAbsences.map((item) => (
                  <div
                    key={item.student.id}
                    className="py-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <p className="font-bold text-green-950">
                        {item.student.fullName}{' '}
                        <span className="font-mono text-stone-500">({item.student.className})</span>
                      </p>
                      <p className="text-stone-500 font-mono text-[11px]">
                        Absent dates: {item.absentDates.slice(0, 4).join(', ')}
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-red-100 text-red-700 font-mono font-extrabold shrink-0">
                      {item.absentCount} Absent
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-green-900/15 bg-white p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-green-950 flex items-center gap-1.5">
                <History className="w-4 h-4 text-green-800" />
                Individual Student Attendance History
              </h2>
              <select
                value={historyStudent?.id ?? ''}
                onChange={(e) => setHistoryStudentId(e.target.value)}
                aria-label="Select student attendance history"
                className="px-3 py-1.5 rounded-xl border border-stone-200 bg-stone-50 text-xs font-semibold max-w-[220px]"
              >
                {snapshot.students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName} ({s.admissionNo})
                  </option>
                ))}
              </select>
            </div>
            {historyRecords.length === 0 ? (
              <p className="text-xs text-stone-500 py-4">
                No historical attendance logs for {historyStudent?.fullName ?? 'selected student'}.
              </p>
            ) : (
              <div className="divide-y divide-stone-100 max-h-72 overflow-y-auto text-xs">
                {historyRecords.map((rec) => (
                  <div key={rec.id} className="py-2 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-mono font-bold text-green-950">{rec.date}</p>
                      <p className="text-stone-500">
                        Marked by {rec.markedByName}
                        {rec.correctionReason ? ` · Correction: ${rec.correctionReason}` : ''}
                      </p>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded font-bold uppercase ${
                        rec.status === 'present'
                          ? 'bg-green-100 text-green-900'
                          : 'bg-red-100 text-red-700'
                      }`}
                    >
                      {rec.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
