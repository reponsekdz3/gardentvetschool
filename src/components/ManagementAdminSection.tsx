import { useMemo, useState } from 'react';
import {
  Activity,
  Download,
  Globe,
  ImagePlus,
  Megaphone,
  MessageSquarePlus,
  Pencil,
  Search,
  Shield,
  Trash2,
  UserPlus,
} from 'lucide-react';
import {
  addWebsiteGalleryItem,
  createAnnouncement,
  createUserAccount,
  deleteAnnouncement,
  deleteWebsiteGalleryItem,
  downloadSystemBackup,
  reviewParentSuggestion,
  submitParentSuggestion,
  updateAnnouncement,
  updateUserAccount,
  updateUserAccountStatus,
  updateWebsiteContent,
  uploadFile,
} from '../api/client';
import {
  canRolePerformAction,
  formatShortDateTime,
  getRoleDisplayName,
} from '../shared/schoolRules';
import {
  ALL_USER_ROLES,
  SCHOOL_TRADES,
  type AnnouncementRecord,
  type ParentSuggestionRecord,
  type SchoolSnapshot,
  type SessionUser,
  type SuggestionStatus,
  type TradeName,
  type UserRole,
} from '../shared/types';

interface ManagementAdminSectionProps {
  snapshot: SchoolSnapshot;
  user: SessionUser;
  mode: 'users' | 'suggestions' | 'announcements' | 'audit';
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export function ManagementAdminSection({
  snapshot,
  user,
  mode,
  onRefresh,
  onNotify,
}: ManagementAdminSectionProps) {
  const canManageUsers = canRolePerformAction(user.role, 'manage_users');
  const canReviewSuggestions = canRolePerformAction(user.role, 'review_parent_suggestion');
  const canSubmitSuggestion = canRolePerformAction(user.role, 'submit_parent_suggestion');
  const canManageAnnouncements = canRolePerformAction(
    user.role,
    'manage_announcements_website'
  );

  // User creation form
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('teacher');
  const [newPhone, setNewPhone] = useState('+250788');
  const [newPass, setNewPass] = useState('garden2026');
  const [isClassTeacher, setIsClassTeacher] = useState(false);

  // User editing form
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editUserName, setEditUserName] = useState('');
  const [editUserPhone, setEditUserPhone] = useState('');
  const [editUserRole, setEditUserRole] = useState<UserRole>('teacher');
  const [editUserStatus, setEditUserStatus] = useState<'active' | 'suspended' | 'inactive'>('active');
  const [editUserClassTeacher, setEditUserClassTeacher] = useState(false);
  const [editUserResetPass, setEditUserResetPass] = useState('');

  // Parent suggestion form + filters
  const [sugCat, setSugCat] =
    useState<ParentSuggestionRecord['category']>('Academics');
  const [sugTitle, setSugTitle] = useState('');
  const [sugMessage, setSugMessage] = useState('');
  const [replyById, setReplyById] = useState<Record<string, string>>({});
  const [sugSearch, setSugSearch] = useState('');
  const [sugStatusFilter, setSugStatusFilter] = useState<'all' | SuggestionStatus>('all');

  // Announcement form + edit state
  const [annTitle, setAnnTitle] = useState('');
  const [annContent, setAnnContent] = useState('');
  const [annCategory, setAnnCategory] =
    useState<AnnouncementRecord['category']>('Administration');
  const [annAudience, setAnnAudience] =
    useState<AnnouncementRecord['audience']>('all');
  const [annPublic, setAnnPublic] = useState(true);
  const [editingAnnId, setEditingAnnId] = useState<string | null>(null);
  const [editAnnTitle, setEditAnnTitle] = useState('');
  const [editAnnContent, setEditAnnContent] = useState('');
  const [editAnnAudience, setEditAnnAudience] = useState<AnnouncementRecord['audience']>('all');
  const [editAnnCategory, setEditAnnCategory] = useState<AnnouncementRecord['category']>('Administration');
  const [editAnnPublic, setEditAnnPublic] = useState(true);

