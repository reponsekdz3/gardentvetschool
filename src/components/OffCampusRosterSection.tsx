import { useState } from 'react';
import {
  Download,
  RotateCcw,
  Search,
  Users,
  Wallet,
} from 'lucide-react';
import {
  buildOffCampusRoster,
  canRolePerformAction,
  formatParentHomeAddress,
  formatShortDateTime,
} from '../shared/schoolRules';
import {
  SCHOOL_TRADES,
  type FeeStatus,
  type PermissionRecord,
  type SchoolSnapshot,
  type SessionUser,
  type StudentRecord,
  type TradeName,
} from '../shared/types';
import { FeeStatusLabel, PermissionStatusLabel } from './StatusLabel';

interface OffCampusRosterSectionProps {
  snapshot: SchoolSnapshot;
  user: SessionUser;
  onGateAction: (permission: PermissionRecord, action: 'check_out' | 'return') => Promise<void>;
  onOpenFinance: () => void;
  busyId: string | null;
}

export function OffCampusRosterSection({
  snapshot,
  user,
  onGateAction,
  onOpenFinance,
  busyId,
}: OffCampusRosterSectionProps) {
  const [query, setQuery] = useState('');
  const [tradeFilter, setTradeFilter] = useState<'all' | TradeName>('all');
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'active_out' | 'pending' | 'returned' | 'rejected'
  >('active_out');
  const [feeFilter, setFeeFilter] = useState<'all' | FeeStatus>('all');

  const parentMap = new Map(snapshot.parents.map((p) => [p.id, p]));

  const roster = buildOffCampusRoster(snapshot.permissions, snapshot.students, {
    query,
    tradeFilter,
    statusFilter,
    feeFilter,
  });

  const canUpdateFees = canRolePerformAction(user.role, 'manage_fees_payments');
  const canReturn = canRolePerformAction(user.role, 'mark_returned');

  const handleExportCsv = () => {
    const header = [
      'Pass Code',
      'Student',
      'Admission No',
      'Trade',
      'Level',
      'Status',
      'Destination',
      'Expected Return',
      'Fee Status',
      'Fee Balance (RWF)',
      'Parent Name',
      'Parent Phone',
      'Home Address',
    ];
    const rows = roster.map(({ permission, student, isOverdue }) => {
      const parent = parentMap.get(student.parentId);
      return [
        permission.passCode,
        student.fullName,
        student.admissionNo,
        student.trade,
        student.levelName,
        isOverdue ? 'OVERDUE' : permission.status,
        permission.destination,
        permission.expectedReturnAt,
        student.feeStatus,
        String(student.feeBalance),
        parent?.fullName ?? '',
        parent?.phoneNumber ?? '',
        parent ? formatParentHomeAddress(parent) : '',
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(',');
    });
    const csv = [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `garden-tvet-off-campus-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };



  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-green-950">
            Off-Campus &amp; Permitted Students
          </h1>
          <p className="text-sm text-stone-600 mt-0.5">
            Live register for DOS, Trade Representers, Accountant, and Patron showing students at home or granted permission across all 3 trades.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl border border-green-900/20 bg-white hover:bg-yellow-50 text-green-950 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-4 h-4" aria-hidden="true" />
          Export CSV
        </button>
      </div>

      {/* Simple Role Summary Strip */}
      <div className="rounded-xl border border-yellow-300 bg-yellow-50 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-green-950">
        <span>
          Viewing as <strong className="font-bold uppercase">{user.role}</strong>
          {user.role === 'dos' && ' · Track trade attendance & return times'}
          {user.role === 'representer' && ' · See classmates approved to be away'}
          {user.role === 'accountant' && ' · Check and update student fee balances'}
          {user.role === 'patron' && ' · Monitor gate departures and parent home addresses'}
        </span>
        <span className="font-mono font-bold tabular-nums">
          {roster.length} record{roster.length === 1 ? '' : 's'}
        </span>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-white border border-green-900/15 rounded-2xl p-3">
        <div className="relative">
          <Search
            className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search student or destination..."
            aria-label="Filter off-campus roster"
            className="w-full pl-9 pr-3 py-2 min-h-[40px] text-sm rounded-lg border border-stone-200 bg-stone-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-green-800"
          />
        </div>

        <select
          aria-label="Filter by permission status"
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(
              e.target.value as 'all' | 'active_out' | 'pending' | 'returned' | 'rejected'
            )
          }
          className="px-3 py-2 min-h-[40px] text-sm rounded-lg border border-stone-200 bg-stone-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-green-800"
        >
          <option value="active_out">At Home / Given Permission</option>
          <option value="all">All Permission History</option>
          <option value="pending">Pending Patron Approval</option>
          <option value="returned">Returned to Campus</option>
          <option value="rejected">Declined</option>
        </select>

        <select
          aria-label="Filter by trade"
          value={tradeFilter}
          onChange={(e) => setTradeFilter(e.target.value as 'all' | TradeName)}
          className="px-3 py-2 min-h-[40px] text-sm rounded-lg border border-stone-200 bg-stone-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-green-800"
        >
          <option value="all">All 3 Trades</option>
          {SCHOOL_TRADES.map((trade) => (
            <option key={trade} value={trade}>
              {trade}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by fee clearance"
          value={feeFilter}
          onChange={(e) => setFeeFilter(e.target.value as 'all' | FeeStatus)}
          className="px-3 py-2 min-h-[40px] text-sm rounded-lg border border-stone-200 bg-stone-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-green-800"
        >
          <option value="all">All Fee Clearances</option>
          <option value="cleared">Cleared Only</option>
          <option value="partial">Partial Balance</option>
          <option value="owing">Owing Tuition</option>
        </select>
      </div>



      {roster.length === 0 ? (
        <div className="rounded-2xl border border-green-900/15 bg-white p-10 text-center">
          <Users className="w-8 h-8 text-green-700 mx-auto" aria-hidden="true" />
          <h2 className="mt-3 text-base font-bold text-green-950">
            No students match these filters
          </h2>
          <p className="mt-1 text-sm text-stone-500">
            Choose &quot;All Permission History&quot; to review past returns.
          </p>
        </div>
      ) : (
        <>
          <div className="hidden md:block rounded-2xl border border-green-900/15 bg-white overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-green-900/10 text-xs font-bold text-green-950 bg-yellow-50/70">
                  <th className="py-3 px-4">Student &amp; Trade</th>
                  <th className="py-3 px-4">Pass &amp; Status</th>
                  <th className="py-3 px-4">Destination &amp; Return</th>
                  <th className="py-3 px-4">Linked Parent &amp; Home</th>
                  <th className="py-3 px-4">Fees</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 text-sm">
                {roster.map(({ permission, student, isOverdue }) => {
                  const parent = parentMap.get(student.parentId);
                  return (
                    <tr key={permission.id} className="hover:bg-yellow-50/30 transition-colors">
                      <td className="py-3.5 px-4">
                        <p className="font-bold text-green-950">{student.fullName}</p>
                        <p className="text-xs text-stone-600">
                          {student.trade} · {student.levelName}
                        </p>
                      </td>
                      <td className="py-3.5 px-4">
                        <PermissionStatusLabel
                          status={permission.status}
                          isOverdue={isOverdue}
                        />
                        <p className="text-xs font-mono text-stone-500 mt-0.5 tabular-nums">
                          {permission.passCode}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 max-w-xs">
                        <p className="font-medium text-green-950 truncate">
                          {permission.destination}
                        </p>
                        <p className="text-xs text-stone-500 tabular-nums">
                          Return: {formatShortDateTime(permission.expectedReturnAt)}
                        </p>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="text-xs font-semibold text-green-950">
                          {parent?.fullName ?? 'Guardian'} ·{' '}
                          <span className="font-mono tabular-nums">{parent?.phoneNumber}</span>
                        </p>
                        <p className="text-xs text-stone-500 truncate max-w-[220px]">
                          {parent ? formatParentHomeAddress(parent) : '-'}
                        </p>
                      </td>
                      <td className="py-3.5 px-4">
                        <FeeStatusLabel
                          status={student.feeStatus}
                          balance={student.feeBalance}
                        />
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          {canUpdateFees && (
                            <button
                              type="button"
                              onClick={onOpenFinance}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[36px] rounded-lg border border-green-900/20 hover:bg-yellow-50 text-xs font-semibold text-green-950 whitespace-nowrap cursor-pointer"
                            >
                              <Wallet className="w-3.5 h-3.5" aria-hidden="true" />
                              Manage Fees
                            </button>
                          )}
                          {canReturn &&
                            (permission.status === 'approved' ||
                              permission.status === 'checked_out') && (
                              <button
                                type="button"
                                disabled={busyId === permission.id}
                                onClick={() => onGateAction(permission, 'return')}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[36px] rounded-lg bg-green-900 hover:bg-green-800 text-yellow-300 text-xs font-semibold whitespace-nowrap cursor-pointer"
                              >
                                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                                Mark Returned
                              </button>
                            )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="md:hidden space-y-3">
            {roster.map(({ permission, student, isOverdue }) => {
              const parent = parentMap.get(student.parentId);
              return (
                <article
                  key={permission.id}
                  className="rounded-2xl border border-green-900/15 bg-white p-4 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-bold text-green-950">
                        {student.fullName}
                      </h2>
                      <p className="text-xs text-stone-600">
                        {student.trade} · {student.levelName}
                      </p>
                    </div>
                    <PermissionStatusLabel
                      status={permission.status}
                      isOverdue={isOverdue}
                    />
                  </div>
                  <p className="text-xs text-stone-800">
                    Destination: <strong>{permission.destination}</strong>
                  </p>
                  {parent && (
                    <p className="text-xs text-stone-600">
                      Home: {formatParentHomeAddress(parent)} · {parent.phoneNumber}
                    </p>
                  )}
                  <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                    <FeeStatusLabel
                      status={student.feeStatus}
                      balance={student.feeBalance}
                    />
                    <div className="flex items-center gap-2">
                      {canUpdateFees && (
                        <button
                          type="button"
                          onClick={onOpenFinance}
                          className="px-3 py-2 min-h-[40px] rounded-lg border border-green-900/20 text-xs font-semibold text-green-950"
                        >
                          Manage Fees
                        </button>
                      )}
                      {canReturn &&
                        (permission.status === 'approved' ||
                          permission.status === 'checked_out') && (
                          <button
                            type="button"
                            disabled={busyId === permission.id}
                            onClick={() => onGateAction(permission, 'return')}
                            className="px-3 py-2 min-h-[40px] rounded-lg bg-green-900 text-yellow-300 text-xs font-semibold"
                          >
                            Mark Returned
                          </button>
                        )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
