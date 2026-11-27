import {
  ArrowRight,
  BookOpen,
  Car,
  CheckCircle2,
  ClipboardCheck,
  Code2,
  HardHat,
  HeartPulse,
  MapPin,
  MessageSquare,
  ShieldAlert,
  ShoppingBag,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import {
  buildClassAcademicReports,
  canRolePerformAction,
  computeAttendanceSummary,
  computeCampusMetrics,
  computeCanteenOverview,
  computeFinanceOverview,
  formatShortDateTime,
  getRoleDisplayName,
} from '../shared/schoolRules';
import {
  SCHOOL_TRADES,
  type PermissionRecord,
  type SchoolSnapshot,
  type SessionUser,
  type TradeName,
} from '../shared/types';
import { ConductRing } from './ConductRing';
import { FeeStatusLabel, PermissionStatusLabel } from './StatusLabel';

export type PortalNavId =
  | 'overview'
  | 'academics'
  | 'attendance'
  | 'finance'
  | 'canteen'
  | 'permissions'
  | 'roster'
  | 'discipline'
  | 'welfare'
  | 'patron_clubs'
  | 'parent_sms'
  | 'suggestions'
  | 'announcements'
  | 'users'
  | 'audit';

interface OverviewSectionProps {
  snapshot: SchoolSnapshot;
  user: SessionUser;
  selectedChildId?: string;
  onSelectChild?: (studentId: string) => void;
  onNavigate: (tab: PortalNavId) => void;
  onOpenRequestModal: () => void;
  onOpenDisciplineModal: () => void;
  onApprovePermission: (permission: PermissionRecord) => Promise<void>;
  busyId: string | null;
}

const TRADE_ICONS: Record<TradeName, typeof Code2> = {
  'Software Development': Code2,
  'Building and Construction': HardHat,
  'Automobile Technology': Car,
};

export function OverviewSection({
  snapshot,
  user,
  selectedChildId,
  onSelectChild,
  onNavigate,
  onOpenRequestModal,
  onOpenDisciplineModal,
  onApprovePermission,
  busyId,
}: OverviewSectionProps) {
  const todayIso = new Date().toISOString().slice(0, 10);
  const campusMetrics = computeCampusMetrics(
    snapshot.students,
    snapshot.permissions,
    snapshot.disciplineRecords
  );
  const attendanceSummary = computeAttendanceSummary({
    date: snapshot.attendanceSubmissions[0]?.date ?? todayIso,
    students: snapshot.students,
    classes: snapshot.classes,
    attendanceRecords: snapshot.attendanceRecords,
    submissions: snapshot.attendanceSubmissions,
  });
  const financeOverview = computeFinanceOverview(snapshot.students, snapshot.feePayments);
  const canteenOverview = computeCanteenOverview(
    snapshot.canteenProducts,
    snapshot.canteenSales
  );

  const studentMap = new Map(snapshot.students.map((s) => [s.id, s]));
  const parentMap = new Map(snapshot.parents.map((p) => [p.id, p]));
  const pendingList = snapshot.permissions.filter((p) => p.status === 'pending').slice(0, 4);
  const recentSms = snapshot.smsLogs.slice(0, 4);

  const canApprove = canRolePerformAction(user.role, 'approve_permission');
  const canRequest = canRolePerformAction(user.role, 'request_permission');
  const canDiscipline = canRolePerformAction(user.role, 'record_discipline');

  // Role-specific Student & Parent overview cards
  const activeStudent =
    user.role === 'parent'
      ? snapshot.students.find((s) => s.id === selectedChildId) ?? snapshot.students[0]
      : user.role === 'student'
      ? snapshot.students[0]
      : undefined;

  const activeStudentReport = activeStudent
    ? buildClassAcademicReports({
        students: snapshot.students,
        classId: activeStudent.classId,
        modules: snapshot.modules,
        assessments: snapshot.assessments,
        marks: snapshot.marks,
        publishedOnly: user.role === 'student' || user.role === 'parent',
      }).find((r) => r.student.id === activeStudent.id)
    : undefined;

  return (
    <div className="space-y-6">
      {/* Dark Green & Yellow Banner scoped to role */}
      <section className="rounded-2xl bg-green-900 text-white p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-3 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-yellow-300">
            <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Garden TVET TSS (Ngoma) · Garden Link V1</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            {getRoleDisplayName(user.role)} Workspace
          </h1>
          <p className="text-sm text-green-100 leading-relaxed">
            Signed in as <strong className="text-yellow-300">{user.name}</strong> ({user.email}).
            {user.role === 'representer' || user.role === 'adviser'
              ? ' Executive oversight across academics, attendance, finance, discipline, welfare, parent suggestions, and public website.'
              : user.role === 'dos'
              ? ' Manage academic structures, weighted assessments, timetables, marks publication, national exams, and Academic Excellence.'
              : user.role === 'dod'
              ? ' Oversee student conduct cases, unsubmitted class attendance, exit permissions, and instant parent SMS alerts.'
              : user.role === 'teacher'
              ? ' Enter validated module marks, submit daily class attendance, upload learning materials, and log teaching progress.'
              : user.role === 'accountant'
              ? ' Manage school fee obligations, record confirmed payments, issue official receipts, and notify parents via SMS.'
              : user.role === 'canteen'
              ? ' Manage canteen items, POS quick sales with automatic stock deduction, restocks, and low-stock alerts.'
              : user.role === 'patron'
              ? ' Approve student exit permissions with parent SMS, manage campus clubs, mentoring, and competitions.'
              : user.role === 'matron'
              ? ' Track student health, dormitory hygiene, counseling support, and confidential welfare interventions.'
              : user.role === 'parent'
              ? ' Monitor your linked child(ren)’s published report cards, attendance, school fees, conduct, and exit passes.'
              : ' View your permanent registration profile, timetables, published results, assignments, fees, and exit passes.'}
          </p>

          {/* Role-Specific Quick Actions */}
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            {canRequest && (
              <button
                type="button"
                onClick={onOpenRequestModal}
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl bg-yellow-400 hover:bg-yellow-300 text-green-950 text-xs sm:text-sm font-extrabold cursor-pointer"
              >
                Request Exit Permission
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
            {canDiscipline && (
              <button
                type="button"
                onClick={onOpenDisciplineModal}
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl bg-green-800 hover:bg-green-700 border border-green-700 text-white text-xs sm:text-sm font-bold cursor-pointer"
              >
                <ShieldAlert className="w-4 h-4 text-yellow-300" />
                Log Conduct Mistake
              </button>
            )}
            {(user.role === 'dos' || user.role === 'teacher') && (
              <button
                type="button"
                onClick={() => onNavigate('academics')}
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl bg-yellow-400 hover:bg-yellow-300 text-green-950 text-xs sm:text-sm font-extrabold cursor-pointer"
              >
                <BookOpen className="w-4 h-4" />
                {user.role === 'dos' ? 'Marks & Timetables' : 'Enter Module Marks'}
              </button>
            )}
            {(user.role === 'teacher' || user.role === 'dos' || user.role === 'dod') && (
              <button
                type="button"
                onClick={() => onNavigate('attendance')}
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl bg-white/15 hover:bg-white/20 text-white text-xs sm:text-sm font-bold cursor-pointer"
              >
                <ClipboardCheck className="w-4 h-4 text-yellow-300" />
                {user.role === 'teacher' ? 'Class Attendance Register' : 'School Attendance'}
              </button>
            )}
            {user.role === 'accountant' && (
              <button
                type="button"
                onClick={() => onNavigate('finance')}
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl bg-yellow-400 hover:bg-yellow-300 text-green-950 text-xs sm:text-sm font-extrabold cursor-pointer"
              >
                <Wallet className="w-4 h-4" />
                Record Payment &amp; Receipt
              </button>
            )}
            {user.role === 'canteen' && (
              <button
                type="button"
                onClick={() => onNavigate('canteen')}
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl bg-yellow-400 hover:bg-yellow-300 text-green-950 text-xs sm:text-sm font-extrabold cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4" />
                Open Canteen POS
              </button>
            )}
            {user.role === 'matron' && (
              <button
                type="button"
                onClick={() => onNavigate('welfare')}
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl bg-yellow-400 hover:bg-yellow-300 text-green-950 text-xs sm:text-sm font-extrabold cursor-pointer"
              >
                <HeartPulse className="w-4 h-4" />
                Open Welfare Cases
              </button>
            )}
            {user.role === 'parent' && (
              <button
                type="button"
                onClick={() => onNavigate('suggestions')}
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl bg-yellow-400 hover:bg-yellow-300 text-green-950 text-xs sm:text-sm font-extrabold cursor-pointer"
              >
                <MessageSquare className="w-4 h-4" />
                Submit Parent Suggestion
              </button>
            )}
          </div>
        </div>

        {/* Right Box: Trade Summary for Staff OR Permanent Profile Card for Student/Parent */}
        {activeStudent ? (
          <div className="rounded-2xl bg-green-950/80 border border-yellow-400/40 p-4 lg:w-80 space-y-2.5 shrink-0">
            {user.role === 'parent' && snapshot.students.length > 1 && onSelectChild && (
              <select
                aria-label="Select linked child"
                value={activeStudent.id}
                onChange={(e) => onSelectChild(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg bg-green-900 border border-yellow-400/40 text-yellow-300 text-xs font-bold"
              >
                {snapshot.students.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.fullName} ({c.className})
                  </option>
                ))}
              </select>
            )}
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-mono font-bold text-yellow-300">
                  {activeStudent.admissionNo}
                </p>
                <p className="text-base font-extrabold text-white">{activeStudent.fullName}</p>
                <p className="text-xs text-green-200">
                  {activeStudent.className} · {activeStudent.trade}
                </p>
              </div>
              <div className="bg-white rounded-xl p-1">
                <ConductRing score={activeStudent.conductScore} size={50} strokeWidth={5} />
              </div>
            </div>
            <div className="pt-2 border-t border-green-800 flex items-center justify-between text-xs">
              <span className="text-green-200">Published Average:</span>
              <span className="font-mono font-extrabold text-yellow-300">
                {activeStudentReport ? `${activeStudentReport.overallPercent}%` : 'Pending DOS'}
              </span>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-2.5 shrink-0 lg:w-72">
            {SCHOOL_TRADES.map((trade) => {
              const Icon = TRADE_ICONS[trade];
              const count = snapshot.students.filter((s) => s.trade === trade).length;
              const outCount = snapshot.students.filter(
                (s) => s.trade === trade && s.campusStatus !== 'on_campus'
              ).length;
              return (
                <div
                  key={trade}
                  className="rounded-xl bg-green-950/60 border border-green-800 px-3.5 py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 text-yellow-300 shrink-0" />
                    <span className="text-xs font-semibold text-white truncate">{trade}</span>
                  </div>
                  <span className="text-xs font-mono text-yellow-300 tabular-nums shrink-0">
                    {count} ({outCount} out)
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Role-Tailored KPI Grid (Never one-size-fits-all!) */}
      {user.role === 'accountant' ? (
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-green-900/15 bg-white p-4">
            <p className="text-xs font-medium text-stone-600">Expected Tuition</p>
            <p className="mt-2 text-xl font-bold text-green-950 font-mono">
              {financeOverview.totalExpected.toLocaleString()} RWF
            </p>
          </div>
          <div className="rounded-xl border border-green-900/15 bg-white p-4">
            <p className="text-xs font-medium text-green-800">Collected Fees</p>
            <p className="mt-2 text-xl font-bold text-green-900 font-mono">
              {financeOverview.totalCollected.toLocaleString()} RWF
            </p>
          </div>
          <div className="rounded-xl border border-red-200 bg-red-50/40 p-4">
            <p className="text-xs font-medium text-red-700">Outstanding</p>
            <p className="mt-2 text-xl font-bold text-red-700 font-mono">
              {financeOverview.totalOutstanding.toLocaleString()} RWF
            </p>
          </div>
          <div className="rounded-xl border border-yellow-300 bg-yellow-50/70 p-4">
            <p className="text-xs font-medium text-green-950">Fee Standings</p>
            <p className="mt-2 text-sm font-bold text-green-950 font-mono">
              {financeOverview.clearedCount} Cleared · {financeOverview.owingCount} Owing
            </p>
          </div>
        </section>
      ) : user.role === 'canteen' ? (
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-green-900/15 bg-white p-4">
            <p className="text-xs font-medium text-stone-600">Products In Stock</p>
            <p className="mt-2 text-2xl font-bold text-green-950 font-mono">
              {canteenOverview.availableProducts}/{canteenOverview.totalProducts}
            </p>
          </div>
          <div className="rounded-xl border border-yellow-300 bg-yellow-50/70 p-4">
            <p className="text-xs font-medium text-amber-900">Low Stock Items</p>
            <p className="mt-2 text-2xl font-bold text-amber-900 font-mono">
              {canteenOverview.lowStockCount}
            </p>
          </div>
          <div className="rounded-xl border border-green-900/15 bg-white p-4">
            <p className="text-xs font-medium text-green-800">Today&apos;s POS Sales</p>
            <p className="mt-2 text-2xl font-bold text-green-900 font-mono">
              {canteenOverview.todaySalesValue.toLocaleString()} RWF
            </p>
          </div>
          <div className="rounded-xl border border-green-900/15 bg-white p-4">
            <p className="text-xs font-medium text-stone-600">Cumulative Sales</p>
            <p className="mt-2 text-2xl font-bold text-green-950 font-mono">
              {canteenOverview.totalSalesValue.toLocaleString()} RWF
            </p>
          </div>
        </section>
      ) : activeStudent ? (
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-green-900/15 bg-white p-4">
            <p className="text-xs font-medium text-stone-600">Published Average</p>
            <p className="mt-2 text-2xl font-bold text-green-950 font-mono">
              {activeStudentReport ? `${activeStudentReport.overallPercent}%` : '—'}
            </p>
            <p className="text-xs text-stone-500 mt-1">
              {activeStudentReport
                ? activeStudentReport.classSize > 1
                  ? `Class Rank #${activeStudentReport.rankInClass} · ${activeStudentReport.overallGrade}`
                  : activeStudentReport.overallGrade
                : 'Awaiting DOS release'}
            </p>
          </div>
          <div className="rounded-xl border border-green-900/15 bg-white p-4">
            <p className="text-xs font-medium text-stone-600">Conduct Score</p>
            <p className="mt-2 text-2xl font-bold text-green-950 font-mono">
              {activeStudent.conductScore}/100
            </p>
            <p className="text-xs text-stone-500 mt-1">
              {activeStudent.campusStatus === 'on_campus' ? 'On Campus' : 'Off-Campus'}
            </p>
          </div>
          <div className="rounded-xl border border-green-900/15 bg-white p-4">
            <p className="text-xs font-medium text-stone-600">School Fee Balance</p>
            <div className="mt-2">
              <FeeStatusLabel
                status={activeStudent.feeStatus}
                balance={activeStudent.feeBalance}
              />
            </div>
          </div>
          <div className="rounded-xl border border-green-900/15 bg-white p-4">
            <p className="text-xs font-medium text-stone-600">SMS Alerts Logged</p>
            <p className="mt-2 text-2xl font-bold text-green-950 font-mono">
              {snapshot.smsLogs.length}
            </p>
          </div>
        </section>
      ) : (
        <section aria-label="Role summary metrics" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-green-900/15 bg-white p-4">
            <div className="flex items-center justify-between text-xs font-medium text-stone-600">
              <span>Attendance ({attendanceSummary.date})</span>
              <ClipboardCheck className="w-4 h-4 text-green-800" />
            </div>
            <p className="mt-2 text-2xl font-bold text-green-950 font-mono tabular-nums">
              {attendanceSummary.presentCount}
              <span className="text-sm font-normal text-stone-400">
                /{attendanceSummary.totalStudents}
              </span>
            </p>
            <p className="mt-1 text-xs text-stone-500">
              {attendanceSummary.absentCount} absent · {attendanceSummary.unmarkedCount} unmarked
            </p>
          </div>

          <div className="rounded-xl border border-green-900/15 bg-white p-4">
            <div className="flex items-center justify-between text-xs font-medium text-stone-600">
              <span>Off-Campus / Pending Exeat</span>
              <UserCheck className="w-4 h-4 text-yellow-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-green-950 font-mono tabular-nums">
              {campusMetrics.offCampusCount} out · {campusMetrics.pendingCount} pending
            </p>
            <p className="mt-1 text-xs text-stone-500">
              {campusMetrics.overdueCount} overdue return
            </p>
          </div>

          <div className="rounded-xl border border-green-900/15 bg-white p-4">
            <div className="flex items-center justify-between text-xs font-medium text-stone-600">
              <span>Mean Conduct Score</span>
              <ShieldAlert className="w-4 h-4 text-green-800" />
            </div>
            <p className="mt-2 text-2xl font-bold text-green-950 font-mono tabular-nums">
              {campusMetrics.avgConduct}
              <span className="text-sm font-normal text-stone-400">/100</span>
            </p>
            <p className="mt-1 text-xs text-stone-500">
              {campusMetrics.infractionsCount} infractions logged
            </p>
          </div>

          <div className="rounded-xl border border-green-900/15 bg-white p-4">
            <div className="flex items-center justify-between text-xs font-medium text-stone-600">
              <span>
                {user.role === 'matron'
                  ? 'Active Welfare Cases'
                  : user.role === 'representer' || user.role === 'adviser'
                  ? 'Parent Suggestions'
                  : 'Parent SMS Sent'}
              </span>
              <Users className="w-4 h-4 text-green-800" />
            </div>
            <p className="mt-2 text-2xl font-bold text-green-950 font-mono tabular-nums">
              {user.role === 'matron'
                ? snapshot.welfareRecords.filter((w) => w.status !== 'resolved').length
                : user.role === 'representer' || user.role === 'adviser'
                ? snapshot.parentSuggestions.length
                : snapshot.smsLogs.length}
            </p>
            <p className="mt-1 text-xs text-stone-500">
              {user.role === 'matron'
                ? 'Health & dormitory follow-ups'
                : 'Africa’s Talking & Feedback'}
            </p>
          </div>
        </section>
      )}

      {/* Interactive Visual Analytics Pulse (Tailored Per Role) */}
      {user.role === 'accountant' ? (
        <section className="rounded-2xl border border-green-900/12 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold text-green-950">
                Tuition Collection Progress &amp; Payment Channels
              </h2>
              <p className="text-xs text-stone-500">
                Live collection ratio across all active student fee obligations
              </p>
            </div>
            <span className="text-sm font-mono font-extrabold text-green-900 tabular-nums">
              {financeOverview.totalExpected > 0
                ? `${Math.round(
                    (financeOverview.totalCollected / financeOverview.totalExpected) * 100
                  )}%`
                : '0%'}{' '}
              Collected
            </span>
          </div>
          <div className="h-3 w-full rounded-full bg-stone-100 overflow-hidden flex">
            <div
              className="h-full bg-green-800 transition-all duration-300"
              style={{
                width: `${
                  financeOverview.totalExpected > 0
                    ? Math.min(
                        100,
                        (financeOverview.totalCollected / financeOverview.totalExpected) * 100
                      )
                    : 0
                }%`,
              }}
            />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
            {(['MTN MoMo', 'Airtel Money', 'Bank Transfer', 'Cash'] as const).map((method) => {
              const totalByMethod = snapshot.feePayments
                .filter((p) => p.paymentMethod === method)
                .reduce((acc, p) => acc + p.amount, 0);
              return (
                <div
                  key={method}
                  className="rounded-xl bg-[#f7f9f6] border border-green-900/10 p-3"
                >
                  <p className="text-[11px] font-semibold text-stone-500">{method}</p>
                  <p className="text-sm font-mono font-extrabold text-green-950 tabular-nums mt-0.5">
                    {totalByMethod.toLocaleString()} RWF
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      ) : user.role === 'canteen' ? (
        <section className="rounded-2xl border border-green-900/12 bg-white p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold text-green-950">
                Canteen Inventory Health Overview
              </h2>
              <p className="text-xs text-stone-500">
                Real-time stock readiness across {canteenOverview.totalProducts} catalog products
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('canteen')}
              className="text-xs font-bold text-green-900 underline underline-offset-4 cursor-pointer"
            >
              Launch POS Terminal →
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {snapshot.canteenProducts.slice(0, 4).map((prod) => {
              const pct = Math.min(100, Math.round((prod.stockQty / Math.max(prod.lowStockThreshold * 4, 40)) * 100));
              const isLow = prod.stockQty <= prod.lowStockThreshold;
              return (
                <div
                  key={prod.id}
                  className="rounded-xl bg-[#f7f9f6] border border-green-900/10 p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-green-950 truncate">{prod.name}</span>
                    <span
                      className={`font-mono font-bold tabular-nums ${
                        isLow ? 'text-amber-700' : 'text-green-800'
                      }`}
                    >
                      {prod.stockQty} units
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-stone-200 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        prod.stockQty === 0
                          ? 'bg-red-600'
                          : isLow
                          ? 'bg-amber-500'
                          : 'bg-green-700'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ) : activeStudent ? (
        <section className="rounded-2xl border border-green-900/12 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold text-green-950">
                Published Module Performance — {activeStudent.fullName}
              </h2>
              <p className="text-xs text-stone-500">
                DOS-approved assessment scores weighted across active trade modules
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('academics')}
              className="text-xs font-bold text-green-900 underline underline-offset-4 cursor-pointer"
            >
              Open Full Report Card →
            </button>
          </div>
          {activeStudentReport && activeStudentReport.modules.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {activeStudentReport.modules.map((modSum) => (
                <div
                  key={modSum.module.id}
                  className="rounded-xl bg-[#f7f9f6] border border-green-900/10 p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-green-950 truncate">
                      {modSum.module.code} · {modSum.module.name}
                    </span>
                    <span className="font-mono font-extrabold text-green-900 tabular-nums shrink-0">
                      {modSum.totalPercent}%
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-stone-200 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-green-800"
                      style={{ width: `${Math.min(100, modSum.totalPercent)}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-stone-500">
                    {modSum.grade} · {modSum.assessments.filter((a) => a.score !== null).length}/
                    {modSum.assessments.length} published items
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-stone-500">No published modules available yet.</p>
          )}
        </section>
      ) : (
        <section className="rounded-2xl border border-green-900/12 bg-white p-5 grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-extrabold text-green-950 text-sm">
                Attendance Completion Pulse ({attendanceSummary.date})
              </span>
              <span className="font-mono font-bold text-green-800 tabular-nums">
                {attendanceSummary.totalStudents > 0
                  ? Math.round(
                      ((attendanceSummary.presentCount + attendanceSummary.absentCount) /
                        attendanceSummary.totalStudents) *
                        100
                    )
                  : 0}
                % marked
              </span>
            </div>
            <div className="h-3 w-full rounded-full bg-stone-200 overflow-hidden flex">
              <div
                className="h-full bg-green-800"
                title="Present"
                style={{
                  width: `${
                    attendanceSummary.totalStudents > 0
                      ? (attendanceSummary.presentCount / attendanceSummary.totalStudents) * 100
                      : 0
                  }%`,
                }}
              />
              <div
                className="h-full bg-red-500"
                title="Absent"
                style={{
                  width: `${
                    attendanceSummary.totalStudents > 0
                      ? (attendanceSummary.absentCount / attendanceSummary.totalStudents) * 100
                      : 0
                  }%`,
                }}
              />
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-stone-600 tabular-nums">
              <span className="font-semibold text-green-900">
                Present: {attendanceSummary.presentCount} ({attendanceSummary.malePresent}M /{' '}
                {attendanceSummary.femalePresent}F)
              </span>
              <span className="font-semibold text-red-700">
                Absent: {attendanceSummary.absentCount}
              </span>
              <span className="font-semibold text-stone-500">
                Unmarked: {attendanceSummary.unmarkedCount}
              </span>
            </div>
          </div>

          <div className="space-y-2.5">
            <p className="text-sm font-extrabold text-green-950">
              Trade Enrollment &amp; Campus Presence
            </p>
            {SCHOOL_TRADES.map((trade) => {
              const total = snapshot.students.filter((s) => s.trade === trade).length;
              const onCampus = snapshot.students.filter(
                (s) => s.trade === trade && s.campusStatus === 'on_campus'
              ).length;
              const pct = total > 0 ? Math.round((onCampus / total) * 100) : 0;
              return (
                <div key={trade} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-green-950">{trade}</span>
                    <span className="font-mono text-stone-600 tabular-nums">
                      {onCampus}/{total} on campus ({pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-stone-200 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-green-800"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Pending Exit Permissions + Recent Parent SMS / Announcements */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {user.role !== 'canteen' && user.role !== 'accountant' && (
          <section className="rounded-2xl border border-green-900/15 bg-white p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-green-950">
                  Exit Permissions Queue
                </h2>
                <p className="text-xs text-stone-500">
                  Patron / Matron / DOD review notifies linked parent by SMS immediately
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('permissions')}
                className="text-xs font-semibold text-green-900 underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Open Permissions
              </button>
            </div>

            {pendingList.length === 0 ? (
              <div className="py-8 text-center rounded-xl bg-stone-50 border border-dashed border-stone-200">
                <CheckCircle2 className="w-6 h-6 text-green-700 mx-auto" />
                <p className="mt-2 text-sm font-medium text-green-950">No pending requests</p>
              </div>
            ) : (
              <ul className="divide-y divide-stone-100">
                {pendingList.map((perm) => {
                  const student = studentMap.get(perm.studentId);
                  const parent = student ? parentMap.get(student.parentId) : undefined;
                  return (
                    <li key={perm.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-green-950 truncate">
                          {student?.fullName}
                        </p>
                        <p className="text-xs text-stone-500 truncate">
                          {student?.trade} · {student?.levelName} · {perm.destination}
                        </p>
                        <div className="mt-1 flex items-center gap-2 text-xs text-stone-500">
                          <PermissionStatusLabel status={perm.status} />
                          <span>·</span>
                          <span className="font-mono tabular-nums">{parent?.phoneNumber}</span>
                        </div>
                      </div>
                      {canApprove && (
                        <button
                          type="button"
                          disabled={busyId === perm.id}
                          onClick={() => onApprovePermission(perm)}
                          className="px-3.5 py-2 min-h-[40px] rounded-xl bg-yellow-400 hover:bg-yellow-300 disabled:opacity-50 text-green-950 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {busyId === perm.id ? 'Sending...' : 'Approve & SMS'}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}

        <section
          className={`${
            user.role === 'canteen' || user.role === 'accountant' ? 'lg:col-span-2' : ''
          } rounded-2xl border border-green-900/15 bg-white p-5 space-y-4`}
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-green-950">
                {user.role === 'canteen'
                  ? 'Recent School Announcements'
                  : 'Recent Africa’s Talking Parent SMS Alerts'}
              </h2>
              <p className="text-xs text-stone-500">
                {user.role === 'canteen'
                  ? 'Latest official Garden TVET TSS notices'
                  : 'Automated SMS for permissions, conduct deductions, attendance & fees'}
              </p>
            </div>
            {user.role !== 'canteen' && user.role !== 'student' && (
              <button
                type="button"
                onClick={() => onNavigate('parent_sms')}
                className="text-xs font-semibold text-green-900 underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
              >
                View All SMS
              </button>
            )}
          </div>

          {user.role === 'canteen' ? (
            <ul className="space-y-2.5">
              {snapshot.announcements.slice(0, 4).map((ann) => (
                <li
                  key={ann.id}
                  className="rounded-xl bg-yellow-50/70 border border-yellow-200 p-3 space-y-1"
                >
                  <p className="text-xs font-bold text-green-950">{ann.title}</p>
                  <p className="text-xs text-stone-700">{ann.content}</p>
                </li>
              ))}
            </ul>
          ) : (
            <ul className="space-y-2.5">
              {recentSms.length === 0 ? (
                <p className="text-xs text-stone-500 py-4 text-center">No SMS alerts yet.</p>
              ) : (
                recentSms.map((sms) => (
                  <li
                    key={sms.id}
                    className="rounded-xl bg-yellow-50/70 border border-yellow-200 p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-green-950">
                        {sms.recipientName} ·{' '}
                        <span className="font-mono tabular-nums">{sms.recipientPhone}</span>
                      </span>
                      <span className="text-stone-500 tabular-nums">
                        {formatShortDateTime(sms.createdAt)}
                      </span>
                    </div>
                    <p className="text-xs text-stone-700 leading-relaxed">{sms.message}</p>
                  </li>
                ))
              )}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
