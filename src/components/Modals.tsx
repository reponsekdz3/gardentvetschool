import { useState } from 'react';
import { Camera, Printer, QrCode, UserCircle, X } from 'lucide-react';
import { updateProfile, uploadFile } from '../api/client';
import {
  buildClassAcademicReports,
  formatParentHomeAddress,
  formatShortDateTime,
  getRoleDisplayName,
} from '../shared/schoolRules';
import {
  SCHOOL_TRADES,
  type DisciplineCategory,
  type DisciplineSeverity,
  type FeePaymentRecord,
  type Gender,
  type ParentRecord,
  type PermissionCategory,
  type PermissionRecord,
  type SchoolSnapshot,
  type SessionUser,
  type StudentRecord,
  type TradeName,
} from '../shared/types';
import { PermissionStatusLabel } from './StatusLabel';

export function RequestPermissionModal({
  open,
  onClose,
  students,
  user,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  students: StudentRecord[];
  user: SessionUser;
  onSubmit: (payload: {
    studentId: string;
    category: PermissionCategory;
    destination: string;
    reason: string;
    departureAt: string;
    expectedReturnAt: string;
  }) => Promise<void>;
}) {
  const defaultDepart = new Date(Date.now() + 3600_000).toISOString().slice(0, 16);
  const defaultReturn = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 16);

  const [studentId, setStudentId] = useState(
    user.studentId ?? students[0]?.id ?? ''
  );
  const [category, setCategory] = useState<PermissionCategory>('Weekend Home');
  const [destination, setDestination] = useState('');
  const [reason, setReason] = useState('');
  const [departureAt, setDepartureAt] = useState(defaultDepart);
  const [expectedReturnAt, setExpectedReturnAt] = useState(defaultReturn);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const effectiveStudentId =
    user.role === 'student' && user.studentId ? user.studentId : studentId || students[0]?.id || '';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!destination.trim() || !reason.trim()) {
      setError('Please enter destination and reason.');
      return;
    }
    setSubmitting(true);
    try {
      await onSubmit({
        studentId: effectiveStudentId,
        category,
        destination: destination.trim(),
        reason: reason.trim(),
        departureAt: new Date(departureAt).toISOString(),
        expectedReturnAt: new Date(expectedReturnAt).toISOString(),
      });
      setDestination('');
      setReason('');
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to submit permission.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-green-950/50 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="req-perm-title"
    >
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-white border border-green-900/20 p-6 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-4">
          <h2 id="req-perm-title" className="text-lg font-bold text-green-950">
            Request Exit Permission
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close permission request dialog"
            className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center text-stone-500 hover:bg-stone-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {user.role !== 'student' && (
            <label className="block text-xs font-semibold text-green-950">
              Student
              <select
                value={effectiveStudentId}
                onChange={(e) => setStudentId(e.target.value)}
                className="mt-1 w-full px-3 py-2.5 min-h-[44px] rounded-xl border border-stone-200 bg-stone-50 text-sm"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName} ({s.trade} · {s.levelName})
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="block text-xs font-semibold text-green-950">
            Permission Category
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as PermissionCategory)}
              className="mt-1 w-full px-3 py-2.5 min-h-[44px] rounded-xl border border-stone-200 bg-stone-50 text-sm"
            >
              <option value="Weekend Home">Weekend Home</option>
              <option value="Medical">Medical</option>
              <option value="Family Emergency">Family Emergency</option>
              <option value="Industrial Attachment">Industrial Attachment</option>
              <option value="Financial Clearance">Financial Clearance</option>
            </select>
          </label>

          <label className="block text-xs font-semibold text-green-950">
            Destination (Sector / Hospital / Home)
            <input
              type="text"
              required
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder="e.g. Kibungo Hospital, Ngoma"
              className="mt-1 w-full px-3 py-2.5 min-h-[44px] rounded-xl border border-stone-200 bg-stone-50 text-sm"
            />
          </label>

          <label className="block text-xs font-semibold text-green-950">
            Reason
            <textarea
              rows={3}
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain why you need to leave Garden TVET School..."
              className="mt-1 w-full px-3 py-2.5 rounded-xl border border-stone-200 bg-stone-50 text-sm"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block text-xs font-semibold text-green-950">
              Departure
              <input
                type="datetime-local"
                required
                value={departureAt}
                onChange={(e) => setDepartureAt(e.target.value)}
                className="mt-1 w-full px-3 py-2.5 min-h-[44px] rounded-xl border border-stone-200 bg-stone-50 text-sm font-mono"
              />
            </label>
            <label className="block text-xs font-semibold text-green-950">
              Expected Return
              <input
                type="datetime-local"
                required
                value={expectedReturnAt}
                onChange={(e) => setExpectedReturnAt(e.target.value)}
                className="mt-1 w-full px-3 py-2.5 min-h-[44px] rounded-xl border border-stone-200 bg-stone-50 text-sm font-mono"
              />
            </label>
          </div>

          {error && (
            <p className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 min-h-[44px] rounded-xl border border-stone-200 text-sm font-semibold text-stone-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 min-h-[44px] rounded-xl bg-yellow-400 hover:bg-yellow-300 disabled:opacity-50 text-green-950 text-sm font-bold cursor-pointer"
            >
              {submitting ? 'Submitting...' : 'Submit to Patron'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function LogDisciplineModal({
  open,
  onClose,
  students,
  preselectedStudentId,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  students: StudentRecord[];
  preselectedStudentId?: string;
  onSubmit: (payload: {
    studentId: string;
    title: string;
    category: DisciplineCategory;
    severity: DisciplineSeverity;
    pointsDelta: number;
    description: string;
    actionTaken: string;
  }) => Promise<void>;
}) {
  const [studentId, setStudentId] = useState(
    preselectedStudentId || students[0]?.id || ''
  );
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<DisciplineCategory>('Punctuality');
  const [severity, setSeverity] = useState<DisciplineSeverity>('moderate');
  const [pointsDelta, setPointsDelta] = useState('-5');
  const [description, setDescription] = useState('');
  const [actionTaken, setActionTaken] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const effectiveStudent = preselectedStudentId || studentId || students[0]?.id || '';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const delta = Number(pointsDelta);
    if (!title.trim() || !description.trim() || !actionTaken.trim()) {
      setError('Title, description, and action taken are required.');
      return;
    }
    if (!Number.isFinite(delta) || delta === 0) {
      setError('Points adjustment must be non-zero.');
      return;
    }
    setSubmitting(true);
    try {
      await onSubmit({
        studentId: effectiveStudent,
        title: title.trim(),
        category,
        severity,
        pointsDelta: delta,
        description: description.trim(),
        actionTaken: actionTaken.trim(),
      });
      setTitle('');
      setDescription('');
      setActionTaken('');
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to save conduct entry.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-green-950/50 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="log-disc-title"
    >
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-white border border-green-900/20 p-6 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-4">
          <h2 id="log-disc-title" className="text-lg font-bold text-green-950">
            Log Conduct Mistake &amp; SMS Parent
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close discipline dialog"
            className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center text-stone-500 hover:bg-stone-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block text-xs font-semibold text-green-950">
            Student
            <select
              value={effectiveStudent}
              onChange={(e) => setStudentId(e.target.value)}
              className="mt-1 w-full px-3 py-2.5 min-h-[44px] rounded-xl border border-stone-200 bg-stone-50 text-sm"
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName} ({s.trade}) — {s.conductScore}/100
                </option>
              ))}
            </select>
          </label>

          <label className="block text-xs font-semibold text-green-950">
            Mistake / Incident Title
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Missing workshop safety boots"
              className="mt-1 w-full px-3 py-2.5 min-h-[44px] rounded-xl border border-stone-200 bg-stone-50 text-sm"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block text-xs font-semibold text-green-950">
              Category
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as DisciplineCategory)}
                className="mt-1 w-full px-2.5 py-2.5 min-h-[44px] rounded-xl border border-stone-200 bg-stone-50 text-xs"
              >
                <option value="Punctuality">Punctuality</option>
                <option value="Uniform & Workshop PPE">Uniform &amp; Workshop PPE</option>
                <option value="Classroom & Lab Conduct">Classroom &amp; Lab Conduct</option>
                <option value="Dormitory Rules">Dormitory Rules</option>
                <option value="Unauthorized Exit">Unauthorized Exit</option>
                <option value="Academic Integrity">Academic Integrity</option>
                <option value="Commendation">Commendation</option>
              </select>
            </label>

            <label className="block text-xs font-semibold text-green-950">
              Severity
              <select
                value={severity}
                onChange={(e) => setSeverity(e.target.value as DisciplineSeverity)}
                className="mt-1 w-full px-2.5 py-2.5 min-h-[44px] rounded-xl border border-stone-200 bg-stone-50 text-xs"
              >
                <option value="minor">Minor</option>
                <option value="moderate">Moderate</option>
                <option value="major">Major</option>
                <option value="commendation">Commendation (+)</option>
              </select>
            </label>

            <label className="block text-xs font-semibold text-green-950">
              Points (+/-)
              <input
                type="number"
                min={-50}
                max={50}
                required
                value={pointsDelta}
                onChange={(e) => setPointsDelta(e.target.value)}
                className="mt-1 w-full px-3 py-2.5 min-h-[44px] rounded-xl border border-stone-200 bg-stone-50 text-sm font-mono tabular-nums"
              />
            </label>
          </div>

          <label className="block text-xs font-semibold text-green-950">
            Details
            <textarea
              rows={2}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what happened..."
              className="mt-1 w-full px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-sm"
            />
          </label>

          <label className="block text-xs font-semibold text-green-950">
            Action Taken
            <input
              type="text"
              required
              value={actionTaken}
              onChange={(e) => setActionTaken(e.target.value)}
              placeholder="e.g. Written warning & parent SMS sent"
              className="mt-1 w-full px-3 py-2.5 min-h-[44px] rounded-xl border border-stone-200 bg-stone-50 text-sm"
            />
          </label>

          {error && (
            <p className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 min-h-[44px] rounded-xl border border-stone-200 text-sm font-semibold text-stone-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 min-h-[44px] rounded-xl bg-green-900 hover:bg-green-800 disabled:opacity-50 text-yellow-300 text-sm font-bold cursor-pointer"
            >
              {submitting ? 'Sending SMS...' : 'Save & Send Parent SMS'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function ExeatPassModal({
  permission,
  student,
  parent,
  onClose,
}: {
  permission: PermissionRecord | null;
  student?: StudentRecord;
  parent?: ParentRecord;
  onClose: () => void;
}) {
  if (!permission || !student) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-green-950/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="exeat-pass-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-white border border-green-900/20 overflow-hidden">
        <div className="bg-green-900 text-white p-5 flex items-center justify-between">
          <div>
            <p className="text-xs text-yellow-300 font-semibold">
              Garden TVET School (Ngoma) · Exit Pass
            </p>
            <h2 id="exeat-pass-title" className="text-lg font-bold font-mono">
              {permission.passCode}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close digital pass"
            className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center text-green-100 hover:bg-green-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-base font-bold text-green-950">{student.fullName}</p>
              <p className="text-xs text-stone-600">
                {student.trade} · {student.levelName} · {student.admissionNo}
              </p>
            </div>
            <QrCode className="w-12 h-12 text-green-950 shrink-0" aria-hidden="true" />
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs bg-yellow-50/70 rounded-xl p-3.5 border border-yellow-200">
            <div>
              <p className="text-stone-500">Status</p>
              <div className="mt-1">
                <PermissionStatusLabel status={permission.status} />
              </div>
            </div>
            <div>
              <p className="text-stone-500">Approved By</p>
              <p className="mt-1 font-bold text-green-950">
                {permission.reviewedByName ?? 'Patron Office'}
              </p>
            </div>
            <div>
              <p className="text-stone-500">Departure</p>
              <p className="mt-1 font-mono text-green-950 tabular-nums">
                {formatShortDateTime(permission.departureAt)}
              </p>
            </div>
            <div>
              <p className="text-stone-500">Expected Return</p>
              <p className="mt-1 font-mono text-green-950 tabular-nums">
                {formatShortDateTime(permission.expectedReturnAt)}
              </p>
            </div>
          </div>

          <div className="text-xs space-y-1">
            <p className="text-stone-500">Destination &amp; Reason</p>
            <p className="font-bold text-green-950">{permission.destination}</p>
            <p className="text-stone-600">{permission.reason}</p>
          </div>

          {parent && (
            <div className="text-xs pt-2 border-t border-stone-100 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-stone-600">
                  Parent: <strong className="text-green-950">{parent.fullName}</strong>
                </span>
                <span className="font-mono text-green-950 tabular-nums">{parent.phoneNumber}</span>
              </div>
              <p className="text-stone-500">
                Verified Home: {formatParentHomeAddress(parent)}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function RegisterParentModal({
  open,
  onClose,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    fullName: string;
    phoneNumber: string;
    secondaryPhone: string;
    email: string;
    relationship: string;
    nationalId: string;
    homeDistrict: string;
    homeSector: string;
    homeCell: string;
    homeVillage: string;
    passcode: string;
  }) => Promise<void>;
}) {
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('+250788');
  const [secondaryPhone, setSecondaryPhone] = useState('');
  const [email, setEmail] = useState('');
  const [relationship, setRelationship] = useState('Mother');
  const [nationalId, setNationalId] = useState('');
  const [homeDistrict, setHomeDistrict] = useState('Ngoma');
  const [homeSector, setHomeSector] = useState('Kibungo');
  const [homeCell, setHomeCell] = useState('');
  const [homeVillage, setHomeVillage] = useState('');
  const [passcode, setPasscode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onSubmit({
        fullName,
        phoneNumber,
        secondaryPhone,
        email,
        relationship,
        nationalId,
        homeDistrict,
        homeSector,
        homeCell,
        homeVillage,
        passcode,
      });
      setFullName('');
      setNationalId('');
      setHomeCell('');
      setHomeVillage('');
      setPasscode('');
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to register parent.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-green-950/50 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reg-par-title"
    >
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-white border border-green-900/20 p-6 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-4">
          <h2 id="reg-par-title" className="text-lg font-bold text-green-950">
            Add Parent Credentials &amp; Home Address
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close parent registration dialog"
            className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center text-stone-500 hover:bg-stone-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block text-xs font-semibold text-green-950 sm:col-span-2">
              Parent Full Name
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Jean Paul Habimana"
                className="mt-1 w-full px-3 py-2.5 min-h-[44px] rounded-xl border border-stone-200 bg-stone-50 text-sm"
              />
            </label>
            <label className="block text-xs font-semibold text-green-950">
              Relationship
              <select
                value={relationship}
                onChange={(e) => setRelationship(e.target.value)}
                className="mt-1 w-full px-2.5 py-2.5 min-h-[44px] rounded-xl border border-stone-200 bg-stone-50 text-sm"
              >
                <option value="Mother">Mother</option>
                <option value="Father">Father</option>
                <option value="Guardian">Guardian</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block text-xs font-semibold text-green-950">
              Primary Phone (SMS &amp; Login)
              <input
                type="tel"
                required
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="+250788123456"
                className="mt-1 w-full px-3 py-2.5 min-h-[44px] rounded-xl border border-stone-200 bg-stone-50 text-sm font-mono"
              />
            </label>
            <label className="block text-xs font-semibold text-green-950">
              Backup Phone (Optional)
              <input
                type="tel"
                value={secondaryPhone}
                onChange={(e) => setSecondaryPhone(e.target.value)}
                placeholder="+250722123456"
                className="mt-1 w-full px-3 py-2.5 min-h-[44px] rounded-xl border border-stone-200 bg-stone-50 text-sm font-mono"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block text-xs font-semibold text-green-950">
              National ID Number
              <input
                type="text"
                required
                value={nationalId}
                onChange={(e) => setNationalId(e.target.value)}
                placeholder="11985800..."
                className="mt-1 w-full px-3 py-2.5 min-h-[44px] rounded-xl border border-stone-200 bg-stone-50 text-sm font-mono"
              />
            </label>
            <label className="block text-xs font-semibold text-green-950">
              Parent Portal Passcode
              <input
                type="password"
                required
                minLength={4}
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Min 4 chars"
                className="mt-1 w-full px-3 py-2.5 min-h-[44px] rounded-xl border border-stone-200 bg-stone-50 text-sm"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-stone-100">
            <label className="block text-xs font-semibold text-green-950">
              District
              <input
                type="text"
                required
                value={homeDistrict}
                onChange={(e) => setHomeDistrict(e.target.value)}
                className="mt-1 w-full px-2.5 py-2 min-h-[40px] rounded-xl border border-stone-200 bg-stone-50 text-xs"
              />
            </label>
            <label className="block text-xs font-semibold text-green-950">
              Sector
              <input
                type="text"
                required
                value={homeSector}
                onChange={(e) => setHomeSector(e.target.value)}
                className="mt-1 w-full px-2.5 py-2 min-h-[40px] rounded-xl border border-stone-200 bg-stone-50 text-xs"
              />
            </label>
            <label className="block text-xs font-semibold text-green-950">
              Cell
              <input
                type="text"
                required
                value={homeCell}
                onChange={(e) => setHomeCell(e.target.value)}
                placeholder="Cyasemakamba"
                className="mt-1 w-full px-2.5 py-2 min-h-[40px] rounded-xl border border-stone-200 bg-stone-50 text-xs"
              />
            </label>
            <label className="block text-xs font-semibold text-green-950">
              Village
              <input
                type="text"
                required
                value={homeVillage}
                onChange={(e) => setHomeVillage(e.target.value)}
                placeholder="Gahima"
                className="mt-1 w-full px-2.5 py-2 min-h-[40px] rounded-xl border border-stone-200 bg-stone-50 text-xs"
              />
            </label>
          </div>

          <label className="block text-xs font-semibold text-green-950">
            Email (Optional)
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="parent@ngoma.rw"
              className="mt-1 w-full px-3 py-2 min-h-[40px] rounded-xl border border-stone-200 bg-stone-50 text-sm"
            />
          </label>

          {error && (
            <p className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 min-h-[44px] rounded-xl border border-stone-200 text-sm font-semibold text-stone-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 min-h-[44px] rounded-xl bg-green-900 hover:bg-green-800 disabled:opacity-50 text-yellow-300 text-sm font-bold cursor-pointer"
            >
              {submitting ? 'Saving...' : 'Save Parent Credentials'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function RegisterStudentModal({
  open,
  onClose,
  parents,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  parents: ParentRecord[];
  onSubmit: (payload: {
    fullName: string;
    gender: Gender;
    dateOfBirth: string;
    trade: TradeName;
    levelName: string;
    dormitory: string;
    feeBalance: number;
    avatarUrl?: string;
    existingParentId?: string;
    parentName?: string;
    parentPhone?: string;
    secondaryPhone?: string;
    relationship?: string;
    nationalId?: string;
    homeDistrict?: string;
    homeSector?: string;
    homeCell?: string;
    homeVillage?: string;
    parentPasscode?: string;
  }) => Promise<void>;
}) {
  const [fullName, setFullName] = useState('');
  const [gender, setGender] = useState<Gender>('Male');
  const [dateOfBirth, setDateOfBirth] = useState('2008-05-10');
  const [trade, setTrade] = useState<TradeName>('Software Development');
  const [levelName, setLevelName] = useState('Level 4');
  const [dormitory, setDormitory] = useState('Ngoma East Hall');
  const [feeBalance, setFeeBalance] = useState('175000');
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>(undefined);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [linkMode, setLinkMode] = useState<'existing' | 'new'>('existing');
  const [existingParentId, setExistingParentId] = useState(parents[0]?.id ?? '');

  const [parentName, setParentName] = useState('');
  const [parentPhone, setParentPhone] = useState('+250788');
  const [secondaryPhone, setSecondaryPhone] = useState('');
  const [relationship, setRelationship] = useState('Mother');
  const [nationalId, setNationalId] = useState('');
  const [homeDistrict, setHomeDistrict] = useState('Ngoma');
  const [homeSector, setHomeSector] = useState('Kibungo');
  const [homeCell, setHomeCell] = useState('');
  const [homeVillage, setHomeVillage] = useState('');
  const [parentPasscode, setParentPasscode] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onSubmit({
        fullName,
        gender,
        dateOfBirth,
        trade,
        levelName,
        dormitory,
        feeBalance: Number(feeBalance) || 0,
        avatarUrl,
        ...(linkMode === 'existing'
          ? { existingParentId: existingParentId || parents[0]?.id }
          : {
              parentName,
              parentPhone,
              secondaryPhone,
              relationship,
              nationalId,
              homeDistrict,
              homeSector,
              homeCell,
              homeVillage,
              parentPasscode,
            }),
      });
      setFullName('');
      setParentName('');
      setAvatarUrl(undefined);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to register student.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-green-950/50 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reg-stu-title"
    >
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-white border border-green-900/20 p-6 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-4">
          <h2 id="reg-stu-title" className="text-lg font-bold text-green-950">
            Enroll Student &amp; Link Parent
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close student registration dialog"
            className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center text-stone-500 hover:bg-stone-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs text-green-900 bg-yellow-50 border border-yellow-200 rounded-xl px-3 py-2 font-semibold">
          A permanent unique registration ID (GTS-2026-XXXX) &amp; student login email are assigned automatically upon registration.
        </p>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block text-xs font-semibold text-green-950 sm:col-span-2">
              Student Full Name
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Nadine Uwera"
                className="mt-1 w-full px-3 py-2.5 min-h-[44px] rounded-xl border border-stone-200 bg-stone-50 text-sm"
              />
            </label>
            <label className="block text-xs font-semibold text-green-950">
              Gender
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as Gender)}
                className="mt-1 w-full px-2.5 py-2.5 min-h-[44px] rounded-xl border border-stone-200 bg-stone-50 text-sm"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block text-xs font-semibold text-green-950">
              Date of Birth
              <input
                type="date"
                required
                value={dateOfBirth}
                onChange={(e) => setDateOfBirth(e.target.value)}
                className="mt-1 w-full px-3 py-2 min-h-[42px] rounded-xl border border-stone-200 bg-stone-50 text-sm font-mono"
              />
            </label>
            <label className="block text-xs font-semibold text-green-950">
              Student Passport Photo (Optional)
              <input
                type="file"
                accept="image/png,image/jpeg"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  setUploadingPhoto(true);
                  setError(null);
                  try {
                    const res = await uploadFile(f);
                    setAvatarUrl(res.fileUrl);
                  } catch (err: any) {
                    setError(err.message || 'Failed to upload student photo.');
                  } finally {
                    setUploadingPhoto(false);
                  }
                }}
                className="mt-1 w-full px-2.5 py-1.5 min-h-[42px] rounded-xl border border-stone-200 bg-stone-50 text-xs"
              />
              {uploadingPhoto && (
                <span className="text-[11px] text-stone-500">Uploading photo...</span>
              )}
              {avatarUrl && (
                <span className="text-[11px] font-semibold text-green-800">
                  Photo uploaded and attached
                </span>
              )}
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block text-xs font-semibold text-green-950">
              Trade (Garden TVET School)
              <select
                value={trade}
                onChange={(e) => setTrade(e.target.value as TradeName)}
                className="mt-1 w-full px-3 py-2.5 min-h-[44px] rounded-xl border border-stone-200 bg-stone-50 text-sm"
              >
                {SCHOOL_TRADES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-semibold text-green-950">
              Level
              <select
                value={levelName}
                onChange={(e) => setLevelName(e.target.value)}
                className="mt-1 w-full px-3 py-2.5 min-h-[44px] rounded-xl border border-stone-200 bg-stone-50 text-sm"
              >
                <option value="Level 3">Level 3</option>
                <option value="Level 4">Level 4</option>
                <option value="Level 5">Level 5</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block text-xs font-semibold text-green-950">
              Dormitory
              <input
                type="text"
                required
                value={dormitory}
                onChange={(e) => setDormitory(e.target.value)}
                className="mt-1 w-full px-3 py-2.5 min-h-[44px] rounded-xl border border-stone-200 bg-stone-50 text-sm"
              />
            </label>
            <label className="block text-xs font-semibold text-green-950">
              Fee Balance (RWF)
              <input
                type="number"
                min={0}
                value={feeBalance}
                onChange={(e) => setFeeBalance(e.target.value)}
                className="mt-1 w-full px-3 py-2.5 min-h-[44px] rounded-xl border border-stone-200 bg-stone-50 text-sm font-mono"
              />
            </label>
          </div>

          <div className="pt-2 border-t border-stone-100 space-y-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setLinkMode('existing')}
                className={`flex-1 py-2 rounded-lg text-xs font-bold cursor-pointer ${
                  linkMode === 'existing'
                    ? 'bg-green-900 text-white'
                    : 'bg-stone-100 text-stone-700'
                }`}
              >
                Link Existing Parent
              </button>
              <button
                type="button"
                onClick={() => setLinkMode('new')}
                className={`flex-1 py-2 rounded-lg text-xs font-bold cursor-pointer ${
                  linkMode === 'new'
                    ? 'bg-green-900 text-white'
                    : 'bg-stone-100 text-stone-700'
                }`}
              >
                Register New Parent
              </button>
            </div>

            {linkMode === 'existing' ? (
              <label className="block text-xs font-semibold text-green-950">
                Select Registered Parent
                <select
                  value={existingParentId}
                  onChange={(e) => setExistingParentId(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 min-h-[44px] rounded-xl border border-stone-200 bg-stone-50 text-sm"
                >
                  {parents.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.fullName} ({p.phoneNumber}) — {formatParentHomeAddress(p)}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <div className="space-y-2.5 bg-yellow-50/50 border border-yellow-200 rounded-xl p-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    value={parentName}
                    onChange={(e) => setParentName(e.target.value)}
                    placeholder="Parent full name"
                    aria-label="New parent full name"
                    className="px-3 py-2 min-h-[40px] rounded-lg border border-stone-200 bg-white text-xs"
                  />
                  <select
                    value={relationship}
                    onChange={(e) => setRelationship(e.target.value)}
                    aria-label="Parent relationship"
                    className="px-3 py-2 min-h-[40px] rounded-lg border border-stone-200 bg-white text-xs"
                  >
                    <option value="Mother">Mother</option>
                    <option value="Father">Father</option>
                    <option value="Guardian">Guardian</option>
                  </select>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="tel"
                    required
                    value={parentPhone}
                    onChange={(e) => setParentPhone(e.target.value)}
                    placeholder="Primary phone (+250788...)"
                    aria-label="New parent primary phone"
                    className="px-3 py-2 min-h-[40px] rounded-lg border border-stone-200 bg-white text-xs font-mono"
                  />
                  <input
                    type="tel"
                    value={secondaryPhone}
                    onChange={(e) => setSecondaryPhone(e.target.value)}
                    placeholder="Backup phone (optional)"
                    aria-label="New parent backup phone"
                    className="px-3 py-2 min-h-[40px] rounded-lg border border-stone-200 bg-white text-xs font-mono"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    value={nationalId}
                    onChange={(e) => setNationalId(e.target.value)}
                    placeholder="National ID"
                    aria-label="New parent National ID"
                    className="px-3 py-2 min-h-[40px] rounded-lg border border-stone-200 bg-white text-xs font-mono"
                  />
                  <input
                    type="password"
                    required
                    minLength={4}
                    value={parentPasscode}
                    onChange={(e) => setParentPasscode(e.target.value)}
                    placeholder="Parent portal passcode"
                    aria-label="New parent portal passcode"
                    className="px-3 py-2 min-h-[40px] rounded-lg border border-stone-200 bg-white text-xs"
                  />
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <input
                    type="text"
                    required
                    value={homeDistrict}
                    onChange={(e) => setHomeDistrict(e.target.value)}
                    placeholder="District"
                    aria-label="Home District"
                    className="px-2.5 py-2 min-h-[38px] rounded-lg border border-stone-200 bg-white text-xs"
                  />
                  <input
                    type="text"
                    required
                    value={homeSector}
                    onChange={(e) => setHomeSector(e.target.value)}
                    placeholder="Sector"
                    aria-label="Home Sector"
                    className="px-2.5 py-2 min-h-[38px] rounded-lg border border-stone-200 bg-white text-xs"
                  />
                  <input
                    type="text"
                    required
                    value={homeCell}
                    onChange={(e) => setHomeCell(e.target.value)}
                    placeholder="Cell"
                    aria-label="Home Cell"
                    className="px-2.5 py-2 min-h-[38px] rounded-lg border border-stone-200 bg-white text-xs"
                  />
                  <input
                    type="text"
                    required
                    value={homeVillage}
                    onChange={(e) => setHomeVillage(e.target.value)}
                    placeholder="Village"
                    aria-label="Home Village"
                    className="px-2.5 py-2 min-h-[38px] rounded-lg border border-stone-200 bg-white text-xs"
                  />
                </div>
              </div>
            )}
          </div>

          {error && (
            <p className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 min-h-[44px] rounded-xl border border-stone-200 text-sm font-semibold text-stone-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 min-h-[44px] rounded-xl bg-yellow-400 hover:bg-yellow-300 disabled:opacity-50 text-green-950 text-sm font-bold cursor-pointer"
            >
              {submitting ? 'Saving...' : 'Save Student & Link'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function FeeReceiptModal({
  payment,
  student,
  onClose,
}: {
  payment: FeePaymentRecord | null;
  student?: StudentRecord;
  onClose: () => void;
}) {
  if (!payment) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-green-950/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-2xl bg-white border border-green-900/20 overflow-hidden">
        <div className="bg-green-900 text-white p-5 flex items-center justify-between">
          <div>
            <p className="text-xs text-yellow-300 font-semibold">
              Garden TVET TSS (Ngoma) · Official Payment Receipt
            </p>
            <h2 className="text-lg font-extrabold font-mono">{payment.receiptNo}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close receipt"
            className="p-2 rounded-lg text-green-100 hover:bg-green-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-stone-500">Student</p>
              <p className="text-sm font-extrabold text-green-950">
                {student?.fullName ?? payment.studentId}
              </p>
              <p className="font-mono text-stone-600">{student?.admissionNo}</p>
            </div>
            <div className="text-right">
              <p className="text-stone-500">Reference No</p>
              <p className="font-mono font-bold text-green-950">{payment.referenceNo}</p>
            </div>
          </div>

          <div className="rounded-xl bg-yellow-50 border border-yellow-200 p-4 space-y-2">
            <div className="flex justify-between">
              <span className="text-stone-600">Amount Paid</span>
              <span className="font-mono font-extrabold text-green-950 text-sm">
                {payment.amount.toLocaleString()} RWF
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-600">Payment Method</span>
              <span className="font-bold text-green-950">{payment.paymentMethod}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-600">Academic Term</span>
              <span className="font-bold text-green-950">
                {payment.academicYear} · {payment.termName}
              </span>
            </div>
            {student && (
              <div className="flex justify-between pt-2 border-t border-yellow-200">
                <span className="text-stone-600">Remaining Balance</span>
                <span className="font-mono font-extrabold text-green-950">
                  {student.feeBalance.toLocaleString()} RWF
                </span>
              </div>
            )}
          </div>

          <p className="text-stone-500">
            Note: {payment.note} · Confirmed by {payment.recordedByName} on{' '}
            {formatShortDateTime(payment.createdAt)}
          </p>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-green-900 text-yellow-300 font-bold cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              Print Receipt
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ReportCardModal({
  student,
  snapshot,
  user,
  onClose,
}: {
  student: StudentRecord | null;
  snapshot: SchoolSnapshot;
  user: SessionUser;
  onClose: () => void;
}) {
  if (!student) return null;
  const publishedOnly = user.role === 'student' || user.role === 'parent';
  const report = buildClassAcademicReports({
    students: snapshot.students,
    classId: student.classId,
    modules: snapshot.modules,
    assessments: snapshot.assessments,
    marks: snapshot.marks,
    publishedOnly,
  }).find((r) => r.student.id === student.id);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-green-950/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-2xl rounded-2xl bg-white border border-green-900/20 overflow-hidden max-h-[90vh] flex flex-col">
        <div className="bg-green-900 text-white p-5 flex items-center justify-between shrink-0">
          <div>
            <p className="text-xs text-yellow-300 font-semibold">
              Garden TVET TSS (Ngoma) · Official Academic Report Card
            </p>
            <h2 className="text-lg font-extrabold">
              {student.fullName} ({student.admissionNo})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report card"
            className="p-2 rounded-lg text-green-100 hover:bg-green-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4 overflow-y-auto text-xs">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-yellow-50/70 border border-yellow-200 rounded-xl p-3.5">
            <div>
              <p className="text-stone-500">Trade &amp; Class</p>
              <p className="font-bold text-green-950">
                {student.trade} · {student.className}
              </p>
            </div>
            <div>
              <p className="text-stone-500">Conduct Score</p>
              <p className="font-mono font-bold text-green-950">{student.conductScore}/100</p>
            </div>
            <div>
              <p className="text-stone-500">Overall Average</p>
              <p className="font-mono font-extrabold text-green-900 text-sm">
                {report ? `${report.overallPercent}%` : '—'}
              </p>
            </div>
            <div>
              <p className="text-stone-500">Class Position</p>
              <p className="font-mono font-bold text-green-950">
                {report ? `#${report.rankInClass} of ${report.classSize}` : '—'}
              </p>
            </div>
          </div>

          <div className="border border-stone-200 rounded-xl overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-stone-50 border-b border-stone-200 font-bold text-green-950">
                  <th className="py-2.5 px-3">Module</th>
                  <th className="py-2.5 px-3">Assessments</th>
                  <th className="py-2.5 px-3">Average</th>
                  <th className="py-2.5 px-3">Competence Grade</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {report?.modules.map((m) => (
                  <tr key={m.module.id}>
                    <td className="py-2.5 px-3 font-bold text-green-950">{m.module.name}</td>
                    <td className="py-2.5 px-3 text-stone-600">
                      {m.assessments
                        .map((a) => `${a.config.title}: ${a.score ?? '—'}/${a.config.maxMarks}`)
                        .join(' · ')}
                    </td>
                    <td className="py-2.5 px-3 font-mono font-bold">{m.totalPercent}%</td>
                    <td className="py-2.5 px-3 font-semibold text-green-800">{m.grade}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between pt-2">
            <span className="text-stone-500">
              {publishedOnly
                ? 'Verified & Published by Director of Studies (DOS)'
                : 'Academic Office Preview'}
            </span>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-green-900 text-yellow-300 font-bold cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              Print Report Card
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ChangePasswordModal({
  open,
  onClose,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  onSubmit: (currentPassword: string, newPassword: string) => Promise<void>;
}) {
  const [currentPass, setCurrentPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-green-950/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-2xl bg-white border border-green-900/20 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-green-950">Change Your Password</h2>
          <button type="button" onClick={onClose} className="p-1.5 text-stone-500 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setErr(null);
            setBusy(true);
            try {
              await onSubmit(currentPass, newPass);
              setCurrentPass('');
              setNewPass('');
              onClose();
            } catch (error: any) {
              setErr(error.message || 'Password change failed.');
            } finally {
              setBusy(false);
            }
          }}
          className="space-y-3"
        >
          <input
            type="password"
            required
            value={currentPass}
            onChange={(e) => setCurrentPass(e.target.value)}
            placeholder="Current password"
            className="w-full px-3 py-2.5 rounded-xl border border-stone-200 bg-stone-50 text-sm"
          />
          <input
            type="password"
            required
            minLength={6}
            value={newPass}
            onChange={(e) => setNewPass(e.target.value)}
            placeholder="New password (min 6 characters)"
            className="w-full px-3 py-2.5 rounded-xl border border-stone-200 bg-stone-50 text-sm"
          />
          {err && <p className="text-xs font-semibold text-red-700">{err}</p>}
          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 rounded-xl bg-green-900 text-yellow-300 text-sm font-bold cursor-pointer"
          >
            {busy ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>
    </div>
  );
}

export function ProfileModal({
  open,
  onClose,
  user,
  snapshot,
  onUserUpdated,
  onChangePassword,
}: {
  open: boolean;
  onClose: () => void;
  user: SessionUser;
  snapshot: SchoolSnapshot;
  onUserUpdated: (updated: SessionUser) => Promise<void>;
  onChangePassword: (currentPassword: string, newPassword: string) => Promise<void>;
}) {
  const [fullName, setFullName] = useState(user.name);
  const [phoneNumber, setPhoneNumber] = useState(user.phoneNumber ?? '');
  const [avatarUrl, setAvatarUrl] = useState(user.avatarUrl ?? '');
  const [uploading, setUploading] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPass, setCurrentPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [savingPass, setSavingPass] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  if (!open) return null;

  const linkedStudent = user.studentId
    ? snapshot.students.find((s) => s.id === user.studentId)
    : undefined;
  const linkedParent = linkedStudent
    ? snapshot.parents.find((p) => p.id === linkedStudent.parentId)
    : user.parentId
    ? snapshot.parents.find((p) => p.id === user.parentId)
    : undefined;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-green-950/50 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
    >
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-white border border-green-900/20 p-6 space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={user.name}
                className="w-12 h-12 rounded-full object-cover border-2 border-yellow-400"
              />
            ) : (
              <div className="w-12 h-12 rounded-full bg-green-900 text-yellow-300 flex items-center justify-center">
                <UserCircle className="w-7 h-7" />
              </div>
            )}
            <div>
              <h2 id="profile-modal-title" className="text-base font-extrabold text-green-950">
                My Garden Link Profile
              </h2>
              <p className="text-xs text-stone-500 font-semibold">
                {getRoleDisplayName(user.role)} · {user.email}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile dialog"
            className="p-2 rounded-lg text-stone-500 hover:bg-stone-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="rounded-xl bg-yellow-50/70 border border-yellow-200 p-3 text-xs space-y-1">
          <div className="flex justify-between">
            <span className="text-stone-600">Last Sign-in</span>
            <span className="font-mono font-semibold text-green-950">
              {user.lastLoginAt ? formatShortDateTime(user.lastLoginAt) : 'Active Session'}
            </span>
          </div>
          {linkedStudent && (
            <>
              <div className="flex justify-between">
                <span className="text-stone-600">Permanent Reg No</span>
                <span className="font-mono font-bold text-green-950">
                  {linkedStudent.admissionNo}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-600">Trade &amp; Class</span>
                <span className="font-bold text-green-950">
                  {linkedStudent.trade} · {linkedStudent.className}
                </span>
              </div>
            </>
          )}
          {linkedParent && (
            <div className="flex justify-between">
              <span className="text-stone-600">Linked Guardian</span>
              <span className="font-semibold text-green-950">
                {linkedParent.fullName} ({linkedParent.phoneNumber})
              </span>
            </div>
          )}
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setFeedback(null);
            setSavingProfile(true);
            try {
              const res = await updateProfile({
                fullName: user.role === 'student' ? undefined : fullName,
                phoneNumber,
                avatarUrl: avatarUrl || undefined,
              });
              await onUserUpdated(res.user);
              setFeedback({ tone: 'ok', text: 'Profile details saved.' });
            } catch (err: any) {
              setFeedback({ tone: 'err', text: err.message || 'Failed to save profile.' });
            } finally {
              setSavingProfile(false);
            }
          }}
          className="space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block text-xs font-semibold text-green-950">
              Full Name
              <input
                type="text"
                disabled={user.role === 'student'}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1 w-full px-3 py-2 min-h-[40px] rounded-xl border border-stone-200 bg-stone-50 text-xs disabled:opacity-60"
              />
            </label>
            <label className="block text-xs font-semibold text-green-950">
              Phone Number
              <input
                type="tel"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="+250788..."
                className="mt-1 w-full px-3 py-2 min-h-[40px] rounded-xl border border-stone-200 bg-stone-50 text-xs font-mono"
              />
            </label>
          </div>

          <label className="block text-xs font-semibold text-green-950">
            <span className="inline-flex items-center gap-1.5">
              <Camera className="w-3.5 h-3.5 text-green-800" />
              Upload New Profile Photo (PNG / JPG)
            </span>
            <input
              type="file"
              accept="image/png,image/jpeg"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                setUploading(true);
                setFeedback(null);
                try {
                  const res = await uploadFile(f);
                  setAvatarUrl(res.fileUrl);
                } catch (err: any) {
                  setFeedback({ tone: 'err', text: err.message || 'Photo upload failed.' });
                } finally {
                  setUploading(false);
                }
              }}
              className="mt-1 w-full px-2.5 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs"
            />
            {uploading && <span className="text-[11px] text-stone-500">Uploading avatar...</span>}
          </label>

          <button
            type="submit"
            disabled={savingProfile || uploading}
            className="w-full py-2.5 min-h-[42px] rounded-xl bg-green-900 hover:bg-green-800 disabled:opacity-50 text-yellow-300 text-xs font-bold cursor-pointer"
          >
            {savingProfile ? 'Saving Profile...' : 'Save Profile Changes'}
          </button>
        </form>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setFeedback(null);
            setSavingPass(true);
            try {
              await onChangePassword(currentPass, newPass);
              setCurrentPass('');
              setNewPass('');
              setFeedback({ tone: 'ok', text: 'Password updated cleanly.' });
            } catch (err: any) {
              setFeedback({ tone: 'err', text: err.message || 'Password update failed.' });
            } finally {
              setSavingPass(false);
            }
          }}
          className="pt-4 border-t border-stone-200 space-y-2.5"
        >
          <p className="text-xs font-extrabold text-green-950">Update Account Password</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="password"
              required
              value={currentPass}
              onChange={(e) => setCurrentPass(e.target.value)}
              placeholder="Current password"
              aria-label="Current password"
              className="px-3 py-2 min-h-[40px] rounded-xl border border-stone-200 bg-stone-50 text-xs"
            />
            <input
              type="password"
              required
              minLength={6}
              value={newPass}
              onChange={(e) => setNewPass(e.target.value)}
              placeholder="New password (min 6 chars)"
              aria-label="New password"
              className="px-3 py-2 min-h-[40px] rounded-xl border border-stone-200 bg-stone-50 text-xs"
            />
          </div>
          <button
            type="submit"
            disabled={savingPass}
            className="w-full py-2 min-h-[40px] rounded-xl border border-green-900/20 bg-yellow-400 hover:bg-yellow-300 text-green-950 text-xs font-bold cursor-pointer"
          >
            {savingPass ? 'Updating Password...' : 'Change Password'}
          </button>
        </form>

        {feedback && (
          <p
            className={`text-xs font-semibold rounded-xl px-3 py-2 border ${
              feedback.tone === 'ok'
                ? 'bg-green-50 border-green-200 text-green-900'
                : 'bg-red-50 border-red-200 text-red-700'
            }`}
          >
            {feedback.text}
          </p>
        )}
      </div>
    </div>
  );
}
