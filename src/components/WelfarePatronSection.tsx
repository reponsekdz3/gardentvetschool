import { useMemo, useState } from 'react';
import {
  Download,
  HeartPulse,
  Lock,
  Pencil,
  Plus,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import {
  createPatronActivity,
  createWelfareRecord,
  updatePatronActivity,
  updateWelfareRecord,
} from '../api/client';
import { canRolePerformAction, formatShortDateTime } from '../shared/schoolRules';
import type {
  PatronActivityRecord,
  SchoolSnapshot,
  SessionUser,
  WelfareRecord,
} from '../shared/types';

interface WelfarePatronSectionProps {
  snapshot: SchoolSnapshot;
  user: SessionUser;
  mode: 'welfare' | 'patron_clubs';
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export function WelfarePatronSection({
  snapshot,
  user,
  mode,
  onRefresh,
  onNotify,
}: WelfarePatronSectionProps) {
  const canManageWelfare = canRolePerformAction(user.role, 'manage_welfare');
  const canManagePatron = canRolePerformAction(user.role, 'manage_patron_activities');

  // Welfare state
  const [studentId, setStudentId] = useState(snapshot.students[0]?.id ?? '');
  const [welCat, setWelCat] = useState<WelfareRecord['category']>('Health / Illness');
  const [welTitle, setWelTitle] = useState('');
  const [welDesc, setWelDesc] = useState('');
  const [welIntervention, setWelIntervention] = useState('');
  const [welConfidential, setWelConfidential] = useState(true);
  const [welCatFilter, setWelCatFilter] = useState<'all' | WelfareRecord['category']>('all');
  const [welStatusFilter, setWelStatusFilter] = useState<'all' | WelfareRecord['status']>('all');
  const [followUpDrafts, setFollowUpDrafts] = useState<Record<string, string>>({});

  // Patron activities state
  const [actType, setActType] = useState<PatronActivityRecord['activityType']>('Club');
  const [actTitle, setActTitle] = useState('');
  const [actClub, setActClub] = useState('');
  const [actDate, setActDate] = useState(new Date().toISOString().slice(0, 10));
  const [actNotes, setActNotes] = useState('');
  const [actStudentIds, setActStudentIds] = useState<string[]>([]);

  // Patron edit state
  const [editingActId, setEditingActId] = useState<string | null>(null);
  const [editActTitle, setEditActTitle] = useState('');
  const [editActClub, setEditActClub] = useState('');
  const [editActDate, setEditActDate] = useState('');
  const [editActNotes, setEditActNotes] = useState('');
  const [editActStudents, setEditActStudents] = useState<string[]>([]);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const studentMap = new Map(snapshot.students.map((s) => [s.id, s]));

  const filteredWelfare = useMemo(() => {
    return snapshot.welfareRecords.filter((w) => {
      if (welCatFilter !== 'all' && w.category !== welCatFilter) return false;
      if (welStatusFilter !== 'all' && w.status !== welStatusFilter) return false;
      return true;
    });
  }, [snapshot.welfareRecords, welCatFilter, welStatusFilter]);

  const run = async (fn: () => Promise<unknown>, msg: string) => {
    setError(null);
    setBusy(true);
    try {
      await fn();
      await onRefresh();
      onNotify(msg);
    } catch (err: any) {
      setError(err.message || 'Operation failed.');
    } finally {
      setBusy(false);
    }
  };

  const toggleIdInList = (list: string[], id: string): string[] =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

  const handleExportWelfareCsv = () => {
    const header = ['Student', 'Dormitory', 'Category', 'Title', 'Status', 'Intervention', 'Follow-Up', 'Confidential', 'Created'];
    const rows = filteredWelfare.map((w) => {
      const stu = studentMap.get(w.studentId);
      return [
        `"${stu?.fullName ?? w.studentId}"`,
        `"${stu?.dormitory ?? ''}"`,
        `"${w.category}"`,
        `"${w.title}"`,
        w.status,
        `"${w.intervention}"`,
        `"${w.followUpNote}"`,
        w.confidentialToWelfare ? 'Yes' : 'No',
        w.createdAt,
      ];
    });
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `garden-tss-welfare-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPatronCsv = () => {
    const header = ['Type', 'Title', 'Club / Program', 'Schedule Date', 'Participants', 'Outcome / Notes', 'Recorded By'];
    const rows = snapshot.patronActivities.map((act) => {
      const names = (act.studentIds ?? [])
        .map((id) => studentMap.get(id)?.fullName ?? id)
        .join('; ');
      return [
        act.activityType,
        `"${act.title}"`,
        `"${act.clubOrProgram}"`,
        act.scheduleDate,
        `"${names}"`,
        `"${act.outcomeOrNotes}"`,
        `"${act.recordedByName}"`,
      ];
    });
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `garden-tss-patron-clubs-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (mode === 'welfare') {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-green-950">
              Matron Welfare, Health &amp; Dormitory Care
            </h1>
            <p className="text-sm text-stone-600 mt-0.5">
              Track illness cases, hygiene/dormitory checks, counseling support, and confidential follow-ups separately from disciplinary punishments.
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportWelfareCsv}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl border border-green-900/20 bg-white hover:bg-yellow-50 text-xs font-bold text-green-950 cursor-pointer shrink-0"
          >
            <Download className="w-4 h-4" />
            Export Welfare CSV
          </button>
        </div>

        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-semibold text-red-700">
            {error}
          </div>
        )}

        {canManageWelfare && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              run(
                () =>
                  createWelfareRecord({
                    studentId: studentId || snapshot.students[0]?.id || '',
                    category: welCat,
                    title: welTitle,
                    description: welDesc,
                    intervention: welIntervention,
                    confidentialToWelfare: welConfidential,
                  }),
                'Student welfare & support case logged.'
              ).then(() => {
                setWelTitle('');
                setWelDesc('');
                setWelIntervention('');
              });
            }}
            className="rounded-2xl border border-green-900/15 bg-white p-5 space-y-3"
          >
            <h2 className="text-sm font-extrabold text-green-950 flex items-center gap-2">
              <HeartPulse className="w-4 h-4 text-green-800" />
              Log Student Welfare / Health Support Case
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                className="px-3 py-2.5 rounded-xl border border-stone-200 bg-stone-50 text-xs"
              >
                {snapshot.students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName} ({s.dormitory})
                  </option>
                ))}
              </select>
              <select
                value={welCat}
                onChange={(e) => setWelCat(e.target.value as any)}
                className="px-3 py-2.5 rounded-xl border border-stone-200 bg-stone-50 text-xs"
              >
                <option value="Health / Illness">Health / Illness</option>
                <option value="Hygiene & Dormitory">Hygiene &amp; Dormitory</option>
                <option value="Counseling Support">Counseling Support</option>
                <option value="Material Assistance">Material Assistance</option>
              </select>
              <input
                type="text"
                required
                value={welTitle}
                onChange={(e) => setWelTitle(e.target.value)}
                placeholder="Case title (e.g. Clinic checkup)"
                className="px-3 py-2.5 rounded-xl border border-stone-200 bg-stone-50 text-xs"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={welDesc}
                onChange={(e) => setWelDesc(e.target.value)}
                placeholder="Observation / student welfare concern..."
                className="px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs"
              />
              <input
                type="text"
                required
                value={welIntervention}
                onChange={(e) => setWelIntervention(e.target.value)}
                placeholder="Support / Medical intervention provided..."
                className="px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-stone-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={welConfidential}
                  onChange={(e) => setWelConfidential(e.target.checked)}
                />
                <Lock className="w-3.5 h-3.5 text-green-800" />
                Confidential to Welfare &amp; Management
              </label>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-xl bg-green-900 text-yellow-300 text-xs font-extrabold cursor-pointer"
              >
                + Save Welfare Case
              </button>
            </div>
          </form>
        )}

        {/* Welfare Filter Bar */}
        <div className="flex flex-wrap items-center gap-3 bg-white border border-green-900/15 rounded-2xl p-3">
          <select
            value={welCatFilter}
            onChange={(e) => setWelCatFilter(e.target.value as any)}
            aria-label="Filter welfare cases by category"
            className="px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs font-semibold"
          >
            <option value="all">All Categories</option>
            <option value="Health / Illness">Health / Illness</option>
            <option value="Hygiene & Dormitory">Hygiene &amp; Dormitory</option>
            <option value="Counseling Support">Counseling Support</option>
            <option value="Material Assistance">Material Assistance</option>
          </select>
          <select
            value={welStatusFilter}
            onChange={(e) => setWelStatusFilter(e.target.value as any)}
            aria-label="Filter welfare cases by status"
            className="px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs font-semibold"
          >
            <option value="all">All Statuses</option>
            <option value="open">Open</option>
            <option value="monitoring">Monitoring</option>
            <option value="resolved">Resolved</option>
          </select>
        </div>

        <div className="space-y-3">
          {filteredWelfare.length === 0 ? (
            <div className="rounded-2xl border border-green-900/15 bg-white p-10 text-center">
              <HeartPulse className="w-8 h-8 text-green-700 mx-auto" />
              <p className="text-sm font-bold text-green-950 mt-2">
                No welfare records match the current filter.
              </p>
            </div>
          ) : (
            filteredWelfare.map((w) => {
              const stu = studentMap.get(w.studentId);
              const draftNote = followUpDrafts[w.id] ?? w.followUpNote;
              return (
                <article
                  key={w.id}
                  className="rounded-2xl border border-green-900/15 bg-white p-4 sm:p-5 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-bold text-green-900 bg-yellow-100 px-2.5 py-0.5 rounded">
                          {w.category}
                        </span>
                        {w.confidentialToWelfare && (
                          <span className="inline-flex items-center gap-1 text-stone-600 font-semibold">
                            <Lock className="w-3 h-3" />
                            Confidential
                          </span>
                        )}
                        <span className="text-stone-500 font-mono">
                          {formatShortDateTime(w.createdAt)}
                        </span>
                      </div>
                      <h3 className="text-sm sm:text-base font-extrabold text-green-950">
                        {w.title} — {stu?.fullName ?? w.studentId} ({stu?.dormitory})
                      </h3>
                      <p className="text-xs sm:text-sm text-stone-700">{w.description}</p>
                      <p className="text-xs text-green-900 font-semibold">
                        Intervention: {w.intervention} · Follow-up: {w.followUpNote}
                      </p>
                    </div>

                    <span className="px-2.5 py-1 rounded-lg bg-stone-100 text-green-950 text-xs font-bold uppercase self-start shrink-0">
                      {w.status}
                    </span>
                  </div>

                  {canManageWelfare && (
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-stone-100">
                      <input
                        type="text"
                        value={draftNote}
                        onChange={(e) =>
                          setFollowUpDrafts((prev) => ({ ...prev, [w.id]: e.target.value }))
                        }
                        placeholder="Update follow-up observation or clinic clearance..."
                        aria-label={`Follow-up note for ${w.title}`}
                        className="flex-1 px-3 py-1.5 rounded-xl border border-stone-200 bg-stone-50 text-xs"
                      />
                      <select
                        value={w.status}
                        onChange={(e) =>
                          run(
                            () =>
                              updateWelfareRecord(w.id, {
                                status: e.target.value as WelfareRecord['status'],
                                followUpNote: draftNote,
                              }),
                            'Welfare status & follow-up updated.'
                          )
                        }
                        aria-label={`Change status for ${w.title}`}
                        className="px-3 py-1.5 rounded-xl border border-stone-300 bg-white text-xs font-bold"
                      >
                        <option value="open">Open</option>
                        <option value="monitoring">Monitoring</option>
                        <option value="resolved">Resolved</option>
                      </select>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          run(
                            () =>
                              updateWelfareRecord(w.id, {
                                followUpNote: draftNote,
                              }),
                            'Follow-up note saved.'
                          )
                        }
                        className="px-3 py-1.5 rounded-xl bg-green-900 text-yellow-300 text-xs font-bold cursor-pointer"
                      >
                        Save Follow-Up
                      </button>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      </div>
    );
  }

  // PATRON CLUBS, MENTORING & COMPETITIONS
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-green-950">
            Patron Student Life, Clubs, Mentoring &amp; Competitions
          </h1>
          <p className="text-sm text-stone-600 mt-0.5">
            Coordinate coding clubs, carpentry &amp; automotive competitions, mentoring sessions, and student achievements.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportPatronCsv}
          className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl border border-green-900/20 bg-white hover:bg-yellow-50 text-xs font-bold text-green-950 cursor-pointer shrink-0"
        >
          <Download className="w-4 h-4" />
          Export Participation CSV
        </button>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}

      {canManagePatron && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run(
              () =>
                createPatronActivity({
                  activityType: actType,
                  title: actTitle,
                  clubOrProgram: actClub,
                  scheduleDate: actDate,
                  studentIds: actStudentIds,
                  outcomeOrNotes: actNotes,
                }),
              'Patron activity saved.'
            ).then(() => {
              setActTitle('');
              setActClub('');
              setActNotes('');
              setActStudentIds([]);
            });
          }}
          className="rounded-2xl border border-green-900/15 bg-white p-5 space-y-3"
        >
          <h2 className="text-sm font-extrabold text-green-950 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-yellow-500" />
            Record Club Session, Mentoring or Competition
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
            <select
              value={actType}
              onChange={(e) => setActType(e.target.value as any)}
              className="px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs font-semibold"
            >
              <option value="Club">Club</option>
              <option value="Mentoring">Mentoring</option>
              <option value="Competition">Competition</option>
              <option value="Achievement">Achievement</option>
            </select>
            <input
              type="text"
              required
              value={actTitle}
              onChange={(e) => setActTitle(e.target.value)}
              placeholder="Activity title"
              className="px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs"
            />
            <input
              type="text"
              required
              value={actClub}
              onChange={(e) => setActClub(e.target.value)}
              placeholder="Club / Program name"
              className="px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs"
            />
            <input
              type="date"
              value={actDate}
              onChange={(e) => setActDate(e.target.value)}
              className="px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs font-mono"
            />
          </div>

          {/* Multi-student participation selector */}
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-green-950">
              Participating Students ({actStudentIds.length} selected):
            </p>
            <div className="flex flex-wrap gap-2 max-h-28 overflow-y-auto p-2 rounded-xl border border-stone-200 bg-[#f7f9f6]">
              {snapshot.students.map((stu) => (
                <label
                  key={stu.id}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-stone-200 text-[11px] font-semibold cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={actStudentIds.includes(stu.id)}
                    onChange={() =>
                      setActStudentIds((prev) => toggleIdInList(prev, stu.id))
                    }
                  />
                  {stu.fullName}
                </label>
              ))}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              required
              value={actNotes}
              onChange={(e) => setActNotes(e.target.value)}
              placeholder="Outcome, participating trades, and notes..."
              className="flex-1 px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs"
            />
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 rounded-xl bg-yellow-400 text-green-950 text-xs font-extrabold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 inline mr-1" />
              Save Activity
            </button>
          </div>
        </form>
      )}

      {/* Inline Edit Activity Panel */}
      {editingActId && canManagePatron && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run(
              () =>
                updatePatronActivity(editingActId, {
                  title: editActTitle,
                  clubOrProgram: editActClub,
                  scheduleDate: editActDate,
                  studentIds: editActStudents,
                  outcomeOrNotes: editActNotes,
                }),
              'Patron activity updated.'
            ).then(() => setEditingActId(null));
          }}
          className="rounded-2xl border border-amber-300 bg-amber-50/70 p-5 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold text-green-950">Edit Activity Record</h3>
            <button
              type="button"
              onClick={() => setEditingActId(null)}
              className="text-xs font-bold text-stone-600 cursor-pointer"
            >
              Cancel
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="text"
              required
              value={editActTitle}
              onChange={(e) => setEditActTitle(e.target.value)}
              className="px-3 py-2 rounded-xl border border-stone-300 bg-white text-xs"
            />
            <input
              type="text"
              required
              value={editActClub}
              onChange={(e) => setEditActClub(e.target.value)}
              className="px-3 py-2 rounded-xl border border-stone-300 bg-white text-xs"
            />
            <input
              type="date"
              required
              value={editActDate}
              onChange={(e) => setEditActDate(e.target.value)}
              className="px-3 py-2 rounded-xl border border-stone-300 bg-white text-xs font-mono"
            />
          </div>
          <div className="flex flex-wrap gap-2 max-h-24 overflow-y-auto p-2 rounded-xl border border-stone-300 bg-white">
            {snapshot.students.map((stu) => (
              <label
                key={stu.id}
                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-stone-50 border border-stone-200 text-[11px] font-semibold cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={editActStudents.includes(stu.id)}
                  onChange={() =>
                    setEditActStudents((prev) => toggleIdInList(prev, stu.id))
                  }
                />
                {stu.fullName}
              </label>
            ))}
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              required
              value={editActNotes}
              onChange={(e) => setEditActNotes(e.target.value)}
              className="flex-1 px-3 py-2 rounded-xl border border-stone-300 bg-white text-xs"
            />
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 rounded-xl bg-green-900 text-yellow-300 text-xs font-bold cursor-pointer"
            >
              Save Changes
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {snapshot.patronActivities.map((act) => (
          <article
            key={act.id}
            className="rounded-2xl border border-green-900/15 bg-white p-5 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-green-900 bg-yellow-100 px-2.5 py-0.5 rounded">
                {act.activityType} · {act.clubOrProgram}
              </span>
              <div className="flex items-center gap-2">
                <span className="font-mono text-stone-500">{act.scheduleDate}</span>
                {canManagePatron && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingActId(act.id);
                      setEditActTitle(act.title);
                      setEditActClub(act.clubOrProgram);
                      setEditActDate(act.scheduleDate);
                      setEditActNotes(act.outcomeOrNotes);
                      setEditActStudents(act.studentIds ?? []);
                    }}
                    title="Edit activity"
                    className="p-1.5 rounded-lg border border-stone-200 bg-stone-50 hover:bg-yellow-50 text-green-900 cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
            <h3 className="text-base font-extrabold text-green-950 flex items-center gap-2">
              {act.activityType === 'Competition' || act.activityType === 'Achievement' ? (
                <Trophy className="w-4 h-4 text-yellow-500 shrink-0" />
              ) : (
                <Users className="w-4 h-4 text-green-800 shrink-0" />
              )}
              {act.title}
            </h3>
            <p className="text-sm text-stone-700">{act.outcomeOrNotes}</p>
            {act.studentIds && act.studentIds.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {act.studentIds.map((sid) => {
                  const stu = studentMap.get(sid);
                  return (
                    <span
                      key={sid}
                      className="px-2 py-0.5 rounded-md bg-[#f7f9f6] border border-green-900/10 text-[11px] font-semibold text-green-950"
                    >
                      {stu ? stu.fullName : sid}
                    </span>
                  );
                })}
              </div>
            )}
            <p className="text-xs text-stone-500">Logged by {act.recordedByName}</p>
          </article>
        ))}
      </div>
    </div>
  );
}
