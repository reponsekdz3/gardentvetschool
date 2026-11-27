import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Bell,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Command,
  Globe,
  HeartPulse,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  MessageSquarePlus,
  Search,
  Shield,
  ShieldAlert,
  ShoppingBag,
  Sparkles,
  UserCircle,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  changePassword,
  clearSessionToken,
  decidePermission,
  fetchPublicWebsite,
  fetchSchoolSnapshot,
  loginParentWithCredentials,
  markAllNotificationsRead,
  registerParent,
  registerStudentAndParent,
  sendManualParentSms,
  submitDisciplineRecord,
  submitPermissionRequest,
  switchRoleSession,
  updateGateStatus,
} from './api/client';
import { AcademicsSection } from './components/AcademicsSection';
import { AttendanceSection } from './components/AttendanceSection';
import { CanteenSection } from './components/CanteenSection';
import { DisciplineSection } from './components/DisciplineSection';
import { FinanceSection } from './components/FinanceSection';
import { LoginPortalView } from './components/LoginPortalView';
import { ManagementAdminSection } from './components/ManagementAdminSection';
import {
  ChangePasswordModal,
  ExeatPassModal,
  FeeReceiptModal,
  LogDisciplineModal,
  ProfileModal,
  RegisterParentModal,
  RegisterStudentModal,
  ReportCardModal,
  RequestPermissionModal,
} from './components/Modals';
import { OffCampusRosterSection } from './components/OffCampusRosterSection';
import { OverviewSection, type PortalNavId } from './components/OverviewSection';
import { ParentSmsSection } from './components/ParentSmsSection';
import { PermissionsSection } from './components/PermissionsSection';
import { PublicWebsiteView } from './components/PublicWebsiteView';
import { WelfarePatronSection } from './components/WelfarePatronSection';
import { formatShortDateTime, getRoleDisplayName } from './shared/schoolRules';
import {
  ALL_USER_ROLES,
  type DisciplineCategory,
  type DisciplineSeverity,
  type FeePaymentRecord,
  type Gender,
  type PermissionCategory,
  type PermissionRecord,
  type PublicWebsiteSnapshot,
  type SchoolSnapshot,
  type SessionUser,
  type StudentRecord,
  type TradeName,
  type UserRole,
} from './shared/types';

interface NavConfig {
  id: PortalNavId;
  label: string;
  shortLabel?: string;
  icon: typeof LayoutDashboard;
}