  // Public Website CMS state
  const [webSchoolName, setWebSchoolName] = useState(snapshot.website.schoolName);
  const [webLocation, setWebLocation] = useState(snapshot.website.locationLabel);
  const [webTagline, setWebTagline] = useState(snapshot.website.tagline);
  const [webAbout, setWebAbout] = useState(snapshot.website.aboutSummary);
  const [webHistory, setWebHistory] = useState(snapshot.website.historySummary);
  const [webLeadership, setWebLeadership] = useState(snapshot.website.leadershipNote);
  const [webAdmissions, setWebAdmissions] = useState(snapshot.website.admissionsInfo);
  const [webEmail, setWebEmail] = useState(snapshot.website.contactEmail);
  const [webPhone, setWebPhone] = useState(snapshot.website.contactPhone);

  // Campus Gallery Upload state
  const [galTitle, setGalTitle] = useState('');
  const [galCaption, setGalCaption] = useState('');
  const [galTrade, setGalTrade] = useState<TradeName | 'Campus'>('Campus');
  const [galFile, setGalFile] = useState<File | null>(null);

  // Audit Log search & filter
  const [auditSearch, setAuditSearch] = useState('');
  const [auditRoleFilter, setAuditRoleFilter] = useState<'all' | UserRole>('all');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filteredSuggestions = useMemo(() => {
    const q = sugSearch.trim().toLowerCase();
    return snapshot.parentSuggestions.filter((s) => {
      if (sugStatusFilter !== 'all' && s.status !== sugStatusFilter) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.message.toLowerCase().includes(q) ||
        s.parentName.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q)
      );
    });
  }, [snapshot.parentSuggestions, sugSearch, sugStatusFilter]);

  const filteredLogs = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return snapshot.activityLogs.filter((log) => {
      if (auditRoleFilter !== 'all' && log.actorRole !== auditRoleFilter) return false;
      if (!q) return true;
      return (
        log.action.toLowerCase().includes(q) ||
        log.actorName.toLowerCase().includes(q) ||
        log.details.toLowerCase().includes(q)
      );
    });
  }, [snapshot.activityLogs, auditSearch, auditRoleFilter]);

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

  const handleDownloadBackup = async () => {
    setError(null);
    setBusy(true);
    try {
      const backup = await downloadSystemBackup();
      const json = JSON.stringify(backup, null, 2);
      const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `garden-link-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      onNotify('Sanitized JSON system backup downloaded.');
    } catch (err: any) {
      setError(err.message || 'Failed to download backup.');
    } finally {
      setBusy(false);
    }
  };

  const handleExportAuditCsv = () => {
    const header = ['Timestamp', 'Actor', 'Role', 'Action', 'Details'];
    const rows = filteredLogs.map((l) => [
      l.createdAt,
      `"${l.actorName}"`,
      l.actorRole,
      `"${l.action}"`,
      `"${l.details.replace(/"/g, '""')}"`,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `garden-tss-audit-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (mode === 'users') {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-green-950">
              User Accounts &amp; Role Access Lifecycle
            </h1>
            <p className="text-sm text-stone-600 mt-0.5">
              Representer &amp; Adviser governance across all 11 Garden Link roles. Suspended accounts are immediately blocked at sign-in and API access.
            </p>
          </div>
          {canManageUsers && (
            <button
              type="button"
              disabled={busy}
              onClick={handleDownloadBackup}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl border border-green-900/20 bg-white hover:bg-yellow-50 text-xs font-bold text-green-950 cursor-pointer shrink-0"
            >
              <Download className="w-4 h-4" />
              Download Sanitized JSON Backup
            </button>
          )}
        </div>

        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-semibold text-red-700">
            {error}
          </div>
        )}

        {canManageUsers && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              run(
                () =>
                  createUserAccount({
                    fullName: newName,
                    email: newEmail,
                    role: newRole,
                    phoneNumber: newPhone,
                    password: newPass,
                    isClassTeacher,
                  }),
                `Created ${newRole} account for ${newName}.`
              ).then(() => {
                setNewName('');
                setNewEmail('');
              });
            }}
            className="rounded-2xl border border-green-900/15 bg-white p-5 space-y-3"
          >
            <h2 className="text-sm font-extrabold text-green-950 flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-green-800" />
              Create New Garden Link User Account
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Full Name"
                className="px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs"
              />
              <input
                type="email"
                required
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="Unique Email"
                className="px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs"
              />
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as UserRole)}
                className="px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs font-semibold"
              >
                {ALL_USER_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {getRoleDisplayName(r)}
                  </option>
                ))}
              </select>
              <input
                type="tel"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="Phone (+250...)"
                className="px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs font-mono"
              />
              <input
                type="password"
                required
                minLength={6}
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                placeholder="Initial Password"
                className="px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-stone-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isClassTeacher}
                  onChange={(e) => setIsClassTeacher(e.target.checked)}
                />
                Grant Class Teacher daily attendance privileges (for teachers)
              </label>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-xl bg-yellow-400 text-green-950 text-xs font-extrabold cursor-pointer"
              >
                + Create Account
              </button>
            </div>
          </form>
        )}

        {/* Inline Edit User Drawer */}
        {editingUserId && canManageUsers && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              run(
                () =>
                  updateUserAccount(editingUserId, {
                    fullName: editUserName,
                    phoneNumber: editUserPhone,
                    role: editUserRole,
                    accountStatus: editUserStatus,
                    isClassTeacher: editUserClassTeacher,
                    resetPassword: editUserResetPass.trim() ? editUserResetPass.trim() : undefined,
                  }),
                `Updated account details for ${editUserName}.`
              ).then(() => {
                setEditingUserId(null);
                setEditUserResetPass('');
              });
            }}
            className="rounded-2xl border border-amber-300 bg-amber-50/70 p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-extrabold text-green-950">Edit User Account &amp; Password Reset</h3>
              <button
                type="button"
                onClick={() => setEditingUserId(null)}
                className="text-xs font-bold text-stone-600 cursor-pointer"
              >
                Cancel
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              <input
                type="text"
                required
                value={editUserName}
                onChange={(e) => setEditUserName(e.target.value)}
                placeholder="Full Name"
                className="px-3 py-2 rounded-xl border border-stone-300 bg-white text-xs"
              />
              <input
                type="tel"
                value={editUserPhone}
                onChange={(e) => setEditUserPhone(e.target.value)}
                placeholder="Phone"
                className="px-3 py-2 rounded-xl border border-stone-300 bg-white text-xs font-mono"
              />
              <select
                value={editUserRole}
                onChange={(e) => setEditUserRole(e.target.value as UserRole)}
                className="px-3 py-2 rounded-xl border border-stone-300 bg-white text-xs font-semibold"
              >
                {ALL_USER_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {getRoleDisplayName(r)}
                  </option>
                ))}
              </select>
              <select
                value={editUserStatus}
                onChange={(e) => setEditUserStatus(e.target.value as any)}
                className="px-3 py-2 rounded-xl border border-stone-300 bg-white text-xs font-semibold"
              >
                <option value="active">Active</option>
                <option value="suspended">Suspended</option>
                <option value="inactive">Inactive</option>
              </select>
              <input
                type="password"
                minLength={6}
                value={editUserResetPass}
                onChange={(e) => setEditUserResetPass(e.target.value)}
                placeholder="Reset password (optional)"
                className="px-3 py-2 rounded-xl border border-stone-300 bg-white text-xs"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-green-950 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editUserClassTeacher}
                  onChange={(e) => setEditUserClassTeacher(e.target.checked)}
                />
                Class Teacher Privilege
              </label>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-xl bg-green-900 text-yellow-300 text-xs font-bold cursor-pointer"
              >
                Save Account Changes
              </button>
            </div>
          </form>
        )}

        <div className="rounded-2xl border border-green-900/15 bg-white overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-green-900/10 bg-yellow-50/70 text-green-950 font-bold">
                <th className="py-3 px-4">User &amp; Email</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Phone</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Access Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {snapshot.users.map((u) => (
                <tr key={u.id}>
                  <td className="py-3 px-4">
                    <p className="font-bold text-green-950">{u.fullName}</p>
                    <p className="font-mono text-stone-500">{u.email}</p>
                  </td>
                  <td className="py-3 px-4 font-semibold">{getRoleDisplayName(u.role)}</td>
                  <td className="py-3 px-4 font-mono">{u.phoneNumber || '—'}</td>
                  <td className="py-3 px-4">
                    <span
                      className={`px-2 py-0.5 rounded font-bold uppercase ${
                        u.accountStatus === 'active'
                          ? 'bg-green-100 text-green-900'
                          : 'bg-red-100 text-red-700'
                      }`}
                    >
                      {u.accountStatus}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    {canManageUsers && (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingUserId(u.id);
                            setEditUserName(u.fullName);
                            setEditUserPhone(u.phoneNumber ?? '');
                            setEditUserRole(u.role);
                            setEditUserStatus(u.accountStatus);
                            setEditUserClassTeacher(Boolean(u.isClassTeacher));
                            setEditUserResetPass('');
                          }}
                          title={`Edit ${u.email}`}
                          className="p-1.5 rounded-lg border border-stone-200 bg-stone-50 hover:bg-yellow-50 text-green-900 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {u.id !== user.id && (
                          <select
                            aria-label={`Change status for ${u.email}`}
                            value={u.accountStatus}
                            onChange={(e) =>
                              run(
                                () =>
                                  updateUserAccountStatus(u.id, {
                                    accountStatus: e.target.value as any,
                                  }),
                                `Updated ${u.email} status to ${e.target.value}.`
                              )
                            }
                            className="px-2 py-1 rounded border border-stone-200 bg-stone-50 text-xs font-semibold"
                          >
                            <option value="active">Active</option>
                            <option value="suspended">Suspended</option>
                            <option value="inactive">Inactive</option>
                          </select>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (mode === 'suggestions') {
    const statuses: SuggestionStatus[] = [
      'Submitted',
      'Under review',
      'In progress',
      'Responded',
      'Resolved',
      'Closed',
    ];
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-green-950">
            Parent Suggestions, Feedback &amp; Tracking
          </h1>
          <p className="text-sm text-stone-600 mt-0.5">
            Direct communication channel between families and school leadership with live status tracking.
          </p>
        </div>

        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-semibold text-red-700">
            {error}
          </div>
        )}

        {canSubmitSuggestion && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              run(
                () =>
                  submitParentSuggestion({
                    category: sugCat,
                    title: sugTitle,
                    message: sugMessage,
                  }),
                'Your suggestion has been submitted to school leadership.'
              ).then(() => {
                setSugTitle('');
                setSugMessage('');
              });
            }}
            className="rounded-2xl border border-yellow-300 bg-yellow-50/70 p-5 space-y-3"
          >
            <h2 className="text-sm font-extrabold text-green-950 flex items-center gap-2">
              <MessageSquarePlus className="w-4 h-4 text-green-800" />
              Submit Suggestion or Concern to School Leadership
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <select
                value={sugCat}
                onChange={(e) => setSugCat(e.target.value as any)}
                className="px-3 py-2.5 rounded-xl border border-stone-300 bg-white text-xs font-semibold"
              >
                <option value="Academics">Academics</option>
                <option value="Discipline & Welfare">Discipline &amp; Welfare</option>
                <option value="School Fees">School Fees</option>
                <option value="Canteen & Boarding">Canteen &amp; Boarding</option>
                <option value="General Feedback">General Feedback</option>
              </select>
              <input
                type="text"
                required
                value={sugTitle}
                onChange={(e) => setSugTitle(e.target.value)}
                placeholder="Subject / Title"
                className="sm:col-span-2 px-3 py-2.5 rounded-xl border border-stone-300 bg-white text-xs"
              />
            </div>
            <textarea
              rows={3}
              required
              value={sugMessage}
              onChange={(e) => setSugMessage(e.target.value)}
              placeholder="Write your feedback or request for Garden TVET TSS leadership..."
              className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white text-xs"
            />
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2.5 rounded-xl bg-green-900 text-yellow-300 text-xs font-extrabold cursor-pointer"
            >
              Submit Feedback
            </button>
          </form>
        )}

        {/* Filter & Search Suggestions */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-green-900/15 rounded-2xl p-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={sugSearch}
              onChange={(e) => setSugSearch(e.target.value)}
              placeholder="Search parent name, subject, category..."
              aria-label="Search parent suggestions"
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs"
            />
          </div>
          <select
            value={sugStatusFilter}
            onChange={(e) => setSugStatusFilter(e.target.value as any)}
            aria-label="Filter suggestions by status"
            className="px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs font-semibold"
          >
            <option value="all">All Statuses</option>
            {statuses.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-3">
          {filteredSuggestions.length === 0 ? (
            <p className="rounded-2xl border border-green-900/15 bg-white p-8 text-center text-xs text-stone-500">
              No suggestions match the selected filter.
            </p>
          ) : (
            filteredSuggestions.map((s) => (
              <article
                key={s.id}
                className="rounded-2xl border border-green-900/15 bg-white p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold text-green-900 bg-yellow-100 px-2.5 py-0.5 rounded">
                      {s.category}
                    </span>
                    <span className="font-bold text-stone-800">{s.parentName}</span>
                    <span className="font-mono text-stone-500">
                      {formatShortDateTime(s.createdAt)}
                    </span>
                  </div>
                  <span className="px-3 py-1 rounded-lg bg-green-900 text-yellow-300 text-xs font-bold">
                    {s.status}
                  </span>
                </div>

                <div>
                  <h3 className="text-base font-extrabold text-green-950">{s.title}</h3>
                  <p className="text-sm text-stone-700 mt-1">{s.message}</p>
                </div>

                {s.managementResponse && (
                  <div className="rounded-xl bg-yellow-50 border border-yellow-200 p-3 text-xs text-green-950">
                    <p className="font-bold">
                      Response ({s.respondedByName ?? 'Management'}):
                    </p>
                    <p className="mt-0.5">{s.managementResponse}</p>
                  </div>
                )}

                {canReviewSuggestions && (
                  <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-stone-100">
                    <input
                      type="text"
                      value={replyById[s.id] ?? ''}
                      onChange={(e) =>
                        setReplyById((p) => ({ ...p, [s.id]: e.target.value }))
                      }
                      placeholder="Write official school response..."
                      className="flex-1 px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs"
                    />
                    <select
                      value={s.status}
                      onChange={(e) =>
                        run(
                          () =>
                            reviewParentSuggestion(s.id, {
                              status: e.target.value as SuggestionStatus,
                              managementResponse: replyById[s.id] || s.managementResponse || undefined,
                            }),
                          'Suggestion status & response updated.'
                        )
                      }
                      className="px-3 py-2 rounded-xl border border-stone-300 bg-white text-xs font-bold"
                    >
                      {statuses.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </article>
            ))
          )}
        </div>
      </div>
    );
  }

  if (mode === 'announcements') {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-green-950">
            School Announcements &amp; Public Website CMS
          </h1>
          <p className="text-sm text-stone-600 mt-0.5">
            Publish official notices across internal portals, edit the public Garden TVET website content, and manage campus gallery photos.
          </p>
        </div>

        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-semibold text-red-700">
            {error}
          </div>
        )}

        {canManageAnnouncements && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              run(
                () =>
                  createAnnouncement({
                    title: annTitle,
                    content: annContent,
                    audience: annAudience,
                    category: annCategory,
                    publishedToWebsite: annPublic,
                  }),
                'Announcement published.'
              ).then(() => {
                setAnnTitle('');
                setAnnContent('');
              });
            }}
            className="rounded-2xl border border-green-900/15 bg-white p-5 space-y-3"
          >
            <h2 className="text-sm font-extrabold text-green-950 flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-yellow-500" />
              Create Official Announcement
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                required
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                placeholder="Announcement headline"
                className="sm:col-span-2 px-3 py-2.5 rounded-xl border border-stone-200 bg-stone-50 text-xs"
              />
              <select
                value={annCategory}
                onChange={(e) => setAnnCategory(e.target.value as any)}
                className="px-3 py-2.5 rounded-xl border border-stone-200 bg-stone-50 text-xs font-semibold"
              >
                <option value="Academic">Academic</option>
                <option value="Administration">Administration</option>
                <option value="Events">Events</option>
                <option value="Admissions">Admissions</option>
              </select>
            </div>
            <textarea
              rows={3}
              required
              value={annContent}
              onChange={(e) => setAnnContent(e.target.value)}
              placeholder="Write official announcement..."
              className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <select
                  value={annAudience}
                  onChange={(e) => setAnnAudience(e.target.value as any)}
                  className="px-3 py-1.5 rounded-lg border border-stone-200 bg-stone-50 font-semibold"
                >
                  <option value="all">All Portals</option>
                  <option value="parents">Parents</option>
                  <option value="staff">Staff Only</option>
                  <option value="students">Students</option>
                  <option value="public_website">Public Website</option>
                </select>
                <label className="inline-flex items-center gap-2 font-semibold text-green-950 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={annPublic}
                    onChange={(e) => setAnnPublic(e.target.checked)}
                  />
                  Show on Public School Website
                </label>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-xl bg-yellow-400 text-green-950 text-xs font-extrabold cursor-pointer"
              >
                Publish Notice
              </button>
            </div>
          </form>
        )}

        {/* Inline Edit Announcement Panel */}
        {editingAnnId && canManageAnnouncements && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              run(
                () =>
                  updateAnnouncement(editingAnnId, {
                    title: editAnnTitle,
                    content: editAnnContent,
                    audience: editAnnAudience,
                    category: editAnnCategory,
                    publishedToWebsite: editAnnPublic,
                  }),
                'Announcement updated.'
              ).then(() => setEditingAnnId(null));
            }}
            className="rounded-2xl border border-amber-300 bg-amber-50/70 p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-extrabold text-green-950">Edit Announcement</h3>
              <button
                type="button"
                onClick={() => setEditingAnnId(null)}
                className="text-xs font-bold text-stone-600 cursor-pointer"
              >
                Cancel
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                required
                value={editAnnTitle}
                onChange={(e) => setEditAnnTitle(e.target.value)}
                className="sm:col-span-2 px-3 py-2 rounded-xl border border-stone-300 bg-white text-xs"
              />
              <select
                value={editAnnCategory}
                onChange={(e) => setEditAnnCategory(e.target.value as any)}
                className="px-3 py-2 rounded-xl border border-stone-300 bg-white text-xs font-semibold"
              >
                <option value="Academic">Academic</option>
                <option value="Administration">Administration</option>
                <option value="Events">Events</option>
                <option value="Admissions">Admissions</option>
              </select>
            </div>
            <textarea
              rows={2}
              required
              value={editAnnContent}
              onChange={(e) => setEditAnnContent(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white text-xs"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-3">
                <select
                  value={editAnnAudience}
                  onChange={(e) => setEditAnnAudience(e.target.value as any)}
                  className="px-3 py-1.5 rounded-lg border border-stone-300 bg-white font-semibold"
                >
                  <option value="all">All Portals</option>
                  <option value="parents">Parents</option>
                  <option value="staff">Staff Only</option>
                  <option value="students">Students</option>
                  <option value="public_website">Public Website</option>
                </select>
                <label className="inline-flex items-center gap-2 font-semibold text-green-950 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editAnnPublic}
                    onChange={(e) => setEditAnnPublic(e.target.checked)}
                  />
                  Show on Public Website
                </label>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-xl bg-green-900 text-yellow-300 text-xs font-bold cursor-pointer"
              >
                Save Announcement
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {snapshot.announcements.map((a) => (
            <article
              key={a.id}
              className="rounded-2xl border border-green-900/15 bg-white p-5 space-y-2"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-green-900 bg-yellow-100 px-2.5 py-0.5 rounded">
                  {a.category} {a.publishedToWebsite ? '· Public Web' : ''}
                </span>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-stone-500">{formatShortDateTime(a.createdAt)}</span>
                  {canManageAnnouncements && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingAnnId(a.id);
                          setEditAnnTitle(a.title);
                          setEditAnnContent(a.content);
                          setEditAnnAudience(a.audience);
                          setEditAnnCategory(a.category);
                          setEditAnnPublic(a.publishedToWebsite);
                        }}
                        title="Edit announcement"
                        className="p-1 rounded-lg border border-stone-200 bg-stone-50 hover:bg-yellow-50 text-green-900 cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          run(() => deleteAnnouncement(a.id), 'Announcement deleted.')
                        }
                        title="Delete announcement"
                        className="p-1 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </>
                  )}
                </div>
              </div>
              <h3 className="text-base font-extrabold text-green-950">{a.title}</h3>
              <p className="text-sm text-stone-700">{a.content}</p>
              <p className="text-xs text-stone-500">Approved by {a.approvedByName}</p>
            </article>
          ))}
        </div>

        {/* Public Website CMS Editor & Gallery Manager */}
        {canManageAnnouncements && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-2">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                run(
                  () =>
                    updateWebsiteContent({
                      schoolName: webSchoolName,
                      locationLabel: webLocation,
                      tagline: webTagline,
                      aboutSummary: webAbout,
                      historySummary: webHistory,
                      leadershipNote: webLeadership,
                      admissionsInfo: webAdmissions,
                      contactEmail: webEmail,
                      contactPhone: webPhone,
                    }),
                  'Public website content updated.'
                );
              }}
              className="rounded-2xl border border-green-900/15 bg-white p-5 space-y-3"
            >
              <h2 className="text-sm font-extrabold text-green-950 flex items-center gap-2">
                <Globe className="w-4 h-4 text-green-800" />
                Public Website CMS Content Editor
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  value={webSchoolName}
                  onChange={(e) => setWebSchoolName(e.target.value)}
                  placeholder="School Name"
                  aria-label="Website School Name"
                  className="px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs font-semibold"
                />
                <input
                  type="text"
                  required
                  value={webLocation}
                  onChange={(e) => setWebLocation(e.target.value)}
                  placeholder="Location Label"
                  aria-label="Website Location Label"
                  className="px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs"
                />
              </div>
              <input
                type="text"
                required
                value={webTagline}
                onChange={(e) => setWebTagline(e.target.value)}
                placeholder="Public Hero Tagline"
                aria-label="Website Tagline"
                className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs"
              />
              <textarea
                rows={2}
                required
                value={webAbout}
                onChange={(e) => setWebAbout(e.target.value)}
                placeholder="About Summary"
                aria-label="Website About Summary"
                className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs"
              />
              <textarea
                rows={2}
                required
                value={webHistory}
                onChange={(e) => setWebHistory(e.target.value)}
                placeholder="School History Summary"
                aria-label="Website History Summary"
                className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs"
              />
              <input
                type="text"
                required
                value={webLeadership}
                onChange={(e) => setWebLeadership(e.target.value)}
                placeholder="Leadership Note"
                aria-label="Website Leadership Note"
                className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs"
              />
              <textarea
                rows={2}
                required
                value={webAdmissions}
                onChange={(e) => setWebAdmissions(e.target.value)}
                placeholder="Admissions Information"
                aria-label="Website Admissions Info"
                className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="email"
                  required
                  value={webEmail}
                  onChange={(e) => setWebEmail(e.target.value)}
                  placeholder="Contact Email"
                  aria-label="Website Contact Email"
                  className="px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs"
                />
                <input
                  type="tel"
                  required
                  value={webPhone}
                  onChange={(e) => setWebPhone(e.target.value)}
                  placeholder="Contact Phone"
                  aria-label="Website Contact Phone"
                  className="px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs font-mono"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-xl bg-green-900 text-yellow-300 text-xs font-extrabold cursor-pointer"
              >
                Save Public Website Copy
              </button>
            </form>

            {/* Campus Gallery Manager */}
            <div className="rounded-2xl border border-green-900/15 bg-white p-5 space-y-4">
              <h2 className="text-sm font-extrabold text-green-950 flex items-center gap-2">
                <ImagePlus className="w-4 h-4 text-green-800" />
                Campus Gallery Manager ({snapshot.website.galleryItems.length})
              </h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!galFile) {
                    setError('Select an image file (PNG or JPG) to add to the campus gallery.');
                    return;
                  }
                  run(async () => {
                    const uploaded = await uploadFile(galFile);
                    await addWebsiteGalleryItem({
                      title: galTitle,
                      caption: galCaption,
                      trade: galTrade,
                      imageUrl: uploaded.fileUrl,
                    });
                  }, 'Gallery photo uploaded & published.').then(() => {
                    setGalTitle('');
                    setGalCaption('');
                    setGalFile(null);
                  });
                }}
                className="space-y-2.5 p-3.5 rounded-xl border border-stone-200 bg-[#f7f9f6]"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    value={galTitle}
                    onChange={(e) => setGalTitle(e.target.value)}
                    placeholder="Photo title"
                    className="px-3 py-2 rounded-xl border border-stone-200 bg-white text-xs"
                  />
                  <select
                    value={galTrade}
                    onChange={(e) => setGalTrade(e.target.value as any)}
                    className="px-3 py-2 rounded-xl border border-stone-200 bg-white text-xs font-semibold"
                  >
                    <option value="Campus">Campus</option>
                    {SCHOOL_TRADES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  type="text"
                  required
                  value={galCaption}
                  onChange={(e) => setGalCaption(e.target.value)}
                  placeholder="Short caption for public visitors"
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white text-xs"
                />
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <input
                    type="file"
                    accept="image/png,image/jpeg"
                    onChange={(e) => setGalFile(e.target.files?.[0] ?? null)}
                    aria-label="Select campus gallery photo"
                    className="text-xs text-stone-700"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-4 py-2 rounded-xl bg-yellow-400 text-green-950 text-xs font-extrabold cursor-pointer shrink-0"
                  >
                    Upload Photo
                  </button>
                </div>
              </form>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-72 overflow-y-auto">
                {snapshot.website.galleryItems.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-stone-200 overflow-hidden bg-white flex flex-col"
                  >
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      className="w-full h-24 object-cover"
                    />
                    <div className="p-2.5 flex items-start justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="font-bold text-green-950 truncate">{item.title}</p>
                        <p className="text-[11px] text-stone-500 truncate">{item.trade}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          run(
                            () => deleteWebsiteGalleryItem(item.id),
                            'Gallery photo removed.'
                          )
                        }
                        title="Remove photo"
                        className="p-1 rounded-lg border border-red-200 bg-red-50 text-red-700 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // SYSTEM AUDIT & ACTIVITY LOGS
  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-green-950 flex items-center gap-2">
            <Shield className="w-5 h-5 text-green-800" />
            System Activity &amp; Audit Trail
          </h1>
          <p className="text-sm text-stone-600 mt-0.5">
            Immutable log of logins, account status changes, published marks, audited attendance corrections, fee receipts, discipline, and exit approvals.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportAuditCsv}
          className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl border border-green-900/20 bg-white hover:bg-yellow-50 text-xs font-bold text-green-950 cursor-pointer shrink-0"
        >
          <Download className="w-4 h-4" />
          Export Audit CSV
        </button>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-green-900/15 rounded-2xl p-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={auditSearch}
            onChange={(e) => setAuditSearch(e.target.value)}
            placeholder="Search action, actor name, details..."
            aria-label="Search audit trail"
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs"
          />
        </div>
        <select
          value={auditRoleFilter}
          onChange={(e) => setAuditRoleFilter(e.target.value as any)}
          aria-label="Filter audit logs by role"
          className="px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs font-semibold"
        >
          <option value="all">All Roles</option>
          {ALL_USER_ROLES.map((r) => (
            <option key={r} value={r}>
              {getRoleDisplayName(r)}
            </option>
          ))}
        </select>
      </div>

      <div className="rounded-2xl border border-green-900/15 bg-white divide-y divide-stone-100">
        {filteredLogs.length === 0 ? (
          <p className="p-8 text-center text-sm text-stone-500">
            No audit records match the selected filter.
          </p>
        ) : (
          filteredLogs.map((log) => (
            <div
              key={log.id}
              className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
            >
              <div className="flex items-start gap-2.5">
                <Activity className="w-4 h-4 text-green-800 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-green-950">
                    {log.action} ·{' '}
                    <span className="text-green-800">
                      {log.actorName} ({log.actorRole})
                    </span>
                  </p>
                  <p className="text-stone-600 mt-0.5">{log.details}</p>
                </div>
              </div>
              <span className="font-mono text-stone-500 shrink-0">
                {formatShortDateTime(log.createdAt)}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
