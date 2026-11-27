import { useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Award,
  Download,
  MessageSquare,
  Plus,
  Search,
} from 'lucide-react';
import { updateDisciplineCaseStatus } from '../api/client';
import {
  canRolePerformAction,
  computeDisciplineSummaryByTrade,
  formatShortDateTime,
  getConductStanding,
} from '../shared/schoolRules';
import type { CaseStatus, SchoolSnapshot, SessionUser } from '../shared/types';
import { ConductRing } from './ConductRing';

interface DisciplineSectionProps {
  snapshot: SchoolSnapshot;
  user: SessionUser;
  onOpenDisciplineModal: (preselectedStudentId?: string) => void;
  onRefresh?: () => Promise<void>;
}

export function DisciplineSection({
  snapshot,
  user,
  onOpenDisciplineModal,
  onRefresh,
}: DisciplineSectionProps) {
  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState<
    'all' | 'minor' | 'moderate' | 'major' | 'commendation'
  >('all');
  const canUpdateCase = canRolePerformAction(user.role, 'update_discipline_case');

  const studentMap = new Map(snapshot.students.map((s) => [s.id, s]));
  const parentMap = new Map(snapshot.parents.map((p) => [p.id, p]));
  const canRecord = canRolePerformAction(user.role, 'record_discipline');

  const tradeSummary = useMemo(
    () => computeDisciplineSummaryByTrade(snapshot.students, snapshot.disciplineRecords),
    [snapshot.students, snapshot.disciplineRecords]
  );

  const probationStudents = useMemo(
    () =>
      snapshot.students
        .filter((s) => s.studentStatus === 'active' && s.conductScore < 75)
        .sort((a, b) => a.conductScore - b.conductScore),
    [snapshot.students]
  );

  const filteredStudents = snapshot.students.filter((s) => {
    if (!search.trim()) return true;
    const text = `${s.fullName} ${s.admissionNo} ${s.trade} ${s.levelName}`.toLowerCase();
    return text.includes(search.trim().toLowerCase());
  });

  const filteredRecords = snapshot.disciplineRecords.filter((rec) => {
    if (severityFilter !== 'all' && rec.severity !== severityFilter) return false;
    if (search.trim()) {
      const stu = studentMap.get(rec.studentId);
      const text = `${stu?.fullName ?? ''} ${stu?.trade ?? ''} ${rec.title} ${rec.category} ${rec.description}`.toLowerCase();
      if (!text.includes(search.trim().toLowerCase())) return false;
    }
    return true;
  });

  const handleExportCsv = () => {
    const header = [
      'Student',
      'Reg No',
      'Trade',
      'Title',
      'Category',
      'Severity',
      'Points Delta',
      'Score Before',
      'Score After',
      'Case Status',
      'Action Taken',
      'Recorded By',
      'Created At',
    ];
    const rows = filteredRecords.map((rec) => {
      const stu = studentMap.get(rec.studentId);
      return [
        `"${stu?.fullName ?? rec.studentId}"`,
        stu?.admissionNo ?? '',
        `"${stu?.trade ?? ''}"`,
        `"${rec.title}"`,
        `"${rec.category}"`,
        rec.severity,
        rec.pointsDelta,
        rec.scoreBefore,
        rec.scoreAfter,
        rec.caseStatus,
        `"${rec.actionTaken}"`,
        `"${rec.recordedByName}"`,
        rec.createdAt,
      ];
    });
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `garden-tss-discipline-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-green-950">
            Student Discipline &amp; Conduct
          </h1>
          <p className="text-sm text-stone-600 mt-0.5">
            Every mistake reduces conduct points and immediately sends an Africa&apos;s Talking SMS to the linked parent.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 min-h-[44px] rounded-xl border border-green-900/20 bg-white hover:bg-yellow-50 text-xs font-bold text-green-950 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            Export Cases CSV
          </button>
          {canRecord && (
            <button
              type="button"
              onClick={() => onOpenDisciplineModal()}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-green-900 hover:bg-green-800 text-yellow-300 text-sm font-bold whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Log Mistake / Conduct Entry
            </button>
          )}
        </div>
      </div>

      {/* Trade Conduct Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {tradeSummary.map((t) => (
          <div
            key={t.trade}
            className="rounded-2xl border border-green-900/15 bg-white p-4 space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-extrabold text-green-950">{t.trade}</p>
              <span className="font-mono text-sm font-extrabold text-green-900">
                {t.avgConduct}/100 avg
              </span>
            </div>
            <p className="text-xs text-stone-600">
              {t.studentCount} students · {t.incidentsCount} deduction(s) ·{' '}
              <span className={t.openCasesCount > 0 ? 'text-red-700 font-bold' : 'font-semibold'}>
                {t.openCasesCount} open case(s)
              </span>
            </p>
          </div>
        ))}
      </div>

      {/* Critical / Probation Repeat Alert Strip (< 75 Conduct) */}
      {probationStudents.length > 0 && (
        <div className="rounded-2xl border border-red-200 bg-red-50/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-extrabold text-red-800 uppercase tracking-wide">
                Critical / Probation Conduct Alert ({probationStudents.length} student{probationStudents.length > 1 ? 's' : ''} below 75/100)
              </p>
              <p className="text-xs text-red-900 mt-1">
                {probationStudents
                  .map((s) => `${s.fullName} (${s.conductScore}/100 · ${s.className})`)
                  .join(' · ')}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white border border-green-900/15 rounded-2xl p-3">
        <div
          className="flex items-center gap-1 overflow-x-auto pb-1 md:pb-0"
          role="tablist"
          aria-label="Filter conduct entries by severity"
        >
          {(
            [
              { id: 'all', label: 'All Entries' },
              { id: 'major', label: 'Major' },
              { id: 'moderate', label: 'Moderate' },
              { id: 'minor', label: 'Minor' },
              { id: 'commendation', label: 'Commendations' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={severityFilter === tab.id}
              onClick={() => setSeverityFilter(tab.id)}
              className={`px-3 py-2 min-h-[40px] rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                severityFilter === tab.id
                  ? 'bg-green-900 text-white'
                  : 'text-stone-600 hover:bg-yellow-50 hover:text-green-950'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search
            className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search student, trade, mistake..."
            aria-label="Search discipline records"
            className="w-full pl-9 pr-3 py-2 min-h-[40px] text-sm rounded-lg border border-stone-200 bg-stone-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-green-800"
          />
        </div>
      </div>

      {/* Student Conduct Scorecards */}
      <section aria-label="Student conduct scores">
        <h2 className="text-sm font-bold text-green-950 mb-3">
          Student Conduct Scores
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {filteredStudents.map((student) => {
            const parent = parentMap.get(student.parentId);
            const standing = getConductStanding(student.conductScore);
            return (
              <div
                key={student.id}
                className={`rounded-2xl border bg-white p-4 flex items-center justify-between gap-3 ${
                  student.conductScore < 75 ? 'border-red-300 bg-red-50/20' : 'border-green-900/15'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-green-950 truncate">
                    {student.fullName}
                  </p>
                  <p className="text-xs text-stone-600 truncate">
                    {student.trade} · {student.levelName}
                  </p>
                  <p className="text-xs text-stone-500 mt-0.5">{standing}</p>
                  <p className="text-[11px] font-mono text-stone-400 mt-0.5 truncate tabular-nums">
                    {parent?.phoneNumber ?? '-'}
                  </p>
                  {canRecord && (
                    <button
                      type="button"
                      onClick={() => onOpenDisciplineModal(student.id)}
                      className="mt-2 text-xs font-bold text-red-700 hover:text-red-800 underline underline-offset-2 cursor-pointer"
                    >
                      Report Mistake
                    </button>
                  )}
                </div>
                <ConductRing score={student.conductScore} size={56} strokeWidth={5} />
              </div>
            );
          })}
        </div>
      </section>

      {/* Chronological Timeline */}
      <section aria-label="Discipline and conduct timeline" className="space-y-3">
        <h2 className="text-sm font-bold text-green-950">
          Conduct Deductions &amp; Parent SMS Records
        </h2>

        {filteredRecords.length === 0 ? (
          <div className="rounded-2xl border border-green-900/15 bg-white p-10 text-center">
            <Award className="w-8 h-8 text-green-700 mx-auto" aria-hidden="true" />
            <h3 className="mt-3 text-base font-bold text-green-950">
              No conduct entries found
            </h3>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredRecords.map((rec) => {
              const student = studentMap.get(rec.studentId);
              const parent = student ? parentMap.get(student.parentId) : undefined;
              const isDeduction = rec.pointsDelta < 0;

              return (
                <article
                  key={rec.id}
                  className="rounded-2xl border border-green-900/15 bg-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
                >
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-bold ${
                          isDeduction ? 'text-red-700' : 'text-green-800'
                        }`}
                      >
                        {isDeduction ? (
                          <AlertOctagon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        ) : (
                          <Award className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        )}
                        {isDeduction ? `${rec.pointsDelta} pts` : `+${rec.pointsDelta} pts`}
                      </span>
                      <h3 className="text-base font-bold text-green-950">
                        {rec.title}
                      </h3>
                      <span className="text-xs text-stone-600">
                        {student?.fullName} · {student?.trade}
                      </span>
                    </div>

                    <p className="text-sm text-stone-700">{rec.description}</p>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-500 tabular-nums">
                      <span>{rec.category}</span>
                      <span>·</span>
                      <span>Location: {rec.location}</span>
                      <span>·</span>
                      <span>
                        Conduct:{' '}
                        <strong className="font-mono text-green-950">
                          {rec.scoreBefore} → {rec.scoreAfter}/100
                        </strong>
                      </span>
                      <span>·</span>
                      <span>Warning: {rec.warningIssued}</span>
                      <span>·</span>
                      <span>Action: {rec.actionTaken}</span>
                      <span>·</span>
                      <span>Follow-up: {rec.followUpRequired}</span>
                      <span>·</span>
                      <span>By {rec.recordedByName}</span>
                      <span>·</span>
                      <span>{formatShortDateTime(rec.createdAt)}</span>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-2 shrink-0">
                    {canUpdateCase ? (
                      <select
                        aria-label={`Update status for ${rec.title}`}
                        value={rec.caseStatus}
                        onChange={async (e) => {
                          await updateDisciplineCaseStatus(rec.id, e.target.value as CaseStatus);
                          if (onRefresh) await onRefresh();
                        }}
                        className="px-3 py-1.5 rounded-xl border border-green-900/20 bg-stone-50 text-xs font-bold text-green-950"
                      >
                        <option value="open">Status: Open</option>
                        <option value="under_review">Status: Under Review</option>
                        <option value="resolved">Status: Resolved</option>
                        <option value="closed">Status: Closed</option>
                      </select>
                    ) : (
                      <span className="px-2.5 py-1 rounded-lg bg-stone-100 text-stone-700 text-xs font-bold uppercase">
                        {rec.caseStatus.replace('_', ' ')}
                      </span>
                    )}

                    <div className="flex items-center gap-2 text-xs text-green-950 bg-yellow-50 border border-yellow-300 rounded-xl px-3 py-2">
                      <MessageSquare className="w-4 h-4 text-green-800 shrink-0" aria-hidden="true" />
                      <div className="leading-tight">
                        <p className="font-bold">Parent SMS Sent</p>
                        <p className="font-mono text-[11px] text-stone-700 tabular-nums">
                          {parent?.phoneNumber ?? 'Linked Parent'}
                        </p>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
