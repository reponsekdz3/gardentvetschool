import { useState } from 'react';
import {
  Check,
  FileCheck2,
  LogOut,
  Plus,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import {
  canRolePerformAction,
  formatParentHomeAddress,
  formatShortDateTime,
} from '../shared/schoolRules';
import type {
  PermissionRecord,
  PermissionStatus,
  SchoolSnapshot,
  SessionUser,
} from '../shared/types';
import { FeeStatusLabel, PermissionStatusLabel } from './StatusLabel';

interface PermissionsSectionProps {
  snapshot: SchoolSnapshot;
  user: SessionUser;
  onOpenRequestModal: () => void;
  onDecidePermission: (
    permission: PermissionRecord,
    decision: 'approved' | 'rejected',
    note: string
  ) => Promise<void>;
  onGateAction: (permission: PermissionRecord, action: 'check_out' | 'return') => Promise<void>;
  onInspectPass: (permission: PermissionRecord) => void;
  busyId: string | null;
}

export function PermissionsSection({
  snapshot,
  user,
  onOpenRequestModal,
  onDecidePermission,
  onGateAction,
  onInspectPass,
  busyId,
}: PermissionsSectionProps) {
  const [filter, setFilter] = useState<'all' | PermissionStatus>('all');
  const [search, setSearch] = useState('');
  const [noteById, setNoteById] = useState<Record<string, string>>({});

  const studentMap = new Map(snapshot.students.map((s) => [s.id, s]));
  const parentMap = new Map(snapshot.parents.map((p) => [p.id, p]));

  const canRequest = canRolePerformAction(user.role, 'request_permission');
  const canApprove = canRolePerformAction(user.role, 'approve_permission');
  const canGate = canRolePerformAction(user.role, 'mark_returned');

  const filtered = snapshot.permissions.filter((p) => {
    if (filter !== 'all' && p.status !== filter) return false;
    if (search.trim()) {
      const stu = studentMap.get(p.studentId);
      const text = `${stu?.fullName ?? ''} ${stu?.trade ?? ''} ${p.passCode} ${p.destination} ${p.category}`.toLowerCase();
      if (!text.includes(search.trim().toLowerCase())) return false;
    }
    return true;
  });

  const tabs: Array<{ id: 'all' | PermissionStatus; label: string }> = [
    { id: 'all', label: 'All' },
    { id: 'pending', label: 'Pending Patron' },
    { id: 'approved', label: 'Approved' },
    { id: 'checked_out', label: 'At Home / Out' },
    { id: 'returned', label: 'Returned' },
    { id: 'rejected', label: 'Declined' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-green-950">
            Student Exit Permissions
          </h1>
          <p className="text-sm text-stone-600 mt-0.5">
            Students apply to leave Garden TVET School; Patron approval sends an SMS to the linked parent.
          </p>
        </div>

        {canRequest && (
          <button
            type="button"
            onClick={onOpenRequestModal}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-yellow-400 hover:bg-yellow-300 text-green-950 text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            New Permission Request
          </button>
        )}
      </div>

      {/* Simple Filter Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white border border-green-900/15 rounded-2xl p-3">
        <div
          className="flex items-center gap-1 overflow-x-auto pb-1 lg:pb-0"
          role="tablist"
          aria-label="Filter permissions by status"
        >
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={filter === tab.id}
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-2 min-h-[40px] rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                filter === tab.id
                  ? 'bg-green-900 text-white'
                  : 'text-stone-600 hover:bg-yellow-50 hover:text-green-950'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72">
          <Search
            className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search student, trade, destination..."
            aria-label="Search permission requests"
            className="w-full pl-9 pr-3 py-2 min-h-[40px] text-sm rounded-lg border border-stone-200 bg-stone-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-green-800"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-green-900/15 bg-white p-10 text-center">
          <FileCheck2 className="w-8 h-8 text-green-700 mx-auto" aria-hidden="true" />
          <h2 className="mt-3 text-base font-bold text-green-950">
            No permission requests found
          </h2>
          <p className="mt-1 text-sm text-stone-500">
            Switch the status tab or submit a new permission request.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((perm) => {
            const student = studentMap.get(perm.studentId);
            const parent = student ? parentMap.get(student.parentId) : undefined;
            const isOverdue =
              (perm.status === 'approved' || perm.status === 'checked_out') &&
              new Date(perm.expectedReturnAt).getTime() < Date.now();
            const isBusy = busyId === perm.id;

            return (
              <article
                key={perm.id}
                className="rounded-2xl border border-green-900/15 bg-white p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-2 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <h2 className="text-base font-bold text-green-950">
                      {student?.fullName ?? 'Student'}
                    </h2>
                    <span className="text-xs font-medium text-stone-600">
                      {student?.trade} · {student?.levelName}
                    </span>
                    <span className="text-xs font-mono text-stone-500 tabular-nums">
                      {perm.passCode}
                    </span>
                    <PermissionStatusLabel status={perm.status} isOverdue={isOverdue} />
                  </div>

                  <p className="text-sm text-stone-800">
                    <span className="font-semibold text-green-950">{perm.category}:</span>{' '}
                    {perm.destination} — {perm.reason}
                  </p>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-600 tabular-nums">
                    <span>Depart: {formatShortDateTime(perm.departureAt)}</span>
                    <span>·</span>
                    <span>Return: {formatShortDateTime(perm.expectedReturnAt)}</span>
                    {parent && (
                      <>
                        <span>·</span>
                        <span>
                          Parent: <strong className="text-green-950">{parent.fullName}</strong> ({parent.phoneNumber})
                        </span>
                        <span>·</span>
                        <span>Home: {formatParentHomeAddress(parent)}</span>
                      </>
                    )}
                  </div>

                  {student && (
                    <div className="pt-0.5">
                      <FeeStatusLabel status={student.feeStatus} balance={student.feeBalance} />
                    </div>
                  )}

                  {perm.patronNote && (
                    <p className="text-xs text-green-950 bg-yellow-50 border border-yellow-200 rounded-lg px-3 py-2">
                      Note ({perm.reviewedByName ?? 'Patron'}): {perm.patronNote}
                      {perm.smsNotified ? ' · Parent SMS Sent' : ''}
                    </p>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-2 shrink-0">
                  {perm.status === 'pending' && canApprove && (
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full lg:w-auto">
                      <input
                        type="text"
                        value={noteById[perm.id] ?? ''}
                        onChange={(e) =>
                          setNoteById((prev) => ({ ...prev, [perm.id]: e.target.value }))
                        }
                        placeholder="Patron note..."
                        aria-label={`Patron note for ${student?.fullName ?? perm.passCode}`}
                        className="px-3 py-2 min-h-[40px] text-xs rounded-lg border border-stone-200 bg-stone-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-green-800 sm:w-44"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            onDecidePermission(perm, 'approved', noteById[perm.id] ?? '')
                          }
                          className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg bg-yellow-400 hover:bg-yellow-300 disabled:opacity-50 text-green-950 text-xs font-bold whitespace-nowrap cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          {isBusy ? 'Sending...' : 'Approve & SMS'}
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            onDecidePermission(perm, 'rejected', noteById[perm.id] ?? '')
                          }
                          className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 disabled:opacity-50 text-red-700 text-xs font-semibold whitespace-nowrap cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" aria-hidden="true" />
                          Decline
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    {perm.status === 'approved' && canGate && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onGateAction(perm, 'check_out')}
                        className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg bg-green-900 hover:bg-green-800 disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                        Check Out
                      </button>
                    )}

                    {(perm.status === 'approved' || perm.status === 'checked_out') && canGate && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onGateAction(perm, 'return')}
                        className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg bg-green-950 hover:bg-green-900 disabled:opacity-50 text-yellow-300 text-xs font-semibold whitespace-nowrap cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        Mark Returned &amp; SMS
                      </button>
                    )}

                    {(perm.status === 'approved' ||
                      perm.status === 'checked_out' ||
                      perm.status === 'returned') && (
                      <button
                        type="button"
                        onClick={() => onInspectPass(perm)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg border border-green-900/20 bg-white hover:bg-yellow-50 text-green-950 text-xs font-semibold whitespace-nowrap cursor-pointer"
                      >
                        View Pass
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
