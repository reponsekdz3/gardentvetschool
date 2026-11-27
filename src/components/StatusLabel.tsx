import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  LogOut,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import type { FeeStatus, PermissionStatus } from '../shared/types';

export function PermissionStatusLabel({
  status,
  isOverdue = false,
}: {
  status: PermissionStatus;
  isOverdue?: boolean;
}) {
  if (isOverdue) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        Overdue Return
      </span>
    );
  }

  switch (status) {
    case 'pending':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          Pending Patron
        </span>
      );
    case 'approved':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-green-800 whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          Approved
        </span>
      );
    case 'checked_out':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-green-900 whitespace-nowrap">
          <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          Off-Campus
        </span>
      );
    case 'returned':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-600 whitespace-nowrap">
          <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          Returned
        </span>
      );
    case 'rejected':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 whitespace-nowrap">
          <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          Declined
        </span>
      );
  }
}

export function FeeStatusLabel({
  status,
  balance,
}: {
  status: FeeStatus;
  balance: number;
}) {
  const formatted = balance > 0 ? `${balance.toLocaleString()} RWF` : '0 RWF';
  if (status === 'cleared') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-green-800 whitespace-nowrap tabular-nums">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        Cleared ({formatted})
      </span>
    );
  }
  if (status === 'partial') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap tabular-nums">
        <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        Partial ({formatted})
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 whitespace-nowrap tabular-nums">
      <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      Balance Due ({formatted})
    </span>
  );
}
