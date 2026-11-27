import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Layers,
  Plus,
  Printer,
  Receipt,
  Search,
  Wallet,
} from 'lucide-react';
import {
  createFeeStructure,
  recordFeeAdjustment,
  recordFeePayment,
} from '../api/client';
import {
  canRolePerformAction,
  computeFinanceBreakdownByTrade,
  computeFinanceOverview,
  formatShortDateTime,
} from '../shared/schoolRules';
import {
  SCHOOL_TRADES,
  type FeeAdjustmentRecord,
  type FeePaymentRecord,
  type SchoolSnapshot,
  type SessionUser,
  type StudentRecord,
  type TradeName,
} from '../shared/types';
import { FeeStatusLabel } from './StatusLabel';

interface FinanceSectionProps {
  snapshot: SchoolSnapshot;
  user: SessionUser;
  selectedChildId?: string;
  onRefresh: () => Promise<void>;
  onOpenReceipt: (payment: FeePaymentRecord, student?: StudentRecord) => void;
  onNotify: (msg: string) => void;
}

export function FinanceSection({
  snapshot,
  user,
  selectedChildId,
  onRefresh,
  onOpenReceipt,
  onNotify,
}: FinanceSectionProps) {
  const canManageFees = canRolePerformAction(user.role, 'manage_fees_payments');
  const isParentOrStudent = user.role === 'parent' || user.role === 'student';

  const scopedStudents = useMemo(() => {
    if (user.role === 'parent' && selectedChildId) {
      const chosen = snapshot.students.find((s) => s.id === selectedChildId);
      return chosen ? [chosen] : snapshot.students;
    }
    return snapshot.students;
  }, [snapshot.students, user.role, selectedChildId]);

  const overview = useMemo(
    () => computeFinanceOverview(scopedStudents, snapshot.feePayments),
    [scopedStudents, snapshot.feePayments]
  );

  const tradeBreakdown = useMemo(
    () => computeFinanceBreakdownByTrade(snapshot.students),
    [snapshot.students]
  );

  const [payStudentId, setPayStudentId] = useState(snapshot.students[0]?.id ?? '');
  const [payAmount, setPayAmount] = useState('50000');
  const [payMethod, setPayMethod] = useState<FeePaymentRecord['paymentMethod']>('MTN MoMo');
  const [payDate, setPayDate] = useState(new Date().toISOString().slice(0, 10));
  const [payNote, setPayNote] = useState('Term 1 Tuition Installment');

  const [adjStudentId, setAdjStudentId] = useState(snapshot.students[0]?.id ?? '');
  const [adjType, setAdjType] = useState<FeeAdjustmentRecord['adjustmentType']>('discount');
  const [adjAmount, setAdjAmount] = useState('25000');
  const [adjReason, setAdjReason] = useState('');

  // Fee structure form
  const currentYear =
    snapshot.academicYears.find((y) => y.isCurrent)?.name ?? '2026';
  const currentTerm =
    snapshot.academicTerms.find((t) => t.isCurrent)?.name ?? 'Term 1';
  const [fsTrade, setFsTrade] = useState<TradeName>('Software Development');
  const [fsLevel, setFsLevel] = useState('Level 3');
  const [fsTuition, setFsTuition] = useState('140000');
  const [fsBoarding, setFsBoarding] = useState('40000');
  const [fsApplyStudents, setFsApplyStudents] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'cleared' | 'partial' | 'owing'>('all');

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedStudents.filter((s) => {
      if (statusFilter !== 'all' && s.feeStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        s.fullName.toLowerCase().includes(q) ||
        s.admissionNo.toLowerCase().includes(q) ||
        s.trade.toLowerCase().includes(q)
      );
    });
  }, [scopedStudents, searchQuery, statusFilter]);

  const studentMap = new Map(snapshot.students.map((s) => [s.id, s]));

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await recordFeePayment({
        studentId: payStudentId,
        amount: Number(payAmount),
        paymentMethod: payMethod,
        paymentDate: payDate,
        note: payNote,
      });
      await onRefresh();
      onNotify(
        `Payment ${res.payment.receiptNo} recorded (${res.payment.amount.toLocaleString()} RWF). Parent SMS receipt dispatched.`
      );
      onOpenReceipt(res.payment, studentMap.get(payStudentId));
    } catch (err: any) {
      setError(err.message || 'Payment failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleRecordAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await recordFeeAdjustment({
        studentId: adjStudentId,
        adjustmentType: adjType,
        amount: Number(adjAmount),
        reason: adjReason,
      });
      setAdjReason('');
      await onRefresh();
      onNotify('Approved fee adjustment recorded & balance recalculated.');
    } catch (err: any) {
      setError(err.message || 'Adjustment failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateFeeStructure = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await createFeeStructure({
        academicYear: currentYear,
        termName: currentTerm,
        trade: fsTrade,
        levelName: fsLevel,
        tuitionAmount: Number(fsTuition),
        boardingAndMaterials: Number(fsBoarding),
        applyToMatchingStudents: fsApplyStudents,
      });
      await onRefresh();
      onNotify(
        `Fee structure saved for ${fsTrade} ${fsLevel}${
          res.updatedStudentsCount > 0
            ? ` and applied to ${res.updatedStudentsCount} student(s)`
            : ''
        }.`
      );
    } catch (err: any) {
      setError(err.message || 'Could not save fee structure.');
    } finally {
      setBusy(false);
    }
  };

  const handleExportCsv = () => {
    const header = [
      'Reg No',
      'Student',
      'Trade',
      'Level',
      'Payable (RWF)',
      'Paid (RWF)',
      'Adjustments (RWF)',
      'Balance (RWF)',
      'Status',
    ];
    const rows = scopedStudents.map((s) => [
      s.admissionNo,
      `"${s.fullName}"`,
      `"${s.trade}"`,
      s.levelName,
      s.feePayable,
      s.feePaid,
      s.feeAdjustments,
      s.feeBalance,
      s.feeStatus,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `garden-tss-fees-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-green-950">
            {isParentOrStudent
              ? 'School Fees, Payment History & Receipts'
              : 'Accountant Finance & School Fees'}
          </h1>
          <p className="text-sm text-stone-600 mt-0.5">
            Automatic balance computation (Outstanding = Payable − Confirmed Payments − Adjustments) with official receipts &amp; parent SMS. Separate from Canteen.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 min-h-[42px] rounded-xl border border-green-900/20 bg-white hover:bg-yellow-50 text-xs font-bold text-green-950 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Print Summary
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl border border-green-900/20 bg-white hover:bg-yellow-50 text-xs font-bold text-green-950 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Export Fee Ledger CSV
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-green-900/15 bg-white p-4">
          <p className="text-xs font-semibold text-stone-500">Total Expected Fees</p>
          <p className="text-xl sm:text-2xl font-extrabold font-mono text-green-950 mt-1 tabular-nums">
            {overview.totalExpected.toLocaleString()} RWF
          </p>
        </div>
        <div className="rounded-2xl border border-green-900/15 bg-white p-4">
          <p className="text-xs font-semibold text-green-800">Total Collected</p>
          <p className="text-xl sm:text-2xl font-extrabold font-mono text-green-900 mt-1 tabular-nums">
            {overview.totalCollected.toLocaleString()} RWF
          </p>
          <p className="text-[11px] text-stone-500 mt-0.5">
            Today: {overview.todayCollected.toLocaleString()} RWF
          </p>
        </div>
        <div className="rounded-2xl border border-red-200 bg-red-50/40 p-4">
          <p className="text-xs font-semibold text-red-700">Outstanding Balance</p>
          <p className="text-xl sm:text-2xl font-extrabold font-mono text-red-700 mt-1 tabular-nums">
            {overview.totalOutstanding.toLocaleString()} RWF
          </p>
        </div>
        <div className="rounded-2xl border border-yellow-300 bg-yellow-50/70 p-4">
          <p className="text-xs font-semibold text-green-950">Student Fee Standings</p>
          <p className="text-sm font-extrabold font-mono text-green-950 mt-2">
            {overview.clearedCount} Cleared · {overview.partialCount} Partial ·{' '}
            {overview.owingCount} Owing
          </p>
        </div>
      </div>

      {/* Trade-by-Trade Collection Summary (Staff / Oversight) */}
      {!isParentOrStudent && (
        <section className="rounded-2xl border border-green-900/15 bg-white overflow-x-auto">
          <div className="p-4 border-b border-green-900/10 bg-yellow-50/50">
            <h2 className="text-sm font-extrabold text-green-950">
              Trade-by-Trade Fee Collection Breakdown
            </h2>
          </div>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-green-900/10 bg-[#f7f9f6] text-green-950 font-bold">
                <th className="py-2.5 px-4">TVET Trade</th>
                <th className="py-2.5 px-4">Active Students</th>
                <th className="py-2.5 px-4">Expected Payable</th>
                <th className="py-2.5 px-4">Collected</th>
                <th className="py-2.5 px-4">Outstanding</th>
                <th className="py-2.5 px-4 text-right">Collection Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {tradeBreakdown.map((row) => (
                <tr key={row.trade}>
                  <td className="py-2.5 px-4 font-bold text-green-950">{row.trade}</td>
                  <td className="py-2.5 px-4 font-mono">{row.studentCount}</td>
                  <td className="py-2.5 px-4 font-mono tabular-nums">
                    {row.payable.toLocaleString()} RWF
                  </td>
                  <td className="py-2.5 px-4 font-mono font-bold text-green-800 tabular-nums">
                    {row.paid.toLocaleString()} RWF
                  </td>
                  <td className="py-2.5 px-4 font-mono font-bold text-red-700 tabular-nums">
                    {row.balance.toLocaleString()} RWF
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono font-extrabold text-green-950">
                    {row.collectionRate}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}

      {/* Accountant Recording Forms */}
      {canManageFees && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <form
              onSubmit={handleRecordPayment}
              className="rounded-2xl border border-green-900/15 bg-white p-5 space-y-3"
            >
              <h2 className="text-sm font-extrabold text-green-950 flex items-center gap-2">
                <Wallet className="w-4 h-4 text-green-800" />
                Register Fee Payment &amp; Issue Receipt
              </h2>
              <label className="block text-xs font-semibold text-green-950">
                Student
                <select
                  value={payStudentId}
                  onChange={(e) => setPayStudentId(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl border border-stone-200 bg-stone-50 text-xs"
                >
                  {snapshot.students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName} ({s.admissionNo}) — Bal: {s.feeBalance.toLocaleString()} RWF
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <label className="text-xs font-semibold text-green-950">
                  Amount (RWF)
                  <input
                    type="number"
                    min={100}
                    required
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs font-mono"
                  />
                </label>
                <label className="text-xs font-semibold text-green-950">
                  Method
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value as any)}
                    className="mt-1 w-full px-2.5 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs"
                  >
                    <option value="MTN MoMo">MTN MoMo</option>
                    <option value="Airtel Money">Airtel Money</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="School Pay">School Pay</option>
                    <option value="Cash">Cash</option>
                  </select>
                </label>
                <label className="text-xs font-semibold text-green-950">
                  Payment Date
                  <input
                    type="date"
                    required
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="mt-1 w-full px-2.5 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs font-mono"
                  />
                </label>
              </div>
              <input
                type="text"
                value={payNote}
                onChange={(e) => setPayNote(e.target.value)}
                placeholder="Payment reference note"
                className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs"
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 min-h-[42px] rounded-xl bg-yellow-400 hover:bg-yellow-300 text-green-950 text-xs font-extrabold cursor-pointer"
              >
                {busy ? 'Processing...' : 'Confirm Payment, Generate Receipt & SMS Parent'}
              </button>
            </form>

            <form
              onSubmit={handleRecordAdjustment}
              className="rounded-2xl border border-green-900/15 bg-white p-5 space-y-3"
            >
              <h2 className="text-sm font-extrabold text-green-950 flex items-center gap-2">
                <Plus className="w-4 h-4 text-green-800" />
                Approved Fee Discount / Exemption / Adjustment
              </h2>
              <label className="block text-xs font-semibold text-green-950">
                Student
                <select
                  value={adjStudentId}
                  onChange={(e) => setAdjStudentId(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl border border-stone-200 bg-stone-50 text-xs"
                >
                  {snapshot.students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName} ({s.admissionNo})
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                <label className="text-xs font-semibold text-green-950">
                  Adjustment Type
                  <select
                    value={adjType}
                    onChange={(e) => setAdjType(e.target.value as any)}
                    className="mt-1 w-full px-2.5 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs"
                  >
                    <option value="discount">Approved Discount</option>
                    <option value="exemption">Bursary / Exemption</option>
                    <option value="correction">Balance Correction (-)</option>
                    <option value="obligation_add">Add Workshop Fee (+)</option>
                  </select>
                </label>
                <label className="text-xs font-semibold text-green-950">
                  Amount (RWF)
                  <input
                    type="number"
                    min={100}
                    required
                    value={adjAmount}
                    onChange={(e) => setAdjAmount(e.target.value)}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs font-mono"
                  />
                </label>
              </div>
              <input
                type="text"
                required
                value={adjReason}
                onChange={(e) => setAdjReason(e.target.value)}
                placeholder="Authorization reason (audited)"
                className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs"
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 min-h-[42px] rounded-xl bg-green-900 hover:bg-green-800 text-yellow-300 text-xs font-bold cursor-pointer"
              >
                Apply Audited Fee Adjustment
              </button>
            </form>
          </div>

          {/* Fee Structure Configuration */}
          <div className="rounded-2xl border border-green-900/15 bg-white p-5 space-y-4">
            <h2 className="text-sm font-extrabold text-green-950 flex items-center gap-2">
              <Layers className="w-4 h-4 text-green-800" />
              Termly Fee Structures ({currentYear} · {currentTerm})
            </h2>
            <form onSubmit={handleCreateFeeStructure} className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 items-end">
              <label className="text-xs font-semibold text-green-950">
                Trade
                <select
                  value={fsTrade}
                  onChange={(e) => setFsTrade(e.target.value as TradeName)}
                  className="mt-1 w-full px-2.5 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs"
                >
                  {SCHOOL_TRADES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-semibold text-green-950">
                Level
                <select
                  value={fsLevel}
                  onChange={(e) => setFsLevel(e.target.value)}
                  className="mt-1 w-full px-2.5 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs"
                >
                  <option value="Level 3">Level 3</option>
                  <option value="Level 4">Level 4</option>
                  <option value="Level 5">Level 5</option>
                </select>
              </label>
              <label className="text-xs font-semibold text-green-950">
                Tuition (RWF)
                <input
                  type="number"
                  min={0}
                  required
                  value={fsTuition}
                  onChange={(e) => setFsTuition(e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs font-mono"
                />
              </label>
              <label className="text-xs font-semibold text-green-950">
                Boarding &amp; Workshop
                <input
                  type="number"
                  min={0}
                  required
                  value={fsBoarding}
                  onChange={(e) => setFsBoarding(e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs font-mono"
                />
              </label>
              <button
                type="submit"
                disabled={busy}
                className="py-2.5 px-4 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-green-950 text-xs font-extrabold cursor-pointer"
              >
                Save Fee Structure
              </button>
            </form>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-stone-700 cursor-pointer">
              <input
                type="checkbox"
                checked={fsApplyStudents}
                onChange={(e) => setFsApplyStudents(e.target.checked)}
              />
              Apply this fee total ({(Number(fsTuition) + Number(fsBoarding)).toLocaleString()} RWF) to existing matching {fsTrade} {fsLevel} students
            </label>

            {snapshot.feeStructures.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-stone-100">
                {snapshot.feeStructures.map((fs) => (
                  <div
                    key={fs.id}
                    className="rounded-xl border border-stone-200 bg-[#f7f9f6] p-3 text-xs space-y-0.5"
                  >
                    <p className="font-bold text-green-950">
                      {fs.trade} · {fs.levelName}
                    </p>
                    <p className="text-stone-500">
                      {fs.academicYear} · {fs.termName}
                    </p>
                    <p className="font-mono font-extrabold text-green-900">
                      Total: {fs.totalAmount.toLocaleString()} RWF
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Student Fee Balances Table with Search & Status Filter */}
      <div className="rounded-2xl border border-green-900/12 bg-white overflow-hidden">
        <div className="p-4 border-b border-green-900/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search student or GTS-2026 ID..."
              aria-label="Search student fee ledger"
              className="w-full pl-9 pr-3 py-2 min-h-[38px] rounded-xl border border-stone-200 bg-[#f7f9f6] text-xs"
            />
          </div>
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#f7f9f6] border border-green-900/10 self-start">
            {(['all', 'cleared', 'partial', 'owing'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize cursor-pointer transition-colors ${
                  statusFilter === status
                    ? 'bg-green-900 text-yellow-300'
                    : 'text-stone-600 hover:text-green-950'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-green-900/10 bg-[#f7f9f6] text-green-950 font-bold">
                <th className="py-3 px-4">Student &amp; Reg No</th>
                <th className="py-3 px-4">Trade &amp; Level</th>
                <th className="py-3 px-4">Payable</th>
                <th className="py-3 px-4">Paid</th>
                <th className="py-3 px-4">Progress</th>
                <th className="py-3 px-4">Outstanding</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-stone-500">
                    No students match the current fee filter.
                  </td>
                </tr>
              ) : (
                filteredStudents.map((s) => {
                  const pct =
                    s.feePayable > 0
                      ? Math.min(100, Math.round(((s.feePayable - s.feeBalance) / s.feePayable) * 100))
                      : 100;
                  return (
                    <tr key={s.id} className="hover:bg-yellow-50/40 transition-colors">
                      <td className="py-3 px-4">
                        <p className="font-bold text-green-950">{s.fullName}</p>
                        <p className="font-mono text-stone-500">{s.admissionNo}</p>
                      </td>
                      <td className="py-3 px-4">
                        {s.trade} · {s.levelName}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums">
                        {s.feePayable.toLocaleString()} RWF
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-green-800 tabular-nums">
                        {s.feePaid.toLocaleString()} RWF
                      </td>
                      <td className="py-3 px-4 w-32">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-1.5 rounded-full bg-stone-200 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                s.feeStatus === 'cleared'
                                  ? 'bg-green-700'
                                  : s.feeStatus === 'partial'
                                  ? 'bg-amber-500'
                                  : 'bg-red-500'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="font-mono text-[11px] text-stone-500 tabular-nums">
                            {pct}%
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono font-extrabold text-green-950 tabular-nums">
                        {s.feeBalance.toLocaleString()} RWF
                      </td>
                      <td className="py-3 px-4">
                        <FeeStatusLabel status={s.feeStatus} balance={s.feeBalance} />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Confirmed Payment Receipts History */}
      <section className="rounded-2xl border border-green-900/15 bg-white p-5 space-y-3">
        <h2 className="text-base font-extrabold text-green-950 flex items-center gap-2">
          <Receipt className="w-4 h-4 text-green-800" />
          Confirmed Payment Transactions &amp; Receipts ({snapshot.feePayments.length})
        </h2>
        {snapshot.feePayments.length === 0 ? (
          <p className="text-xs text-stone-500">No fee payments recorded yet.</p>
        ) : (
          <div className="divide-y divide-stone-100">
            {snapshot.feePayments.map((pay) => {
              const stu = studentMap.get(pay.studentId);
              return (
                <div
                  key={pay.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <p className="font-bold text-green-950">
                      <span className="font-mono text-green-800">{pay.receiptNo}</span> ·{' '}
                      {stu?.fullName ?? pay.studentId} ·{' '}
                      <span className="font-mono">{pay.amount.toLocaleString()} RWF</span>
                    </p>
                    <p className="text-stone-500">
                      {pay.paymentMethod} · {pay.note} · Recorded by {pay.recordedByName} on{' '}
                      {formatShortDateTime(pay.createdAt)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenReceipt(pay, stu)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-green-900/20 bg-yellow-50 hover:bg-yellow-100 text-green-950 font-bold cursor-pointer self-start sm:self-center"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-green-800" />
                    View Receipt
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