function getNavForRole(role: UserRole): NavConfig[] {
  switch (role) {
    case 'representer':
    case 'adviser':
      return [
        { id: 'overview', label: 'Executive Overview', shortLabel: 'Home', icon: LayoutDashboard },
        { id: 'users', label: 'User Accounts', shortLabel: 'Users', icon: Shield },
        { id: 'academics', label: 'Academics & Reports', shortLabel: 'Academics', icon: BookOpen },
        { id: 'attendance', label: 'Attendance', shortLabel: 'Attend.', icon: ClipboardCheck },
        { id: 'finance', label: 'Finance Overview', shortLabel: 'Finance', icon: Wallet },
        { id: 'discipline', label: 'Discipline', shortLabel: 'Conduct', icon: ShieldAlert },
        { id: 'suggestions', label: 'Parent Suggestions', shortLabel: 'Feedback', icon: MessageSquarePlus },
        { id: 'announcements', label: 'Announcements & Web', shortLabel: 'News', icon: Megaphone },
        { id: 'parent_sms', label: 'Parents & SMS', shortLabel: 'SMS', icon: MessageSquare },
        { id: 'audit', label: 'Activity Logs', shortLabel: 'Logs', icon: Activity },
      ];
    case 'dos':
      return [
        { id: 'overview', label: 'DOS Overview', shortLabel: 'Home', icon: LayoutDashboard },
        { id: 'academics', label: 'Academics & Timetables', shortLabel: 'Academics', icon: BookOpen },
        { id: 'attendance', label: 'School Attendance', shortLabel: 'Attend.', icon: ClipboardCheck },
        { id: 'roster', label: 'Off-Campus Roster', shortLabel: 'Roster', icon: Users },
        { id: 'permissions', label: 'Exit Permissions', shortLabel: 'Passes', icon: CheckCircle2 },
        { id: 'suggestions', label: 'Parent Suggestions', shortLabel: 'Feedback', icon: MessageSquarePlus },
        { id: 'announcements', label: 'Announcements', shortLabel: 'News', icon: Megaphone },
        { id: 'parent_sms', label: 'Parents & SMS', shortLabel: 'SMS', icon: MessageSquare },
        { id: 'audit', label: 'Audit Logs', shortLabel: 'Logs', icon: Activity },
      ];
    case 'dod':
      return [
        { id: 'overview', label: 'DOD Overview', shortLabel: 'Home', icon: LayoutDashboard },
        { id: 'discipline', label: 'Discipline Cases', shortLabel: 'Conduct', icon: ShieldAlert },
        { id: 'attendance', label: 'School Attendance', shortLabel: 'Attend.', icon: ClipboardCheck },
        { id: 'permissions', label: 'Exit Permissions', shortLabel: 'Passes', icon: CheckCircle2 },
        { id: 'roster', label: 'Off-Campus Roster', shortLabel: 'Roster', icon: Users },
        { id: 'suggestions', label: 'Parent Suggestions', shortLabel: 'Feedback', icon: MessageSquarePlus },
        { id: 'parent_sms', label: 'Parents & SMS', shortLabel: 'SMS', icon: MessageSquare },
        { id: 'audit', label: 'Activity Logs', shortLabel: 'Logs', icon: Activity },
      ];
    case 'teacher':
      return [
        { id: 'overview', label: 'Teacher Home', shortLabel: 'Home', icon: LayoutDashboard },
        { id: 'academics', label: 'Marks, Materials & Timetable', shortLabel: 'Marks', icon: BookOpen },
        { id: 'attendance', label: 'Class Attendance', shortLabel: 'Attend.', icon: ClipboardCheck },
        { id: 'discipline', label: 'Conduct Alerts', shortLabel: 'Conduct', icon: ShieldAlert },
      ];
    case 'accountant':
      return [
        { id: 'overview', label: 'Finance Home', shortLabel: 'Home', icon: LayoutDashboard },
        { id: 'finance', label: 'Fees, Payments & Receipts', shortLabel: 'Fees', icon: Wallet },
        { id: 'roster', label: 'Off-Campus Clearance', shortLabel: 'Clearance', icon: Users },
        { id: 'parent_sms', label: 'Parents & Fee SMS', shortLabel: 'SMS', icon: MessageSquare },
      ];
    case 'canteen':
      return [
        { id: 'overview', label: 'Canteen Home', shortLabel: 'Home', icon: LayoutDashboard },
        { id: 'canteen', label: 'Canteen POS & Stock', shortLabel: 'POS', icon: ShoppingBag },
      ];
    case 'patron':
      return [
        { id: 'overview', label: 'Patron Home', shortLabel: 'Home', icon: LayoutDashboard },
        { id: 'permissions', label: 'Exit Permissions & SMS', shortLabel: 'Passes', icon: CheckCircle2 },
        { id: 'roster', label: 'Off-Campus Roster', shortLabel: 'Roster', icon: Users },
        { id: 'patron_clubs', label: 'Clubs & Mentoring', shortLabel: 'Clubs', icon: Sparkles },
        { id: 'welfare', label: 'Welfare Support', shortLabel: 'Welfare', icon: HeartPulse },
        { id: 'attendance', label: 'Attendance Oversight', shortLabel: 'Attend.', icon: ClipboardCheck },
        { id: 'discipline', label: 'Conduct Log', shortLabel: 'Conduct', icon: ShieldAlert },
        { id: 'parent_sms', label: 'Parents & SMS', shortLabel: 'SMS', icon: MessageSquare },
      ];
    case 'matron':
      return [
        { id: 'overview', label: 'Matron Home', shortLabel: 'Home', icon: LayoutDashboard },
        { id: 'welfare', label: 'Welfare & Health Care', shortLabel: 'Welfare', icon: HeartPulse },
        { id: 'permissions', label: 'Exit Permissions', shortLabel: 'Passes', icon: CheckCircle2 },
        { id: 'roster', label: 'Off-Campus Roster', shortLabel: 'Roster', icon: Users },
        { id: 'attendance', label: 'Attendance Oversight', shortLabel: 'Attend.', icon: ClipboardCheck },
        { id: 'discipline', label: 'Conduct Support', shortLabel: 'Conduct', icon: ShieldAlert },
        { id: 'parent_sms', label: 'Parents & SMS', shortLabel: 'SMS', icon: MessageSquare },
      ];
    case 'parent':
      return [
        { id: 'overview', label: 'Parent Home', shortLabel: 'Home', icon: LayoutDashboard },
        { id: 'academics', label: 'Published Results & Reports', shortLabel: 'Results', icon: BookOpen },
        { id: 'attendance', label: 'Child Attendance', shortLabel: 'Attend.', icon: ClipboardCheck },
        { id: 'finance', label: 'Fees & Receipts', shortLabel: 'Fees', icon: Wallet },
        { id: 'permissions', label: 'Exit Permissions', shortLabel: 'Passes', icon: CheckCircle2 },
        { id: 'discipline', label: 'Conduct Updates', shortLabel: 'Conduct', icon: ShieldAlert },
        { id: 'suggestions', label: 'Suggestions & Feedback', shortLabel: 'Feedback', icon: MessageSquarePlus },
        { id: 'parent_sms', label: 'Credentials & SMS Log', shortLabel: 'SMS', icon: MessageSquare },
      ];
    case 'student':
      return [
        { id: 'overview', label: 'Student Home', shortLabel: 'Home', icon: LayoutDashboard },
        { id: 'academics', label: 'Timetables, Materials & Marks', shortLabel: 'Results', icon: BookOpen },
        { id: 'attendance', label: 'My Attendance', shortLabel: 'Attend.', icon: ClipboardCheck },
        { id: 'finance', label: 'My Fees & Receipts', shortLabel: 'Fees', icon: Wallet },
        { id: 'permissions', label: 'My Exit Passes', shortLabel: 'Passes', icon: CheckCircle2 },
        { id: 'discipline', label: 'My Conduct Record', shortLabel: 'Conduct', icon: ShieldAlert },
      ];
  }
}

