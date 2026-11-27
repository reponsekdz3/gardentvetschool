import { useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Database,
  Home,
  KeyRound,
  MessageSquare,
  Phone,
  Send,
  ShieldAlert,
  UserPlus,
} from 'lucide-react';
import { fetchSchemaSql } from '../api/client';
import {
  canRolePerformAction,
  formatParentHomeAddress,
  formatShortDateTime,
  getConductStanding,
} from '../shared/schoolRules';
import type { SchoolSnapshot, SessionUser } from '../shared/types';
import { ConductRing } from './ConductRing';
import { FeeStatusLabel, PermissionStatusLabel } from './StatusLabel';

interface ParentSmsSectionProps {
  snapshot: SchoolSnapshot;
  user: SessionUser;
  onSendManualSms: (studentId: string, message: string) => Promise<void>;
  onOpenRegisterStudent: () => void;
  onOpenRegisterParent: () => void;
  onParentLogin: (phoneNumber: string, passcode: string) => Promise<void>;
}

export function ParentSmsSection({
  snapshot,
  user,
  onSendManualSms,
  onOpenRegisterStudent,
  onOpenRegisterParent,
  onParentLogin,
}: ParentSmsSectionProps) {
  const [selectedStudentId, setSelectedStudentId] = useState(
    snapshot.students[0]?.id ?? ''
  );
  const [smsText, setSmsText] = useState('');
  const [sending, setSending] = useState(false);
  const [schemaSql, setSchemaSql] = useState<string | null>(null);
  const [copiedSql, setCopiedSql] = useState(false);

  const [loginPhone, setLoginPhone] = useState('+250788310442');
  const [loginPasscode, setLoginPasscode] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const studentMap = new Map(snapshot.students.map((s) => [s.id, s]));
  const parentMap = new Map(snapshot.parents.map((p) => [p.id, p]));
  const canSendManual = canRolePerformAction(user.role, 'send_manual_sms');
  const canManageDir = canRolePerformAction(user.role, 'manage_directory');

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudentId || !smsText.trim()) return;
    setSending(true);
    try {
      await onSendManualSms(selectedStudentId, smsText.trim());
      setSmsText('');
    } finally {
      setSending(false);
    }
  };

  const handleParentSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoggingIn(true);
    try {
      await onParentLogin(loginPhone, loginPasscode);
      setLoginPasscode('');
    } catch (err: any) {
      setLoginError(err.message || 'Sign-in failed.');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLoadSchema = async () => {
    if (schemaSql) {
      setSchemaSql(null);
      return;
    }
    const sql = await fetchSchemaSql();
    setSchemaSql(sql);
  };

  const handleCopySql = async () => {
    if (!schemaSql) return;
    await navigator.clipboard.writeText(schemaSql);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-green-950">
            {user.role === 'parent'
              ? 'Parent Portal — Your Credentials, Child Conduct & SMS Alerts'
              : 'Parent Credentials, Home Registry & Africa\'s Talking SMS'}
          </h1>
          <p className="text-sm text-stone-600 mt-0.5">
            Every student is linked to verified parent credentials (home address, phones, National ID, and login passcode).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {canManageDir && (
            <>
              <button
                type="button"
                onClick={onOpenRegisterParent}
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-green-900 hover:bg-green-800 text-yellow-300 text-sm font-bold whitespace-nowrap cursor-pointer"
              >
                <KeyRound className="w-4 h-4" aria-hidden="true" />
                Add Parent Credentials
              </button>
              <button
                type="button"
                onClick={onOpenRegisterStudent}
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-yellow-400 hover:bg-yellow-300 text-green-950 text-sm font-bold whitespace-nowrap cursor-pointer"
              >
                <UserPlus className="w-4 h-4" aria-hidden="true" />
                Link Student to Parent
              </button>
            </>
          )}
          {user.role !== 'parent' && user.role !== 'student' && (
            <button
              type="button"
              onClick={handleLoadSchema}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl border border-green-900/20 bg-white hover:bg-yellow-50 text-green-950 text-sm font-semibold whitespace-nowrap cursor-pointer"
            >
              <Database className="w-4 h-4" aria-hidden="true" />
              {schemaSql ? 'Hide Supabase SQL' : 'Supabase SQL'}
            </button>
          )}
        </div>
      </div>

      {/* Real Parent Login Form (when in Parent Role) */}
      {user.role === 'parent' && (
        <form
          onSubmit={handleParentSignIn}
          className="rounded-2xl border border-green-900/20 bg-yellow-50/70 p-4 sm:p-5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-green-950">
                Sign In with Parent Phone &amp; Passcode
              </h2>
              <p className="text-xs text-stone-600">
                Currently signed in as <strong>{user.name}</strong>. Switch to another parent account using registered phone + passcode (demo passcode: <span className="font-mono font-semibold">garden2026</span>).
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <label className="block text-xs font-semibold text-green-950">
              Parent Phone Number
              <input
                type="tel"
                required
                value={loginPhone}
                onChange={(e) => setLoginPhone(e.target.value)}
                placeholder="+250788310442"
                className="mt-1 w-full px-3 py-2.5 min-h-[44px] rounded-xl border border-stone-300 bg-white text-sm font-mono"
              />
            </label>
            <label className="block text-xs font-semibold text-green-950">
              Portal Passcode
              <input
                type="password"
                required
                value={loginPasscode}
                onChange={(e) => setLoginPasscode(e.target.value)}
                placeholder="Enter parent passcode"
                className="mt-1 w-full px-3 py-2.5 min-h-[44px] rounded-xl border border-stone-300 bg-white text-sm"
              />
            </label>
            <button
              type="submit"
              disabled={loggingIn}
              className="px-4 py-2.5 min-h-[44px] rounded-xl bg-green-900 hover:bg-green-800 text-yellow-300 text-sm font-bold cursor-pointer"
            >
              {loggingIn ? 'Verifying...' : 'Sign In as Parent'}
            </button>
          </div>
          {loginError && (
            <p className="text-xs font-semibold text-red-700">{loginError}</p>
          )}
        </form>
      )}

      {/* Supabase SQL Drawer */}
      {schemaSql && (
        <section className="rounded-2xl border border-green-900 bg-green-950 text-green-50 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-yellow-300">
                Supabase PostgreSQL Schema (supabase/schema.sql)
              </h2>
              <p className="text-xs text-green-200">
                Run this in Supabase SQL Editor and set SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY in Secrets.
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopySql}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-yellow-400 text-green-950 text-xs font-bold cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              {copiedSql ? 'Copied' : 'Copy SQL'}
            </button>
          </div>
          <pre className="text-xs font-mono overflow-x-auto max-h-60 p-3 rounded-xl bg-black/40 text-yellow-200">
            {schemaSql}
          </pre>
        </section>
      )}

      {/* Embedded Parent Credentials & Home Profiles */}
      <section aria-label="Registered parent credentials and home addresses" className="space-y-3">
        <h2 className="text-sm font-bold text-green-950">
          Embedded Parent Credentials &amp; Verified Home Addresses ({snapshot.parents.length})
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {snapshot.parents.map((parent) => {
            const children = snapshot.students.filter((s) => s.parentId === parent.id);
            return (
              <div
                key={parent.id}
                className="rounded-2xl border border-green-900/15 bg-white p-4 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-green-950">{parent.fullName}</h3>
                    <p className="text-xs text-stone-500">
                      {parent.relationship} · National ID:{' '}
                      <span className="font-mono text-stone-700">{parent.nationalId}</span>
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-green-800 shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    {parent.hasPortalCredentials ? 'Credentials Active' : 'Pending'}
                  </span>
                </div>

                <div className="text-xs text-stone-700 space-y-1">
                  <p className="flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-green-800 shrink-0" aria-hidden="true" />
                    <span className="font-mono tabular-nums font-semibold text-green-950">
                      {parent.phoneNumber}
                    </span>
                    {parent.secondaryPhone && (
                      <span className="font-mono text-stone-500 tabular-nums">
                        / {parent.secondaryPhone}
                      </span>
                    )}
                  </p>
                  <p className="flex items-start gap-1.5">
                    <Home className="w-3.5 h-3.5 text-green-800 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{formatParentHomeAddress(parent)}</span>
                  </p>
                </div>

                <div className="pt-2 border-t border-stone-100 text-xs">
                  <p className="font-semibold text-stone-600 mb-1">
                    Linked Students ({children.length}):
                  </p>
                  {children.length === 0 ? (
                    <p className="text-stone-400">No students linked yet</p>
                  ) : (
                    <ul className="space-y-1">
                      {children.map((c) => (
                        <li key={c.id} className="text-green-950 font-medium">
                          {c.fullName} · <span className="text-stone-600">{c.trade} ({c.levelName})</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Linked Child Conduct & Exit Permission Details */}
      <section aria-label="Linked student conduct and permission status" className="space-y-4">
        <h2 className="text-sm font-bold text-green-950">
          {user.role === 'parent'
            ? 'Your Linked Child(ren) — Live Conduct & Permissions'
            : 'Student Conduct, Home Link & Permission Status'}
        </h2>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {snapshot.students.map((student) => {
            const parent = parentMap.get(student.parentId);
            const studentPerms = snapshot.permissions.filter(
              (p) => p.studentId === student.id
            );
            const studentDiscipline = snapshot.disciplineRecords.filter(
              (d) => d.studentId === student.id
            );

            return (
              <article
                key={student.id}
                className="rounded-2xl border border-green-900/15 bg-white p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="text-base font-bold text-green-950">
                      {student.fullName}
                    </h3>
                    <p className="text-xs text-stone-600">
                      {student.trade} · {student.levelName} · {student.dormitory} ·{' '}
                      <span className="font-mono">{student.admissionNo}</span>
                    </p>
                    {parent && (
                      <p className="text-xs text-stone-600 mt-1">
                        {parent.relationship}: <strong className="text-green-950">{parent.fullName}</strong> ·{' '}
                        <span className="font-mono tabular-nums">{parent.phoneNumber}</span> ·{' '}
                        {formatParentHomeAddress(parent)}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <ConductRing score={student.conductScore} size={56} strokeWidth={5} />
                    <span className="text-[11px] font-medium text-stone-500">
                      {getConductStanding(student.conductScore)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-100 text-xs">
                  <span className="font-medium text-stone-700">
                    Campus Status:{' '}
                    <strong className="text-green-950">
                      {student.campusStatus === 'off_campus'
                        ? 'At Home / Off-Campus'
                        : student.campusStatus === 'overdue'
                        ? 'Overdue Return'
                        : 'On Campus'}
                    </strong>
                  </span>
                  <FeeStatusLabel
                    status={student.feeStatus}
                    balance={student.feeBalance}
                  />
                </div>

                <div className="space-y-2 pt-2 border-t border-stone-100">
                  <p className="text-xs font-bold text-green-950 flex items-center gap-1.5">
                    <ShieldAlert className="w-3.5 h-3.5 text-yellow-600" aria-hidden="true" />
                    Discipline &amp; Mistakes ({studentDiscipline.length})
                  </p>
                  {studentDiscipline.length === 0 ? (
                    <p className="text-xs text-stone-500">
                      No discipline mistakes recorded.
                    </p>
                  ) : (
                    <ul className="space-y-1.5">
                      {studentDiscipline.slice(0, 3).map((disc) => (
                        <li
                          key={disc.id}
                          className="text-xs text-stone-700 flex items-start justify-between gap-2 bg-stone-50 rounded-lg px-3 py-2"
                        >
                          <span>
                            <strong className="font-semibold text-green-950">
                              {disc.title}
                            </strong>{' '}
                            — {disc.actionTaken}
                          </span>
                          <span
                            className={`font-mono font-bold shrink-0 tabular-nums ${
                              disc.pointsDelta < 0 ? 'text-red-700' : 'text-green-800'
                            }`}
                          >
                            {disc.pointsDelta < 0 ? disc.pointsDelta : `+${disc.pointsDelta}`} pts
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="space-y-2 pt-2 border-t border-stone-100">
                  <p className="text-xs font-bold text-green-950">
                    Exit Permissions ({studentPerms.length})
                  </p>
                  {studentPerms.length === 0 ? (
                    <p className="text-xs text-stone-500">
                      No exit permissions requested.
                    </p>
                  ) : (
                    <ul className="space-y-1.5">
                      {studentPerms.slice(0, 2).map((perm) => (
                        <li
                          key={perm.id}
                          className="text-xs flex items-center justify-between gap-2 bg-stone-50 rounded-lg px-3 py-2"
                        >
                          <span className="truncate text-stone-700">
                            <span className="font-mono text-stone-500">{perm.passCode}</span>{' '}
                            · {perm.destination}
                          </span>
                          <PermissionStatusLabel status={perm.status} />
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Manual SMS + Africa's Talking Delivery Log */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {canSendManual && (
          <form
            onSubmit={handleSend}
            className="lg:col-span-5 rounded-2xl border border-green-900/15 bg-white p-5 space-y-4 h-fit"
          >
            <div>
              <h2 className="text-base font-bold text-green-950">
                Send Direct Parent SMS
              </h2>
              <p className="text-xs text-stone-500 mt-0.5">
                Send an instant Africa&apos;s Talking SMS to a linked parent phone number.
              </p>
            </div>

            <label className="block text-xs font-semibold text-green-950">
              Student &amp; Linked Parent
              <select
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="mt-1.5 w-full px-3 py-2.5 min-h-[44px] text-sm rounded-xl border border-stone-200 bg-stone-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-green-800"
              >
                {snapshot.students.map((s) => {
                  const p = parentMap.get(s.parentId);
                  return (
                    <option key={s.id} value={s.id}>
                      {s.fullName} ({s.trade}) — {p?.fullName} ({p?.phoneNumber})
                    </option>
                  );
                })}
              </select>
            </label>

            <label className="block text-xs font-semibold text-green-950">
              SMS Message
              <textarea
                rows={4}
                required
                maxLength={320}
                value={smsText}
                onChange={(e) => setSmsText(e.target.value)}
                placeholder="Type official Garden TVET School message..."
                className="mt-1.5 w-full px-3 py-2.5 text-sm rounded-xl border border-stone-200 bg-stone-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-green-800"
              />
            </label>

            <div className="flex items-center justify-between text-xs text-stone-500">
              <span className="tabular-nums">{smsText.length}/320 chars</span>
              <button
                type="submit"
                disabled={sending || !smsText.trim()}
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-yellow-400 hover:bg-yellow-300 disabled:opacity-50 text-green-950 text-sm font-bold cursor-pointer"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
                {sending ? 'Sending...' : 'Send via Africa\'s Talking'}
              </button>
            </div>
          </form>
        )}

        <section
          className={`${
            canSendManual ? 'lg:col-span-7' : 'lg:col-span-12'
          } rounded-2xl border border-green-900/15 bg-white p-5 space-y-4`}
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-green-950">
                Africa&apos;s Talking SMS Dispatch Log
              </h2>
              <p className="text-xs text-stone-500">
                Every permission approval, return check-in, and conduct alert sent to parents
              </p>
            </div>
            <span className="text-xs font-mono font-bold text-green-900 tabular-nums">
              {snapshot.smsLogs.length} messages
            </span>
          </div>

          {snapshot.smsLogs.length === 0 ? (
            <div className="py-8 text-center border border-dashed border-stone-200 rounded-xl">
              <MessageSquare className="w-7 h-7 text-stone-400 mx-auto" aria-hidden="true" />
              <p className="mt-2 text-sm text-stone-600">No SMS messages dispatched yet.</p>
            </div>
          ) : (
            <ul className="divide-y divide-stone-100">
              {snapshot.smsLogs.map((sms) => {
                const stu = sms.studentId ? studentMap.get(sms.studentId) : undefined;
                return (
                  <li key={sms.id} className="py-3.5 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-green-950">
                        {sms.recipientName} ·{' '}
                        <span className="font-mono text-stone-600 tabular-nums">
                          {sms.recipientPhone}
                        </span>
                        {stu ? ` · Re: ${stu.fullName}` : ''}
                      </span>
                      <span className="inline-flex items-center gap-1 text-green-800 font-semibold tabular-nums">
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        {sms.deliveryStatus === 'sent'
                          ? 'Delivered'
                          : sms.deliveryStatus === 'queued_preview'
                          ? 'Preview Queued'
                          : 'Failed'}
                        {' · '}
                        {formatShortDateTime(sms.createdAt)}
                      </span>
                    </div>
                    <p className="text-xs text-stone-700 leading-relaxed bg-yellow-50/60 border border-yellow-200/80 rounded-lg px-3 py-2">
                      {sms.message}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