export default function App() {
  const [viewMode, setViewMode] = useState<'public' | 'login' | 'portal'>('public');
  const [publicData, setPublicData] = useState<PublicWebsiteSnapshot | null>(null);
  const [publicLoading, setPublicLoading] = useState(true);

  const [activeTab, setActiveTab] = useState<PortalNavId>('overview');
  const [user, setUser] = useState<SessionUser | null>(null);
  const [snapshot, setSnapshot] = useState<SchoolSnapshot | null>(null);
  const [selectedChildId, setSelectedChildId] = useState<string>('');
  const [portalLoading, setPortalLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: 'success' | 'error' } | null>(
    null
  );

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [quickFinderOpen, setQuickFinderOpen] = useState(false);
  const [quickFinderQuery, setQuickFinderQuery] = useState('');

  // Modals
  const [requestModalOpen, setRequestModalOpen] = useState(false);
  const [disciplineModalState, setDisciplineModalState] = useState<{
    open: boolean;
    studentId?: string;
  }>({ open: false });
  const [inspectPass, setInspectPass] = useState<PermissionRecord | null>(null);
  const [registerModalOpen, setRegisterModalOpen] = useState(false);
  const [registerParentOpen, setRegisterParentOpen] = useState(false);
  const [receiptModal, setReceiptModal] = useState<{
    payment: FeePaymentRecord | null;
    student?: StudentRecord;
  }>({ payment: null });
  const [reportCardStudent, setReportCardStudent] = useState<StudentRecord | null>(null);
  const [changePassOpen, setChangePassOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);

  const showToast = useCallback((text: string, tone: 'success' | 'error' = 'success') => {
    setToast({ text, tone });
    setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 5000);
  }, []);

  const loadPublicSite = useCallback(async () => {
    setPublicLoading(true);
    try {
      const data = await fetchPublicWebsite();
      setPublicData(data);
    } catch {
      // ignore offline transient
    } finally {
      setPublicLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPublicSite();
  }, [loadPublicSite]);

  const enterAuthenticatedPortal = useCallback(async (sessionUser: SessionUser) => {
    setPortalLoading(true);
    try {
      setUser(sessionUser);
      const data = await fetchSchoolSnapshot();
      setSnapshot(data);
      if (sessionUser.role === 'parent' && data.students.length > 0) {
        setSelectedChildId(data.students[0].id);
      } else {
        setSelectedChildId('');
      }
      setActiveTab('overview');
      setViewMode('portal');
    } catch (err: any) {
      showToast(err.message || 'Unable to load portal data.', 'error');
    } finally {
      setPortalLoading(false);
    }
  }, [showToast]);

  const refreshSnapshot = useCallback(async () => {
    try {
      const data = await fetchSchoolSnapshot();
      setSnapshot(data);
    } catch (err: any) {
      showToast(err.message || 'Failed to refresh records.', 'error');
    }
  }, [showToast]);

  const handleQuickRoleSwitch = async (role: UserRole) => {
    try {
      const { user: nextUser } = await switchRoleSession({ role });
      await enterAuthenticatedPortal(nextUser);
      showToast(`Switched workspace to ${getRoleDisplayName(role)}.`);
    } catch (err: any) {
      showToast(err.message || 'Role switch failed.', 'error');
    }
  };

  const handleSignOut = () => {
    clearSessionToken();
    setUser(null);
    setSnapshot(null);
    setNotifOpen(false);
    setViewMode('login');
  };

  const handleParentLogin = async (phoneNumber: string, passcode: string) => {
    const session = await loginParentWithCredentials({ phoneNumber, passcode });
    await enterAuthenticatedPortal(session.user);
    showToast(`Signed in as ${session.user.name}.`);
  };

  const handleRequestPermission = async (payload: {
    studentId: string;
    category: PermissionCategory;
    destination: string;
    reason: string;
    departureAt: string;
    expectedReturnAt: string;
  }) => {
    const res = await submitPermissionRequest(payload);
    await refreshSnapshot();
    showToast(`Permission ${res.permission.passCode} submitted for review.`);
    setActiveTab('permissions');
  };

  const handleDecidePermission = async (
    permission: PermissionRecord,
    decision: 'approved' | 'rejected',
    note: string
  ) => {
    setBusyId(permission.id);
    try {
      const res = await decidePermission(permission.id, {
        decision,
        patronNote: note,
      });
      await refreshSnapshot();
      showToast(
        decision === 'approved'
          ? `Approved ${permission.passCode}. Africa's Talking SMS sent to ${res.smsLog.recipientPhone}.`
          : `Declined ${permission.passCode}. Parent notified via SMS.`
      );
    } catch (err: any) {
      showToast(err.message || 'Failed to update permission.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleGateAction = async (
    permission: PermissionRecord,
    action: 'check_out' | 'return'
  ) => {
    setBusyId(permission.id);
    try {
      const res = await updateGateStatus(permission.id, action);
      await refreshSnapshot();
      showToast(
        action === 'check_out'
          ? `${permission.passCode} marked Checked Out.`
          : `${permission.passCode} marked Returned. Parent SMS sent to ${res.smsLog?.recipientPhone ?? 'parent'}.`
      );
    } catch (err: any) {
      showToast(err.message || 'Gate update failed.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleSubmitDiscipline = async (payload: {
    studentId: string;
    title: string;
    category: DisciplineCategory;
    severity: DisciplineSeverity;
    pointsDelta: number;
    description: string;
    actionTaken: string;
  }) => {
    const res = await submitDisciplineRecord(payload);
    await refreshSnapshot();
    showToast(
      `Conduct updated (${res.disciplineRecord.scoreAfter}/100). Parent SMS sent to ${res.smsLog.recipientPhone}.`
    );
  };

  const handleRegisterParent = async (payload: {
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
  }) => {
    const res = await registerParent(payload);
    await refreshSnapshot();
    showToast(`Parent ${res.parent.fullName} registered with portal credentials.`);
  };

  const handleRegisterStudent = async (payload: {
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
  }) => {
    const res = await registerStudentAndParent(payload);
    await refreshSnapshot();
    showToast(
      `Enrolled ${res.student.fullName} (${res.student.admissionNo}) in ${res.student.trade}.`
    );
  };

  const handleSendManualSms = async (studentId: string, message: string) => {
    const res = await sendManualParentSms({ studentId, message });
    await refreshSnapshot();
    showToast(`SMS sent to ${res.smsLog.recipientPhone}.`);
  };

  const navItems = useMemo(
    () => (user ? getNavForRole(user.role) : []),
    [user]
  );

  const unreadCount = useMemo(() => {
    if (!snapshot || !user) return 0;
    return snapshot.notifications.filter((n) => !n.isReadByIds.includes(user.id)).length;
  }, [snapshot, user]);

  useEffect(() => {
    if (viewMode !== 'portal') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickFinderOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setQuickFinderOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewMode]);

  const quickFinderResults = useMemo(() => {
    const q = quickFinderQuery.trim().toLowerCase();
    const matchedNav = navItems.filter(
      (n) => !q || n.label.toLowerCase().includes(q) || n.id.toLowerCase().includes(q)
    );
    const matchedStudents = (snapshot?.students ?? [])
      .filter(
        (s) =>
          !q ||
          s.fullName.toLowerCase().includes(q) ||
          s.admissionNo.toLowerCase().includes(q) ||
          s.trade.toLowerCase().includes(q) ||
          s.className.toLowerCase().includes(q)
      )
      .slice(0, 6);
    return { matchedNav, matchedStudents };
  }, [navItems, quickFinderQuery, snapshot?.students]);

  // 1. PUBLIC SCHOOL WEBSITE VIEW (NO LOGIN REQUIRED)
  if (viewMode === 'public') {
    return (
      <PublicWebsiteView
        data={publicData}
        loading={publicLoading}
        onOpenPortalLogin={() => setViewMode('login')}
      />
    );
  }

  // 2. EMAIL-FIRST LOGIN & 11-ROLE QUICK WORKSPACE VIEW
  if (viewMode === 'login' || !user || !snapshot) {
    return (
      <LoginPortalView
        onSuccess={enterAuthenticatedPortal}
        onBackToWebsite={() => {
          loadPublicSite();
          setViewMode('public');
        }}
      />
    );
  }

  const studentMap = new Map(snapshot.students.map((s) => [s.id, s]));
  const parentMap = new Map(snapshot.parents.map((p) => [p.id, p]));

  return (
    <div className="min-h-screen flex flex-col bg-[#f8faf7] text-green-950 pb-16 lg:pb-0">
      {/* Top Architectural Dark Green Header */}
      <header className="sticky top-0 z-30 h-16 bg-[#0A2E1A] text-white border-b border-white/10 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto h-full flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((p) => !p)}
              aria-label="Toggle portal menu"
              className="lg:hidden p-2 rounded-lg hover:bg-green-800 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className="flex items-center gap-2.5 text-left cursor-pointer min-w-0"
            >
              <span className="w-8 h-8 rounded-lg bg-yellow-400 text-green-950 font-extrabold text-xs flex items-center justify-center shrink-0">
                GL
              </span>
              <span className="truncate">
                <span className="block text-sm sm:text-base font-extrabold leading-tight">
                  Garden Link V1
                </span>
                <span className="block text-[10px] text-yellow-300 font-semibold truncate">
                  {getRoleDisplayName(user.role)}
                </span>
              </span>
            </button>
          </div>

          {/* Right Header Controls: Quick Finder, Public Site, Quick Role Switcher, Notifications, Profile/Password, Sign Out */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setQuickFinderQuery('');
                setQuickFinderOpen(true);
              }}
              aria-label="Open Quick Finder"
              className="hidden md:inline-flex items-center gap-2 px-3 py-1.5 min-h-[36px] rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white/90 cursor-pointer whitespace-nowrap"
            >
              <Search className="w-3.5 h-3.5 text-yellow-300" />
              <span>Quick Find</span>
              <kbd className="text-[10px] font-mono text-yellow-300 bg-black/25 px-1.5 py-0.5 rounded">
                ⌘K
              </kbd>
            </button>

            {user.role === 'parent' && snapshot.students.length > 1 && (
              <select
                aria-label="Active child selector"
                value={selectedChildId}
                onChange={(e) => setSelectedChildId(e.target.value)}
                className="hidden sm:block px-2.5 py-1.5 rounded-lg bg-green-800 border border-yellow-400/40 text-yellow-300 text-xs font-bold"
              >
                {snapshot.students.map((c) => (
                  <option key={c.id} value={c.id}>
                    Child: {c.fullName}
                  </option>
                ))}
              </select>
            )}

            <select
              aria-label="Switch active role workspace"
              value={user.role}
              onChange={(e) => handleQuickRoleSwitch(e.target.value as UserRole)}
              className="px-2.5 py-1.5 min-h-[36px] rounded-lg bg-green-950 border border-green-700 text-yellow-300 text-xs font-bold cursor-pointer"
            >
              {ALL_USER_ROLES.map((r) => (
                <option key={r} value={r}>
                  Role: {getRoleDisplayName(r)}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => {
                loadPublicSite();
                setViewMode('public');
              }}
              title="View Public School Website"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg bg-green-800 hover:bg-green-700 text-xs font-bold text-white cursor-pointer whitespace-nowrap"
            >
              <Globe className="w-3.5 h-3.5 text-yellow-300" />
              Website
            </button>

            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                aria-label="Open notifications"
                onClick={() => setNotifOpen((p) => !p)}
                className="relative p-2 rounded-lg bg-green-800 hover:bg-green-700 cursor-pointer"
              >
                <Bell className="w-4 h-4 text-yellow-300" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 px-1.5 py-0.5 rounded-full bg-yellow-400 text-green-950 text-[10px] font-extrabold leading-none">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-white text-green-950 border border-green-900/20 shadow-xl p-4 space-y-3 z-50">
                  <div className="flex items-center justify-between">
                    <h2 className="text-xs font-extrabold uppercase tracking-wider">
                      Notification Centre ({unreadCount} unread)
                    </h2>
                    <button
                      type="button"
                      onClick={async () => {
                        await markAllNotificationsRead();
                        await refreshSnapshot();
                      }}
                      className="text-xs font-bold text-green-800 underline cursor-pointer"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-stone-100">
                    {snapshot.notifications.length === 0 ? (
                      <p className="py-6 text-center text-xs text-stone-500">
                        No notifications for your role yet.
                      </p>
                    ) : (
                      snapshot.notifications.slice(0, 10).map((n) => (
                        <div key={n.id} className="py-2.5 text-xs space-y-0.5">
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-bold text-green-950">{n.title}</p>
                            {!n.isReadByIds.includes(user.id) && (
                              <span className="w-2 h-2 rounded-full bg-yellow-500 shrink-0" />
                            )}
                          </div>
                          <p className="text-stone-600">{n.message}</p>
                          <p className="text-[10px] font-mono text-stone-400">
                            {formatShortDateTime(n.createdAt)}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setProfileModalOpen(true)}
              title="My Profile & Account Settings"
              aria-label="Open My Profile"
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] rounded-lg bg-green-800 hover:bg-green-700 text-xs font-bold text-white cursor-pointer"
            >
              {user.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.name}
                  className="w-5 h-5 rounded-full object-cover border border-yellow-300"
                />
              ) : (
                <UserCircle className="w-4 h-4 text-yellow-300" />
              )}
              <span>Profile</span>
            </button>

            <button
              type="button"
              onClick={() => setChangePassOpen(true)}
              title="Change Password"
              aria-label="Change Password"
              className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[36px] rounded-lg bg-green-800 hover:bg-green-700 text-xs font-bold text-white cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5 text-yellow-300" />
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              title="Sign Out"
              className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[36px] rounded-lg bg-yellow-400 hover:bg-yellow-300 text-green-950 text-xs font-extrabold cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace: Sidebar Navigation + Active Module */}
      <div className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block lg:col-span-3 sticky top-20 rounded-2xl border border-green-900/15 bg-white p-3 space-y-1">
          <button
            type="button"
            onClick={() => setProfileModalOpen(true)}
            className="w-full text-left px-3 py-2.5 mb-2 rounded-xl bg-yellow-50 hover:bg-yellow-100/70 border border-yellow-200 flex items-center gap-2.5 cursor-pointer transition-colors"
          >
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.name}
                className="w-9 h-9 rounded-full object-cover border border-green-800 shrink-0"
              />
            ) : (
              <UserCircle className="w-8 h-8 text-green-900 shrink-0" />
            )}
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-green-950 truncate">{user.name}</p>
              <p className="text-[11px] font-mono text-stone-600 truncate">{user.email}</p>
            </div>
          </button>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition-colors text-left cursor-pointer ${
                  active
                    ? 'bg-green-900 text-yellow-300'
                    : 'text-stone-700 hover:bg-yellow-50 hover:text-green-950'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </aside>

        {/* Mobile Slide-Down Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden rounded-2xl border border-green-900/20 bg-white p-3 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold text-left ${
                    active ? 'bg-green-900 text-yellow-300' : 'text-stone-700'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setProfileModalOpen(true);
                setMobileMenuOpen(false);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold text-green-900"
            >
              <UserCircle className="w-4 h-4" />
              My Profile
            </button>
            <button
              type="button"
              onClick={() => setChangePassOpen(true)}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold text-green-900"
            >
              <KeyRound className="w-4 h-4" />
              Change Password
            </button>
          </div>
        )}

        {/* Active Role Content Area */}
        <main className="lg:col-span-9 min-w-0 space-y-5">
          {/* Workspace Breadcrumb Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-green-900/10">
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-stone-500">
              <span className="font-semibold text-stone-600">Garden TVET TSS</span>
              <ChevronRight className="w-3.5 h-3.5 text-stone-400" />
              <span className="font-semibold text-green-800">{getRoleDisplayName(user.role)}</span>
              <ChevronRight className="w-3.5 h-3.5 text-stone-400" />
              <span className="font-bold text-green-950">
                {navItems.find((n) => n.id === activeTab)?.label ?? 'Workspace'}
              </span>
            </nav>
            <div className="flex items-center gap-3 text-[11px] font-medium text-stone-500 tabular-nums">
              <span>{snapshot.students.length} visible student records</span>
              <button
                type="button"
                onClick={() => {
                  setQuickFinderQuery('');
                  setQuickFinderOpen(true);
                }}
                className="md:hidden inline-flex items-center gap-1 text-green-800 font-bold cursor-pointer"
              >
                <Search className="w-3 h-3" />
                Find
              </button>
            </div>
          </div>

          {toast && (
            <div
              role="status"
              aria-live="polite"
              className={`rounded-xl border px-4 py-3 flex items-center justify-between gap-3 text-xs sm:text-sm ${
                toast.tone === 'error'
                  ? 'bg-red-50 border-red-200 text-red-800'
                  : 'bg-yellow-50 border-yellow-300 text-green-950'
              }`}
            >
              <div className="flex items-center gap-2 font-semibold">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-green-800" />
                <span>{toast.text}</span>
              </div>
              <button
                type="button"
                onClick={() => setToast(null)}
                aria-label="Dismiss notification"
                className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {portalLoading ? (
            <div className="h-44 rounded-2xl bg-stone-200 animate-pulse" />
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={`${user.role}-${activeTab}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: 'easeOut' }}
              >
              {activeTab === 'overview' && (
                <OverviewSection
                  snapshot={snapshot}
                  user={user}
                  selectedChildId={selectedChildId}
                  onSelectChild={setSelectedChildId}
                  onNavigate={setActiveTab}
                  onOpenRequestModal={() => setRequestModalOpen(true)}
                  onOpenDisciplineModal={() => setDisciplineModalState({ open: true })}
                  onApprovePermission={(perm) =>
                    handleDecidePermission(perm, 'approved', '')
                  }
                  busyId={busyId}
                />
              )}

              {activeTab === 'academics' && (
                <AcademicsSection
                  snapshot={snapshot}
                  user={user}
                  selectedChildId={selectedChildId}
                  onRefresh={refreshSnapshot}
                  onOpenReportCard={(stu) => setReportCardStudent(stu)}
                  onNotify={(msg) => showToast(msg)}
                />
              )}

              {activeTab === 'attendance' && (
                <AttendanceSection
                  snapshot={snapshot}
                  user={user}
                  selectedChildId={selectedChildId}
                  onRefresh={refreshSnapshot}
                  onNotify={(msg) => showToast(msg)}
                />
              )}

              {activeTab === 'finance' && (
                <FinanceSection
                  snapshot={snapshot}
                  user={user}
                  selectedChildId={selectedChildId}
                  onRefresh={refreshSnapshot}
                  onOpenReceipt={(payment, stu) =>
                    setReceiptModal({ payment, student: stu })
                  }
                  onNotify={(msg) => showToast(msg)}
                />
              )}

              {activeTab === 'canteen' && (
                <CanteenSection
                  snapshot={snapshot}
                  onRefresh={refreshSnapshot}
                  onNotify={(msg) => showToast(msg)}
                />
              )}

              {activeTab === 'permissions' && (
                <PermissionsSection
                  snapshot={snapshot}
                  user={user}
                  onOpenRequestModal={() => setRequestModalOpen(true)}
                  onDecidePermission={handleDecidePermission}
                  onGateAction={handleGateAction}
                  onInspectPass={setInspectPass}
                  busyId={busyId}
                />
              )}

              {activeTab === 'roster' && (
                <OffCampusRosterSection
                  snapshot={snapshot}
                  user={user}
                  onGateAction={handleGateAction}
                  onOpenFinance={() => setActiveTab('finance')}
                  busyId={busyId}
                />
              )}

              {activeTab === 'discipline' && (
                <DisciplineSection
                  snapshot={snapshot}
                  user={user}
                  onOpenDisciplineModal={(studentId) =>
                    setDisciplineModalState({ open: true, studentId })
                  }
                  onRefresh={refreshSnapshot}
                />
              )}

              {(activeTab === 'welfare' || activeTab === 'patron_clubs') && (
                <WelfarePatronSection
                  snapshot={snapshot}
                  user={user}
                  mode={activeTab}
                  onRefresh={refreshSnapshot}
                  onNotify={(msg) => showToast(msg)}
                />
              )}

              {activeTab === 'parent_sms' && (
                <ParentSmsSection
                  snapshot={snapshot}
                  user={user}
                  onSendManualSms={handleSendManualSms}
                  onOpenRegisterStudent={() => setRegisterModalOpen(true)}
                  onOpenRegisterParent={() => setRegisterParentOpen(true)}
                  onParentLogin={handleParentLogin}
                />
              )}

              {(activeTab === 'users' ||
                activeTab === 'suggestions' ||
                activeTab === 'announcements' ||
                activeTab === 'audit') && (
                <ManagementAdminSection
                  snapshot={snapshot}
                  user={user}
                  mode={activeTab}
                  onRefresh={refreshSnapshot}
                  onNotify={(msg) => showToast(msg)}
                />
              )}
              </motion.div>
            </AnimatePresence>
          )}
        </main>
      </div>

      {/* Mobile Bottom Nav (First 5 Role-Relevant Items) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-white border-t border-green-900/15 flex items-center justify-around"
      >
        {navItems.slice(0, 5).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex-1 h-full flex flex-col items-center justify-center gap-0.5 text-[10px] cursor-pointer ${
                active ? 'text-green-900 font-bold bg-yellow-100/70' : 'text-stone-500'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate max-w-[68px]">
                {item.shortLabel ?? item.label.split(' ')[0]}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      <RequestPermissionModal
        open={requestModalOpen}
        onClose={() => setRequestModalOpen(false)}
        students={snapshot.students}
        user={user}
        onSubmit={handleRequestPermission}
      />
      <LogDisciplineModal
        open={disciplineModalState.open}
        onClose={() => setDisciplineModalState({ open: false })}
        students={snapshot.students}
        preselectedStudentId={disciplineModalState.studentId}
        onSubmit={handleSubmitDiscipline}
      />
      <ExeatPassModal
        permission={inspectPass}
        student={inspectPass ? studentMap.get(inspectPass.studentId) : undefined}
        parent={
          inspectPass
            ? parentMap.get(studentMap.get(inspectPass.studentId)?.parentId ?? '')
            : undefined
        }
        onClose={() => setInspectPass(null)}
      />
      <RegisterParentModal
        open={registerParentOpen}
        onClose={() => setRegisterParentOpen(false)}
        onSubmit={handleRegisterParent}
      />
      <RegisterStudentModal
        open={registerModalOpen}
        onClose={() => setRegisterModalOpen(false)}
        parents={snapshot.parents}
        onSubmit={handleRegisterStudent}
      />
      <FeeReceiptModal
        payment={receiptModal.payment}
        student={receiptModal.student}
        onClose={() => setReceiptModal({ payment: null })}
      />
      <ReportCardModal
        student={reportCardStudent}
        snapshot={snapshot}
        user={user}
        onClose={() => setReportCardStudent(null)}
      />
      <ChangePasswordModal
        open={changePassOpen}
        onClose={() => setChangePassOpen(false)}
        onSubmit={async (cur, next) => {
          const res = await changePassword({ currentPassword: cur, newPassword: next });
          showToast(res.message);
        }}
      />
      <ProfileModal
        open={profileModalOpen}
        onClose={() => setProfileModalOpen(false)}
        user={user}
        snapshot={snapshot}
        onUserUpdated={async (updatedUser) => {
          setUser(updatedUser);
          await refreshSnapshot();
          showToast('Profile settings updated.');
        }}
        onChangePassword={async (cur, next) => {
          const res = await changePassword({ currentPassword: cur, newPassword: next });
          showToast(res.message);
        }}
      />

      {/* Quick Finder Command Palette (Ctrl/Cmd + K) */}
      <AnimatePresence>
        {quickFinderOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="fixed inset-0 z-50 bg-green-950/55 backdrop-blur-xs flex items-start justify-center pt-16 sm:pt-24 px-4"
            onClick={() => setQuickFinderOpen(false)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Quick Finder"
              initial={{ opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.98 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xl rounded-2xl border border-green-900/20 bg-white shadow-2xl overflow-hidden"
            >
              <div className="flex items-center gap-3 px-4 py-3 border-b border-stone-200">
                <Search className="w-4 h-4 text-green-800 shrink-0" />
                <input
                  type="text"
                  autoFocus
                  value={quickFinderQuery}
                  onChange={(e) => setQuickFinderQuery(e.target.value)}
                  placeholder="Jump to module, student name, GTS-2026 ID, or trade..."
                  className="flex-1 text-sm text-green-950 placeholder:text-stone-400 focus:outline-none bg-transparent"
                />
                <button
                  type="button"
                  onClick={() => setQuickFinderOpen(false)}
                  className="text-[11px] font-mono text-stone-500 px-2 py-1 rounded bg-stone-100 hover:bg-stone-200 cursor-pointer"
                >
                  ESC
                </button>
              </div>

              <div className="max-h-96 overflow-y-auto p-3 space-y-4">
                {quickFinderResults.matchedNav.length > 0 && (
                  <div>
                    <p className="px-2 pb-1.5 text-[10px] font-extrabold uppercase tracking-wider text-stone-400">
                      Workspace Modules
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {quickFinderResults.matchedNav.map((item) => {
                        const Icon = item.icon;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              setActiveTab(item.id);
                              setQuickFinderOpen(false);
                            }}
                            className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-left transition-colors cursor-pointer ${
                              activeTab === item.id
                                ? 'bg-green-900 text-yellow-300'
                                : 'hover:bg-yellow-50 text-green-950'
                            }`}
                          >
                            <Icon className="w-4 h-4 shrink-0" />
                            <span className="truncate">{item.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {quickFinderResults.matchedStudents.length > 0 && (
                  <div>
                    <p className="px-2 pb-1.5 text-[10px] font-extrabold uppercase tracking-wider text-stone-400">
                      Students ({quickFinderResults.matchedStudents.length})
                    </p>
                    <div className="divide-y divide-stone-100 rounded-xl border border-stone-200 overflow-hidden">
                      {quickFinderResults.matchedStudents.map((stu) => {
                        const bal = stu.feeBalance;
                        return (
                          <div
                            key={stu.id}
                            className="flex items-center justify-between gap-3 px-3 py-2.5 hover:bg-yellow-50/40 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-bold text-green-950 truncate">
                                {stu.fullName}{' '}
                                <span className="font-mono font-normal text-stone-500">
                                  ({stu.admissionNo})
                                </span>
                              </p>
                              <p className="text-[11px] text-stone-500 truncate tabular-nums">
                                {stu.className} · {stu.trade} · Conduct {stu.conductScore}/100 ·{' '}
                                {bal > 0
                                  ? `Owing ${bal.toLocaleString()} RWF`
                                  : 'Fees Cleared'}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setReportCardStudent(stu);
                                  setQuickFinderOpen(false);
                                }}
                                className="px-2.5 py-1 rounded-lg bg-green-900 text-yellow-300 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                              >
                                Report
                              </button>
                              {navItems.some((n) => n.id === 'finance') && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveTab('finance');
                                    setQuickFinderOpen(false);
                                  }}
                                  className="px-2.5 py-1 rounded-lg border border-stone-300 bg-white text-green-950 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                                >
                                  Fees
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {quickFinderResults.matchedNav.length === 0 &&
                  quickFinderResults.matchedStudents.length === 0 && (
                    <p className="py-8 text-center text-xs text-stone-500">
                      No matching modules or students found for “{quickFinderQuery}”.
                    </p>
                  )}
              </div>
              <div className="px-4 py-2 bg-stone-50 border-t border-stone-200 flex items-center justify-between text-[11px] text-stone-500">
                <span className="inline-flex items-center gap-1">
                  <Command className="w-3 h-3" />
                  Garden TVET TSS Quick Finder
                </span>
                <span>Role: {getRoleDisplayName(user.role)}</span>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
