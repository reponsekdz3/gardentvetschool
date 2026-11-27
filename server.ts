import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import {
  consumePasswordResetToken,
  hashPasscode,
  issuePasswordResetToken,
  isValidRole,
  requirePermission,
  requireSession,
  signSessionToken,
  verifyPasscode,
  type AuthenticatedRequest,
} from './src/server/auth.ts';
import { dispatchAfricasTalkingSms } from './src/server/sms.ts';
import {
  getSystemCapabilities,
  sanitizeParent,
  sanitizeUser,
  schoolRepository,
} from './src/server/store.ts';
import {
  buildExcellenceList,
  calculateUpdatedConduct,
  canRolePerformAction,
  formatAbsenceAlertSms,
  formatDisciplineAlertSms,
  formatFeePaymentSms,
  formatPermissionApprovalSms,
  formatPermissionRejectionSms,
  formatReturnConfirmationSms,
  generateExamTimetable,
  generatePassCode,
  generatePermanentAdmissionNo,
  generateTeachingTimetable,
  isAllowedUploadExtension,
  normalizePhoneNumber,
  recalculateStudentFeeTotals,
  sanitizeUploadedFileName,
} from './src/shared/schoolRules.ts';
import {
  SCHOOL_TRADES,
  type AcademicTermRecord,
  type AcademicYearRecord,
  type AssessmentCategory,
  type CanteenProduct,
  type CaseStatus,
  type DisciplineCategory,
  type DisciplineRecord,
  type DisciplineSeverity,
  type FeeAdjustmentRecord,
  type FeePaymentRecord,
  type FeeStructureRecord,
  type MarkCorrectionRequest,
  type ParentRecord,
  type PermissionCategory,
  type PermissionRecord,
  type SchoolClassRecord,
  type SessionUser,
  type SuggestionStatus,
  type TradeName,
  type UserAccountWithSecret,
  type Weekday,
  type WelfareRecord,
} from './src/shared/types.ts';

const UPLOADS_DIR = path.resolve(process.cwd(), 'data', 'uploads');

function formatFileSizeLabel(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

async function startServer() {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
  const app = express();
  app.use(express.json({ limit: '8mb' }));

  // Health & System Capabilities
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, capabilities: getSystemCapabilities() });
  });

  // Public Official Garden TSS Website (Section 14.4: accessible without login)
  app.get('/api/public/website', (_req, res) => {
    res.json(schoolRepository.getPublicWebsiteSnapshot());
  });

  // Step 1 of "Continue with email" (does not reveal password, checks format & returns step cue)
  app.post('/api/auth/email-step', (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!email || !email.includes('@')) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    res.json({ ok: true, email });
  });

  // Direct Email + Password Login (Section 2.1: Primary login credential)
  app.post('/api/auth/login', (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!email || !password) {
      res.status(400).json({ error: 'Email address and password are required.' });
      return;
    }

    const state = schoolRepository.getState();
    const account = state.users.find((u) => u.email.toLowerCase() === email);
    if (!account || !verifyPasscode(password, account.passwordHash, account.passwordSalt)) {
      res.status(401).json({ error: 'Incorrect email address or password.' });
      return;
    }

    if (account.accountStatus !== 'active') {
      res.status(403).json({
        error: `This account is currently ${account.accountStatus}. Contact the Representer or Adviser.`,
      });
      return;
    }

    schoolRepository.mutate((draft) => {
      const target = draft.users.find((u) => u.id === account.id);
      if (target) target.lastLoginAt = new Date().toISOString();
      schoolRepository.appendAuditAndNotification(draft, {
        audit: {
          actorId: account.id,
          actorName: account.fullName,
          actorRole: account.role,
          action: 'User Login',
          details: `Signed in via email (${account.email})`,
        },
      });
    });

    const sessionUser: SessionUser = {
      id: account.id,
      email: account.email,
      name: account.fullName,
      role: account.role,
      phoneNumber: account.phoneNumber,
      lastLoginAt: new Date().toISOString(),
      studentId: account.studentId,
      parentId: account.parentId,
      isClassTeacher: account.isClassTeacher,
      assignedClassIds: account.assignedClassIds,
      assignedModuleIds: account.assignedModuleIds,
      avatarUrl: account.avatarUrl,
    };

    const token = signSessionToken(sessionUser);
    res.json({ token, user: sessionUser });
  });

  // Password Recovery Request (Section 2.2: Non-enumerating response + single-use expiring token)
  app.post('/api/auth/forgot-password', (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!email || !email.includes('@')) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    const state = schoolRepository.getState();
    const existing = state.users.find((u) => u.email.toLowerCase() === email && u.accountStatus === 'active');
    const previewResetToken = existing ? issuePasswordResetToken(existing.email) : undefined;
    // Do NOT reveal whether the email exists in the message
    res.json({
      message: 'If an active Garden Link account matches that email, a one-time password recovery link has been prepared.',
      previewResetToken,
    });
  });

  app.post('/api/auth/reset-password', (req, res) => {
    const token = String(req.body?.token || '').trim();
    const newPassword = String(req.body?.newPassword || '');
    if (!token || newPassword.length < 6) {
      res.status(400).json({ error: 'Valid recovery token and new password (min 6 characters) are required.' });
      return;
    }
    const email = consumePasswordResetToken(token);
    if (!email) {
      res.status(400).json({ error: 'Recovery token is invalid or expired.' });
      return;
    }
    const { hash, salt } = hashPasscode(newPassword);
    schoolRepository.mutate((draft) => {
      const target = draft.users.find((u) => u.email.toLowerCase() === email);
      if (target) {
        target.passwordHash = hash;
        target.passwordSalt = salt;
        schoolRepository.appendAuditAndNotification(draft, {
          audit: {
            actorId: target.id,
            actorName: target.fullName,
            actorRole: target.role,
            action: 'Password Reset',
            details: `Completed password recovery for ${target.email}`,
          },
        });
      }
    });
    res.json({ ok: true, message: 'Password updated. You can now sign in with your new password.' });
  });

  // Change own password from Profile Menu (Section 2.5)
  app.post('/api/auth/change-password', requireSession, (req: AuthenticatedRequest, res) => {
    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');
    if (newPassword.length < 6) {
      res.status(400).json({ error: 'New password must be at least 6 characters.' });
      return;
    }
    const userId = req.sessionUser!.id;
    const state = schoolRepository.getState();
    const account = state.users.find((u) => u.id === userId);
    if (!account || !verifyPasscode(currentPassword, account.passwordHash, account.passwordSalt)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }
    const { hash, salt } = hashPasscode(newPassword);
    schoolRepository.mutate((draft) => {
      const target = draft.users.find((u) => u.id === userId);
      if (target) {
        target.passwordHash = hash;
        target.passwordSalt = salt;
      }
    });
    res.json({ ok: true, message: 'Password updated cleanly.' });
  });

  // Parent Phone + Passcode quick login (preserves SMS-linked credential access)
  app.post('/api/auth/parent-login', (req, res) => {
    try {
      const { phoneNumber, passcode } = req.body ?? {};
      if (typeof phoneNumber !== 'string' || typeof passcode !== 'string' || !passcode.trim()) {
        res.status(400).json({ error: 'Parent phone number and passcode are required.' });
        return;
      }
      const normalized = normalizePhoneNumber(phoneNumber);
      const state = schoolRepository.getState();
      const parent = state.parents.find((p) => p.phoneNumber === normalized);
      if (!parent || !verifyPasscode(passcode.trim(), parent.passcodeHash, parent.passcodeSalt)) {
        res.status(401).json({ error: 'Invalid parent phone number or passcode.' });
        return;
      }
      const linkedUser = state.users.find((u) => u.parentId === parent.id);
      const sessionUser: SessionUser = {
        id: linkedUser?.id ?? `usr-${parent.id}`,
        email: linkedUser?.email ?? parent.email ?? `${parent.id}@parent.rw`,
        name: parent.fullName,
        role: 'parent',
        parentId: parent.id,
        avatarUrl: '/src/assets/images/parent_avatar_1_1795800063530.jpg',
      };
      const token = signSessionToken(sessionUser);
      res.json({ token, user: sessionUser });
    } catch (err: any) {
      res.status(400).json({ error: err.message || 'Invalid parent phone format.' });
    }
  });

  // Role Workspace Switcher (Demo quick-switch across all 11 Garden Link roles)
  app.post('/api/auth/session', (req, res) => {
    const role = String(req.body?.role || '');
    if (!isValidRole(role)) {
      res.status(400).json({ error: 'Valid Garden Link role is required.' });
      return;
    }
    const state = schoolRepository.getState();
    const account =
      state.users.find((u) => u.role === role && u.accountStatus === 'active') ??
      state.users.find((u) => u.role === role);

    if (!account) {
      res.status(404).json({ error: `No account configured for role "${role}".` });
      return;
    }
    if (account.accountStatus !== 'active') {
      res.status(403).json({ error: `Demo account for "${role}" is ${account.accountStatus}.` });
      return;
    }

    const sessionUser: SessionUser = {
      id: account.id,
      email: account.email,
      name: account.fullName,
      role: account.role,
      phoneNumber: account.phoneNumber,
      lastLoginAt: account.lastLoginAt,
      studentId: account.studentId,
      parentId: account.parentId,
      isClassTeacher: account.isClassTeacher,
      assignedClassIds: account.assignedClassIds,
      assignedModuleIds: account.assignedModuleIds,
      avatarUrl: account.avatarUrl,
    };

    const token = signSessionToken(sessionUser);
    res.json({ token, user: sessionUser });
  });

  // Confined File Upload & Download (PDF/DOCX/PPTX/Images up to 5MB)
  app.post('/api/files/upload', requireSession, (req: AuthenticatedRequest, res) => {
    const rawFileName = String(req.body?.fileName || '').trim();
    const rawContent = String(req.body?.contentBase64 || '').trim();
    if (!rawFileName || !rawContent) {
      res.status(400).json({ error: 'File name and file content are required.' });
      return;
    }

    const { safeDisplayName, extension } = sanitizeUploadedFileName(rawFileName);
    if (!extension || !isAllowedUploadExtension(extension)) {
      res.status(400).json({
        error: 'Unsupported file type. Allowed: pdf, docx, pptx, png, jpg, jpeg, txt, csv, zip.',
      });
      return;
    }

    const base64Body = rawContent.includes(',') ? rawContent.split(',').pop() || '' : rawContent;
    const buffer = Buffer.from(base64Body, 'base64');
    if (buffer.length === 0 || buffer.length > 5 * 1024 * 1024) {
      res.status(400).json({ error: 'File must be non-empty and at most 5 MB.' });
      return;
    }

    const storedName = `file-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${extension}`;
    const resolved = path.resolve(UPLOADS_DIR, storedName);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload destination.' });
      return;
    }

    fs.writeFileSync(resolved, buffer);
    res.status(201).json({
      fileUrl: `/api/files/${storedName}`,
      fileName: safeDisplayName,
      fileSizeLabel: formatFileSizeLabel(buffer.length),
    });
  });

  app.get('/api/files/:fileName', (req, res) => {
    const requested = path.basename(String(req.params.fileName || ''));
    if (!requested || !/^[a-zA-Z0-9._-]+$/.test(requested)) {
      res.status(400).json({ error: 'Invalid file name.' });
      return;
    }
    const resolved = path.resolve(UPLOADS_DIR, requested);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'File not found.' });
      return;
    }
    const ext = requested.split('.').pop()?.toLowerCase() || '';
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (!['png', 'jpg', 'jpeg'].includes(ext)) {
      res.setHeader('Content-Disposition', `attachment; filename="${requested}"`);
    }
    res.sendFile(resolved);
  });

  // Update Own Profile (phoneNumber, avatarUrl, and non-student fullName)
  app.patch('/api/profile', requireSession, (req: AuthenticatedRequest, res) => {
    const user = req.sessionUser!;
    const { fullName, phoneNumber, avatarUrl } = req.body ?? {};
    let updatedUser: SessionUser | null = null;

    schoolRepository.mutate((draft) => {
      const target = draft.users.find((u) => u.id === user.id);
      if (!target) return;
      if (typeof phoneNumber === 'string' && phoneNumber.trim()) {
        target.phoneNumber = phoneNumber.trim();
      }
      if (typeof avatarUrl === 'string' && avatarUrl.trim()) {
        if (avatarUrl.startsWith('/api/files/') || avatarUrl.startsWith('/src/assets/')) {
          target.avatarUrl = avatarUrl.trim();
        }
      }
      if (typeof fullName === 'string' && fullName.trim() && target.role !== 'student') {
        target.fullName = fullName.trim();
      }
      if (target.studentId && target.avatarUrl) {
        const stu = draft.students.find((s) => s.id === target.studentId);
        if (stu) stu.avatarUrl = target.avatarUrl;
      }
      updatedUser = {
        ...user,
        name: target.fullName,
        phoneNumber: target.phoneNumber,
        avatarUrl: target.avatarUrl,
        lastLoginAt: target.lastLoginAt,
      };
    });

    if (!updatedUser) {
      res.status(404).json({ error: 'User profile not found.' });
      return;
    }
    const token = signSessionToken(updatedUser);
    res.json({ user: updatedUser, token });
  });

  // Scoped Snapshot (Strict backend data isolation per role — Section 17 & 20)
  app.get('/api/snapshot', requireSession, (req: AuthenticatedRequest, res) => {
    const snapshot = schoolRepository.getSnapshot();
    const user = req.sessionUser!;

    // Verify account isn't suspended on the server
    const liveAccount = snapshot.users.find((u) => u.id === user.id);
    if (liveAccount && liveAccount.accountStatus !== 'active') {
      res.status(403).json({ error: 'Your account has been suspended or deactivated.' });
      return;
    }

    if (user.role === 'student' && user.studentId) {
      const me = snapshot.students.find((s) => s.id === user.studentId);
      const classIds = new Set(me ? [me.classId] : []);
      res.json({
        ...snapshot,
        users: liveAccount ? [liveAccount] : [],
        parents: me ? snapshot.parents.filter((p) => p.id === me.parentId) : [],
        students: me ? [me] : [],
        marks: snapshot.marks.filter(
          (m) => m.studentId === user.studentId && m.status === 'published'
        ),
        markCorrections: [],
        teachingTimetable: snapshot.teachingTimetable.filter(
          (t) => t.published && classIds.has(t.classId)
        ),
        examTimetable: snapshot.examTimetable.filter(
          (e) => e.published && classIds.has(e.classId)
        ),
        attendanceRecords: snapshot.attendanceRecords.filter(
          (a) => a.studentId === user.studentId
        ),
        attendanceSubmissions: [],
        learningMaterials: snapshot.learningMaterials.filter((lm) =>
          classIds.has(lm.classId)
        ),
        assignments: snapshot.assignments.filter((asgn) => classIds.has(asgn.classId)),
        assignmentSubmissions: snapshot.assignmentSubmissions.filter(
          (sub) => sub.studentId === user.studentId
        ),
        teacherProgressReports: [],
        nationalExamCandidates: snapshot.nationalExamCandidates.filter(
          (c) => c.studentId === user.studentId
        ),
        feePayments: snapshot.feePayments.filter((p) => p.studentId === user.studentId),
        feeAdjustments: snapshot.feeAdjustments.filter((a) => a.studentId === user.studentId),
        canteenProducts: [],
        canteenSales: [],
        canteenStockMovements: [],
        permissions: snapshot.permissions.filter((p) => p.studentId === user.studentId),
        disciplineRecords: snapshot.disciplineRecords.filter(
          (d) => d.studentId === user.studentId
        ),
        welfareRecords: [], // Restricted
        parentSuggestions: [],
        activityLogs: [],
        smsLogs: snapshot.smsLogs.filter((s) => s.studentId === user.studentId),
        notifications: snapshot.notifications.filter(
          (n) =>
            n.targetStudentId === user.studentId ||
            n.targetRoles.includes('student')
        ),
      });
      return;
    }

    if (user.role === 'parent' && user.parentId) {
      const children = snapshot.students.filter((s) => s.parentId === user.parentId);
      const childIds = new Set(children.map((c) => c.id));
      const classIds = new Set(children.map((c) => c.classId));
      res.json({
        ...snapshot,
        users: liveAccount ? [liveAccount] : [],
        parents: snapshot.parents.filter((p) => p.id === user.parentId),
        students: children,
        // Section 13.4: Parents must NEVER see unpublished/unapproved marks
        marks: snapshot.marks.filter(
          (m) => childIds.has(m.studentId) && m.status === 'published'
        ),
        markCorrections: [],
        teachingTimetable: snapshot.teachingTimetable.filter(
          (t) => t.published && classIds.has(t.classId)
        ),
        examTimetable: snapshot.examTimetable.filter(
          (e) => e.published && classIds.has(e.classId)
        ),
        attendanceRecords: snapshot.attendanceRecords.filter((a) =>
          childIds.has(a.studentId)
        ),
        attendanceSubmissions: [],
        learningMaterials: [],
        assignments: [],
        assignmentSubmissions: [],
        teacherProgressReports: [],
        nationalExamCandidates: snapshot.nationalExamCandidates.filter((c) =>
          childIds.has(c.studentId)
        ),
        feePayments: snapshot.feePayments.filter((p) => childIds.has(p.studentId)),
        feeAdjustments: snapshot.feeAdjustments.filter((a) => childIds.has(a.studentId)),
        canteenProducts: [],
        canteenSales: [],
        canteenStockMovements: [],
        permissions: snapshot.permissions.filter((p) => childIds.has(p.studentId)),
        disciplineRecords: snapshot.disciplineRecords.filter((d) =>
          childIds.has(d.studentId)
        ),
        welfareRecords: snapshot.welfareRecords.filter(
          (w) => childIds.has(w.studentId) && !w.confidentialToWelfare
        ),
        // Section 13.8: Parents see only their own suggestions
        parentSuggestions: snapshot.parentSuggestions.filter(
          (s) => s.parentId === user.parentId
        ),
        activityLogs: [],
        smsLogs: snapshot.smsLogs.filter((l) => l.parentId === user.parentId),
        notifications: snapshot.notifications.filter(
          (n) =>
            n.targetParentId === user.parentId ||
            (n.targetRoles.includes('parent') && !n.targetParentId)
        ),
      });
      return;
    }

    // Restrict confidential Matron welfare details from roles without welfare/management access
    const canSeeWelfare = ['representer', 'adviser', 'dos', 'dod', 'patron', 'matron'].includes(
      user.role
    );
    const canSeeFinance = ['representer', 'adviser', 'accountant'].includes(user.role);

    res.json({
      ...snapshot,
      welfareRecords: canSeeWelfare ? snapshot.welfareRecords : [],
      feePayments: canSeeFinance ? snapshot.feePayments : [],
      feeAdjustments: canSeeFinance ? snapshot.feeAdjustments : [],
      notifications: snapshot.notifications.filter((n) =>
        n.targetRoles.includes(user.role)
      ),
    });
  });

  // ---------- USER ACCOUNT MANAGEMENT (Representer / Adviser) ----------
  app.post(
    '/api/users',
    requireSession,
    requirePermission('manage_users'),
    (req: AuthenticatedRequest, res) => {
      const { email, fullName, role, phoneNumber, password, isClassTeacher } = req.body ?? {};
      if (!email?.trim() || !fullName?.trim() || !isValidRole(String(role)) || !password?.trim()) {
        res.status(400).json({ error: 'Unique email, full name, role, and password are required.' });
        return;
      }
      if (String(password).length < 6) {
        res.status(400).json({ error: 'Password must be at least 6 characters.' });
        return;
      }
      const normEmail = String(email).trim().toLowerCase();
      const state = schoolRepository.getState();
      if (state.users.some((u) => u.email.toLowerCase() === normEmail)) {
        res.status(400).json({ error: 'An account with this email already exists.' });
        return;
      }

      const { hash, salt } = hashPasscode(String(password));
      const newUser: UserAccountWithSecret = {
        id: `usr-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        email: normEmail,
        fullName: String(fullName).trim(),
        role,
        phoneNumber: String(phoneNumber || '').trim(),
        accountStatus: 'active',
        isClassTeacher: Boolean(isClassTeacher),
        lastLoginAt: null,
        createdAt: new Date().toISOString(),
        passwordHash: hash,
        passwordSalt: salt,
      };

      schoolRepository.mutate((draft) => {
        draft.users.unshift(newUser);
        schoolRepository.appendAuditAndNotification(draft, {
          audit: {
            actorId: req.sessionUser!.id,
            actorName: req.sessionUser!.name,
            actorRole: req.sessionUser!.role,
            action: 'Created User Account',
            details: `${newUser.fullName} (${newUser.role}) — ${newUser.email}`,
          },
        });
      });

      res.status(201).json({ user: sanitizeUser(newUser) });
    }
  );

  app.patch(
    '/api/users/:id/status',
    requireSession,
    requirePermission('manage_users'),
    (req: AuthenticatedRequest, res) => {
      const { id } = req.params;
      const { accountStatus, role } = req.body ?? {};
      let updatedUser: UserAccountWithSecret | undefined;

      schoolRepository.mutate((draft) => {
        const target = draft.users.find((u) => u.id === id);
        if (!target) return;
        if (accountStatus && ['active', 'suspended', 'inactive'].includes(accountStatus)) {
          target.accountStatus = accountStatus;
        }
        if (role && isValidRole(role)) {
          target.role = role;
        }
        updatedUser = target;
        schoolRepository.appendAuditAndNotification(draft, {
          audit: {
            actorId: req.sessionUser!.id,
            actorName: req.sessionUser!.name,
            actorRole: req.sessionUser!.role,
            action: 'Updated Account Access',
            details: `${target.email} -> status=${target.accountStatus}, role=${target.role}`,
          },
        });
      });

      if (!updatedUser) {
        res.status(404).json({ error: 'User account not found.' });
        return;
      }
      res.json({ user: sanitizeUser(updatedUser) });
    }
  );

  app.patch(
    '/api/users/:id',
    requireSession,
    requirePermission('manage_users'),
    (req: AuthenticatedRequest, res) => {
      const { id } = req.params;
      const { fullName, phoneNumber, role, accountStatus, isClassTeacher, resetPassword } = req.body ?? {};
      if (resetPassword && String(resetPassword).trim().length < 6) {
        res.status(400).json({ error: 'Reset password must be at least 6 characters.' });
        return;
      }
      let updatedUser: UserAccountWithSecret | undefined;

      schoolRepository.mutate((draft) => {
        const target = draft.users.find((u) => u.id === id);
        if (!target) return;
        if (typeof fullName === 'string' && fullName.trim()) target.fullName = fullName.trim();
        if (typeof phoneNumber === 'string') target.phoneNumber = phoneNumber.trim();
        if (role && isValidRole(String(role))) target.role = role;
        if (accountStatus && ['active', 'suspended', 'inactive'].includes(accountStatus)) {
          target.accountStatus = accountStatus;
        }
        if (typeof isClassTeacher === 'boolean') target.isClassTeacher = isClassTeacher;
        if (resetPassword && String(resetPassword).trim().length >= 6) {
          const { hash, salt } = hashPasscode(String(resetPassword).trim());
          target.passwordHash = hash;
          target.passwordSalt = salt;
        }
        updatedUser = target;
        schoolRepository.appendAuditAndNotification(draft, {
          audit: {
            actorId: req.sessionUser!.id,
            actorName: req.sessionUser!.name,
            actorRole: req.sessionUser!.role,
            action: 'Updated User Profile & Access',
            details: `${target.fullName} (${target.role}, ${target.accountStatus})`,
          },
        });
      });

      if (!updatedUser) {
        res.status(404).json({ error: 'User account not found.' });
        return;
      }
      res.json({ user: sanitizeUser(updatedUser) });
    }
  );

  // ---------- PARENTS & PERMANENT STUDENT REGISTRATION ----------
  app.post(
    '/api/parents',
    requireSession,
    requirePermission('manage_directory'),
    (req: AuthenticatedRequest, res) => {
      try {
        const {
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
        } = req.body ?? {};

        if (
          !fullName?.trim() ||
          !phoneNumber?.trim() ||
          !nationalId?.trim() ||
          !homeDistrict?.trim() ||
          !homeSector?.trim() ||
          !homeCell?.trim() ||
          !homeVillage?.trim() ||
          !passcode?.trim()
        ) {
          res.status(400).json({ error: 'All parent credentials and Ngoma/home address fields are required.' });
          return;
        }

        const normPhone = normalizePhoneNumber(String(phoneNumber));
        const normSecondary = secondaryPhone?.trim() ? normalizePhoneNumber(String(secondaryPhone)) : '';
        const normEmail = String(email || `${normPhone.replace('+', '')}@parent.rw`).trim().toLowerCase();
        const state = schoolRepository.getState();

        if (state.parents.some((p) => p.phoneNumber === normPhone)) {
          res.status(400).json({ error: 'A parent with this primary phone is already registered.' });
          return;
        }

        const { hash, salt } = hashPasscode(String(passcode).trim());
        const newParent = {
          id: `par-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          fullName: String(fullName).trim(),
          phoneNumber: normPhone,
          secondaryPhone: normSecondary,
          email: normEmail,
          relationship: String(relationship || 'Mother').trim(),
          nationalId: String(nationalId).trim(),
          homeDistrict: String(homeDistrict).trim(),
          homeSector: String(homeSector).trim(),
          homeCell: String(homeCell).trim(),
          homeVillage: String(homeVillage).trim(),
          hasPortalCredentials: true,
          passcodeHash: hash,
          passcodeSalt: salt,
          createdAt: new Date().toISOString(),
        };

        const parentUser: UserAccountWithSecret = {
          id: `usr-${newParent.id}`,
          email: normEmail,
          fullName: newParent.fullName,
          role: 'parent',
          phoneNumber: normPhone,
          accountStatus: 'active',
          parentId: newParent.id,
          lastLoginAt: null,
          createdAt: newParent.createdAt,
          passwordHash: hash,
          passwordSalt: salt,
        };

        schoolRepository.mutate((draft) => {
          draft.parents.unshift(newParent);
          if (!draft.users.some((u) => u.email === normEmail)) {
            draft.users.unshift(parentUser);
          }
          schoolRepository.appendAuditAndNotification(draft, {
            audit: {
              actorId: req.sessionUser!.id,
              actorName: req.sessionUser!.name,
              actorRole: req.sessionUser!.role,
              action: 'Registered Parent Account',
              details: `${newParent.fullName} (${newParent.phoneNumber})`,
            },
          });
        });

        schoolRepository.syncParentSupabase(newParent);
        res.status(201).json({ parent: sanitizeParent(newParent) });
      } catch (err: any) {
        res.status(400).json({ error: err.message || 'Failed to register parent.' });
      }
    }
  );

  app.post(
    '/api/students',
    requireSession,
    requirePermission('manage_directory'),
    (req: AuthenticatedRequest, res) => {
      try {
        const {
          fullName,
          gender,
          dateOfBirth,
          email,
          phoneNumber,
          trade,
          levelName,
          classId,
          dormitory,
          feeBalance,
          avatarUrl,
          existingParentId,
          parentName,
          parentPhone,
          secondaryPhone,
          parentEmail,
          relationship,
          nationalId,
          homeDistrict,
          homeSector,
          homeCell,
          homeVillage,
          parentPasscode,
        } = req.body ?? {};

        if (!fullName?.trim() || !dormitory?.trim()) {
          res.status(400).json({ error: 'Student full name and dormitory are required.' });
          return;
        }

        const state = schoolRepository.getState();
        const safeTrade: TradeName = SCHOOL_TRADES.includes(trade) ? trade : 'Software Development';
        const matchingClass =
          state.classes.find((c) => c.id === classId) ??
          state.classes.find((c) => c.trade === safeTrade) ??
          state.classes[0];

        // Permanent Unique Registration Number (Section 2.6: never manual duplicate)
        const admissionNo = generatePermanentAdmissionNo(state.students.length);
        const studentEmail =
          String(email || '').trim().toLowerCase() ||
          `${admissionNo.toLowerCase()}@student.gardentvet.rw`;

        let resolvedParentId = existingParentId ? String(existingParentId) : '';
        let createdParent: ParentRecord | null = null;

        if (!resolvedParentId) {
          if (
            !parentName?.trim() ||
            !parentPhone?.trim() ||
            !nationalId?.trim() ||
            !homeDistrict?.trim() ||
            !homeSector?.trim() ||
            !homeCell?.trim() ||
            !homeVillage?.trim() ||
            !parentPasscode?.trim()
          ) {
            res.status(400).json({
              error: 'Select an existing parent or complete all new parent credentials & home address fields.',
            });
            return;
          }
          const normPhone = normalizePhoneNumber(String(parentPhone));
          const { hash, salt } = hashPasscode(String(parentPasscode).trim());
          const pEmail = String(parentEmail || `${normPhone.replace('+', '')}@parent.rw`).trim().toLowerCase();
          const newPar = {
            id: `par-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            fullName: String(parentName).trim(),
            phoneNumber: normPhone,
            secondaryPhone: secondaryPhone?.trim() ? normalizePhoneNumber(String(secondaryPhone)) : '',
            email: pEmail,
            relationship: String(relationship || 'Mother').trim(),
            nationalId: String(nationalId).trim(),
            homeDistrict: String(homeDistrict).trim(),
            homeSector: String(homeSector).trim(),
            homeCell: String(homeCell).trim(),
            homeVillage: String(homeVillage).trim(),
            hasPortalCredentials: true,
            passcodeHash: hash,
            passcodeSalt: salt,
            createdAt: new Date().toISOString(),
          };
          resolvedParentId = newPar.id;
          createdParent = sanitizeParent(newPar);

          schoolRepository.mutate((draft) => {
            draft.parents.unshift(newPar);
            if (!draft.users.some((u) => u.email === pEmail)) {
              draft.users.unshift({
                id: `usr-${newPar.id}`,
                email: pEmail,
                fullName: newPar.fullName,
                role: 'parent',
                phoneNumber: normPhone,
                accountStatus: 'active',
                parentId: newPar.id,
                lastLoginAt: null,
                createdAt: newPar.createdAt,
                passwordHash: hash,
                passwordSalt: salt,
              });
            }
          });
        }

        const payable = Math.max(0, Math.round(Number(feeBalance) || 175000));
        const stuId = `stu-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
        const studentCreds = hashPasscode('garden2026');

        const newStudent = {
          id: stuId,
          admissionNo,
          fullName: String(fullName).trim(),
          gender: (['Male', 'Female', 'Unspecified'].includes(gender) ? gender : 'Unspecified') as any,
          dateOfBirth: String(dateOfBirth || '2008-01-01'),
          email: studentEmail,
          phoneNumber: String(phoneNumber || '').trim(),
          trade: safeTrade,
          levelName: String(levelName || matchingClass.levelName || 'Level 4'),
          classId: matchingClass.id,
          className: matchingClass.name,
          academicYear: '2026-2027',
          admissionDate: new Date().toISOString().slice(0, 10),
          studentStatus: 'active' as const,
          dormitory: String(dormitory).trim(),
          parentId: resolvedParentId,
          conductScore: 100,
          feePayable: payable,
          feePaid: 0,
          feeAdjustments: 0,
          feeBalance: payable,
          feeStatus: payable === 0 ? ('cleared' as const) : ('owing' as const),
          campusStatus: 'on_campus' as const,
          avatarUrl: avatarUrl ? String(avatarUrl) : undefined,
          createdAt: new Date().toISOString(),
        };

        schoolRepository.mutate((draft) => {
          draft.students.unshift(newStudent);
          draft.users.unshift({
            id: `usr-${stuId}`,
            email: studentEmail,
            fullName: newStudent.fullName,
            role: 'student',
            phoneNumber: newStudent.phoneNumber,
            accountStatus: 'active',
            studentId: stuId,
            lastLoginAt: null,
            createdAt: newStudent.createdAt,
            passwordHash: studentCreds.hash,
            passwordSalt: studentCreds.salt,
          });
          schoolRepository.appendAuditAndNotification(draft, {
            audit: {
              actorId: req.sessionUser!.id,
              actorName: req.sessionUser!.name,
              actorRole: req.sessionUser!.role,
              action: 'Student Registered',
              details: `${newStudent.fullName} assigned permanent ID ${admissionNo} (${newStudent.trade})`,
            },
            notification: {
              targetRoles: ['representer', 'adviser', 'dos', 'dod', 'accountant'],
              title: 'New Student Registered',
              message: `${newStudent.fullName} (${admissionNo}) enrolled in ${newStudent.className}.`,
              category: 'system',
            },
          });
        });

        res.status(201).json({ student: newStudent, parent: createdParent });
      } catch (err: any) {
        res.status(400).json({ error: err.message || 'Student registration failed.' });
      }
    }
  );

  // ---------- DOS ACADEMIC STRUCTURE, ASSESSMENTS, MARKS & CORRECTIONS ----------
  app.post(
    '/api/academics/years',
    requireSession,
    requirePermission('manage_academic_structure'),
    (req: AuthenticatedRequest, res) => {
      const name = String(req.body?.name || '').trim();
      if (!name) {
        res.status(400).json({ error: 'Academic year name is required (e.g. 2027-2028).' });
        return;
      }
      const rec: AcademicYearRecord = {
        id: `ay-${Date.now()}`,
        name,
        isCurrent: Boolean(req.body?.isCurrent),
        status: 'active',
      };
      schoolRepository.mutate((draft) => {
        if (rec.isCurrent) draft.academicYears.forEach((y) => (y.isCurrent = false));
        draft.academicYears.unshift(rec);
      });
      res.status(201).json({ academicYear: rec });
    }
  );

  app.post(
    '/api/academics/terms',
    requireSession,
    requirePermission('manage_academic_structure'),
    (req: AuthenticatedRequest, res) => {
      const { academicYearId, name, startDate, endDate, isCurrent } = req.body ?? {};
      if (!name?.trim() || !startDate || !endDate) {
        res.status(400).json({ error: 'Term name, start date, and end date are required.' });
        return;
      }
      const state = schoolRepository.getState();
      const targetYearId =
        academicYearId || state.academicYears.find((y) => y.isCurrent)?.id || state.academicYears[0]?.id;
      const rec: AcademicTermRecord = {
        id: `term-${Date.now()}`,
        academicYearId: String(targetYearId || 'ay-2026'),
        name: String(name).trim(),
        startDate: String(startDate),
        endDate: String(endDate),
        isCurrent: Boolean(isCurrent),
      };
      schoolRepository.mutate((draft) => {
        if (rec.isCurrent) draft.academicTerms.forEach((t) => (t.isCurrent = false));
        draft.academicTerms.push(rec);
        schoolRepository.appendAuditAndNotification(draft, {
          audit: {
            actorId: req.sessionUser!.id,
            actorName: req.sessionUser!.name,
            actorRole: req.sessionUser!.role,
            action: 'Created Academic Term',
            details: `${rec.name} (${rec.startDate} to ${rec.endDate})`,
          },
        });
      });
      res.status(201).json({ term: rec });
    }
  );

  app.patch(
    '/api/academics/terms/:id/activate',
    requireSession,
    requirePermission('manage_academic_structure'),
    (req: AuthenticatedRequest, res) => {
      let found = false;
      schoolRepository.mutate((draft) => {
        const target = draft.academicTerms.find((t) => t.id === req.params.id);
        if (!target) return;
        found = true;
        draft.academicTerms.forEach((t) => {
          t.isCurrent = t.id === target.id;
        });
        schoolRepository.appendAuditAndNotification(draft, {
          audit: {
            actorId: req.sessionUser!.id,
            actorName: req.sessionUser!.name,
            actorRole: req.sessionUser!.role,
            action: 'Activated Academic Term',
            details: `Active term switched to ${target.name}`,
          },
        });
      });
      if (!found) {
        res.status(404).json({ error: 'Academic term not found.' });
        return;
      }
      res.json({ ok: true });
    }
  );

  app.post(
    '/api/academics/classes',
    requireSession,
    requirePermission('manage_academic_structure'),
    (req: AuthenticatedRequest, res) => {
      const { name, trade, levelName, roomName, classTeacherId } = req.body ?? {};
      if (!name?.trim() || !SCHOOL_TRADES.includes(trade) || !levelName?.trim()) {
        res.status(400).json({ error: 'Class name, valid trade, and level are required.' });
        return;
      }
      const state = schoolRepository.getState();
      const teacher = classTeacherId
        ? state.users.find((u) => u.id === classTeacherId && u.role === 'teacher')
        : undefined;
      const newCls: SchoolClassRecord = {
        id: `cls-${Date.now()}`,
        name: String(name).trim(),
        trade,
        levelName: String(levelName).trim(),
        academicYear: state.academicYears.find((y) => y.isCurrent)?.name || '2026-2027',
        classTeacherId: teacher?.id ?? null,
        classTeacherName: teacher?.fullName ?? null,
        roomName: String(roomName || 'Room A1').trim(),
      };
      schoolRepository.mutate((draft) => {
        draft.classes.push(newCls);
        if (teacher) {
          const t = draft.users.find((u) => u.id === teacher.id);
          if (t) {
            t.isClassTeacher = true;
            t.assignedClassIds = Array.from(new Set([...(t.assignedClassIds ?? []), newCls.id]));
          }
        }
        schoolRepository.appendAuditAndNotification(draft, {
          audit: {
            actorId: req.sessionUser!.id,
            actorName: req.sessionUser!.name,
            actorRole: req.sessionUser!.role,
            action: 'Created School Class',
            details: `${newCls.name} (${newCls.trade} · ${newCls.levelName})`,
          },
        });
      });
      res.status(201).json({ schoolClass: newCls });
    }
  );

  app.post(
    '/api/academics/modules',
    requireSession,
    requirePermission('manage_academic_structure'),
    (req: AuthenticatedRequest, res) => {
      const { code, name, classId, teacherId, totalMarks, weeklyPeriods } = req.body ?? {};
      if (!code?.trim() || !name?.trim() || !classId || !teacherId) {
        res.status(400).json({ error: 'Module code, name, class, and assigned teacher are required.' });
        return;
      }
      const state = schoolRepository.getState();
      const cls = state.classes.find((c) => c.id === classId);
      const teacher = state.users.find((u) => u.id === teacherId);
      if (!cls || !teacher) {
        res.status(404).json({ error: 'Selected class or teacher not found.' });
        return;
      }
      const newMod = {
        id: `mod-${Date.now()}`,
        code: String(code).trim().toUpperCase(),
        name: String(name).trim(),
        trade: cls.trade,
        levelName: cls.levelName,
        classId: cls.id,
        teacherId: teacher.id,
        teacherName: teacher.fullName,
        totalMarks: Math.max(10, Math.min(200, Number(totalMarks) || 100)),
        weeklyPeriods: Math.max(1, Math.min(10, Number(weeklyPeriods) || 3)),
      };
      schoolRepository.mutate((draft) => {
        draft.modules.push(newMod);
        const targetTeacher = draft.users.find((u) => u.id === teacher.id);
        if (targetTeacher) {
          targetTeacher.assignedModuleIds = Array.from(
            new Set([...(targetTeacher.assignedModuleIds ?? []), newMod.id])
          );
        }
      });
      res.status(201).json({ module: newMod });
    }
  );

  app.patch(
    '/api/academics/modules/:id',
    requireSession,
    requirePermission('manage_academic_structure'),
    (req: AuthenticatedRequest, res) => {
      const { name, teacherId, totalMarks, weeklyPeriods } = req.body ?? {};
      let updated: any = null;
      schoolRepository.mutate((draft) => {
        const mod = draft.modules.find((m) => m.id === req.params.id);
        if (!mod) return;
        if (typeof name === 'string' && name.trim()) mod.name = name.trim();
        if (teacherId) {
          const teacher = draft.users.find((u) => u.id === teacherId);
          if (teacher) {
            mod.teacherId = teacher.id;
            mod.teacherName = teacher.fullName;
            teacher.assignedModuleIds = Array.from(
              new Set([...(teacher.assignedModuleIds ?? []), mod.id])
            );
          }
        }
        if (Number(totalMarks) >= 10) {
          mod.totalMarks = Math.max(10, Math.min(200, Number(totalMarks)));
        }
        if (Number(weeklyPeriods) >= 1) {
          mod.weeklyPeriods = Math.max(1, Math.min(10, Number(weeklyPeriods)));
        }
        updated = mod;
      });
      if (!updated) {
        res.status(404).json({ error: 'Module not found.' });
        return;
      }
      res.json({ module: updated });
    }
  );

  app.delete(
    '/api/academics/modules/:id',
    requireSession,
    requirePermission('manage_academic_structure'),
    (req: AuthenticatedRequest, res) => {
      const state = schoolRepository.getState();
      if (state.marks.some((m) => m.moduleId === req.params.id)) {
        res.status(400).json({ error: 'Cannot delete a module that already has student marks.' });
        return;
      }
      let removed = false;
      schoolRepository.mutate((draft) => {
        const before = draft.modules.length;
        draft.modules = draft.modules.filter((m) => m.id !== req.params.id);
        removed = draft.modules.length < before;
        draft.assessments = draft.assessments.filter((a) => a.moduleId !== req.params.id);
      });
      if (!removed) {
        res.status(404).json({ error: 'Module not found.' });
        return;
      }
      res.json({ ok: true });
    }
  );

  app.patch(
    '/api/academics/classes/:id/teacher',
    requireSession,
    requirePermission('manage_academic_structure'),
    (req: AuthenticatedRequest, res) => {
      const { teacherId } = req.body ?? {};
      const state = schoolRepository.getState();
      const teacher = state.users.find((u) => u.id === teacherId && u.role === 'teacher');
      if (!teacher) {
        res.status(404).json({ error: 'Teacher account not found.' });
        return;
      }
      schoolRepository.mutate((draft) => {
        const cls = draft.classes.find((c) => c.id === req.params.id);
        if (!cls) return;
        cls.classTeacherId = teacher.id;
        cls.classTeacherName = teacher.fullName;
        const t = draft.users.find((u) => u.id === teacher.id);
        if (t) {
          t.isClassTeacher = true;
          t.assignedClassIds = Array.from(new Set([...(t.assignedClassIds ?? []), cls.id]));
        }
      });
      res.json({ ok: true });
    }
  );

  app.post(
    '/api/assessments',
    requireSession,
    requirePermission('configure_assessments'),
    (req: AuthenticatedRequest, res) => {
      const { moduleId, category, title, maxMarks, weightPercent, deadline } = req.body ?? {};
      const validCategories: AssessmentCategory[] = ['First Test', 'Assignment', 'Midterm Test'];
      if (!moduleId || !validCategories.includes(category) || !title?.trim()) {
        res.status(400).json({ error: 'Module, valid assessment category (First Test, Assignment, Midterm Test), and title are required.' });
        return;
      }
      const item = {
        id: `asm-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        moduleId: String(moduleId),
        academicYear: '2026-2027',
        termName: 'Term 1',
        category: category as AssessmentCategory,
        title: String(title).trim(),
        maxMarks: Math.max(1, Number(maxMarks) || 20),
        weightPercent: Math.max(1, Math.min(100, Number(weightPercent) || 10)),
        deadline: String(deadline || '2026-12-01'),
      };
      schoolRepository.mutate((draft) => {
        draft.assessments.push(item);
      });
      res.status(201).json({ assessment: item });
    }
  );

  app.delete(
    '/api/assessments/:id',
    requireSession,
    requirePermission('configure_assessments'),
    (req: AuthenticatedRequest, res) => {
      const state = schoolRepository.getState();
      if (state.marks.some((m) => m.assessmentId === req.params.id)) {
        res.status(400).json({ error: 'Cannot delete an assessment with entered marks.' });
        return;
      }
      schoolRepository.mutate((draft) => {
        draft.assessments = draft.assessments.filter((a) => a.id !== req.params.id);
      });
      res.json({ ok: true });
    }
  );

  // Teacher saves / submits marks (strict validation: 0..maxMarks & assigned module)
  app.post(
    '/api/marks',
    requireSession,
    requirePermission('enter_marks'),
    (req: AuthenticatedRequest, res) => {
      const user = req.sessionUser!;
      const { moduleId, assessmentId, entries, submitToDos } = req.body ?? {};
      const state = schoolRepository.getState();
      const mod = state.modules.find((m) => m.id === moduleId);
      const asm = state.assessments.find((a) => a.id === assessmentId && a.moduleId === moduleId);

      if (!mod || !asm) {
        res.status(404).json({ error: 'Module or assessment configuration not found.' });
        return;
      }
      if (mod.teacherId !== user.id && user.role === 'teacher') {
        res.status(403).json({ error: 'Teachers can only enter marks for their assigned modules.' });
        return;
      }
      if (!Array.isArray(entries) || entries.length === 0) {
        res.status(400).json({ error: 'At least one student mark entry is required.' });
        return;
      }

      for (const row of entries) {
        const val = Number(row.score);
        if (!Number.isFinite(val) || val < 0 || val > asm.maxMarks) {
          res.status(400).json({
            error: `Invalid mark (${row.score}): score must be between 0 and ${asm.maxMarks}.`,
          });
          return;
        }
      }

      const targetStatus = submitToDos ? 'submitted' : 'draft';
      const nowIso = new Date().toISOString();

      schoolRepository.mutate((draft) => {
        for (const row of entries) {
          const existing = draft.marks.find(
            (m) =>
              m.studentId === row.studentId &&
              m.moduleId === moduleId &&
              m.assessmentId === assessmentId
          );
          if (existing) {
            if (existing.status === 'published' || existing.status === 'approved') {
              continue; // Prevent silent edit of published marks (Section 5.8)
            }
            existing.score = Number(row.score);
            existing.status = targetStatus;
            existing.updatedAt = nowIso;
          } else {
            draft.marks.push({
              id: `mrk-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
              studentId: String(row.studentId),
              moduleId: String(moduleId),
              assessmentId: String(assessmentId),
              score: Number(row.score),
              status: targetStatus,
              enteredByUserId: user.id,
              enteredByName: user.name,
              updatedAt: nowIso,
            });
          }
        }
        schoolRepository.appendAuditAndNotification(draft, {
          audit: {
            actorId: user.id,
            actorName: user.name,
            actorRole: user.role,
            action: submitToDos ? 'Submitted Module Marks to DOS' : 'Saved Draft Marks',
            details: `${mod.code} — ${asm.title} (${entries.length} students)`,
          },
          ...(submitToDos
            ? {
                notification: {
                  targetRoles: ['dos'],
                  title: 'Marks Submitted for Review',
                  message: `${user.name} submitted ${asm.title} marks for ${mod.name}.`,
                  category: 'academics' as const,
                },
              }
            : {}),
        });
      });

      res.json({ ok: true });
    }
  );

  // DOS Approves & Publishes Marks (Section 5.7 & 18.4)
  app.post(
    '/api/marks/publish',
    requireSession,
    requirePermission('approve_marks_and_publish'),
    (req: AuthenticatedRequest, res) => {
      const { classId } = req.body ?? {};
      let publishedCount = 0;

      schoolRepository.mutate((draft) => {
        const classStudents = new Set(
          draft.students
            .filter((s) => !classId || s.classId === classId)
            .map((s) => s.id)
        );
        for (const m of draft.marks) {
          if (classStudents.has(m.studentId) && m.status !== 'published') {
            m.status = 'published';
            m.updatedAt = new Date().toISOString();
            publishedCount++;
          }
        }
        schoolRepository.appendAuditAndNotification(draft, {
          audit: {
            actorId: req.sessionUser!.id,
            actorName: req.sessionUser!.name,
            actorRole: req.sessionUser!.role,
            action: 'Published Examination Results',
            details: `Published ${publishedCount} mark entries for parents & students.`,
          },
          notification: {
            targetRoles: ['student', 'parent'],
            title: 'Official Academic Results Published',
            message: 'DOS has verified and published Term 1 academic marks & report cards.',
            category: 'academics',
          },
        });
      });

      res.json({ ok: true, publishedCount });
    }
  );

  // Teacher Requests Mark Correction -> DOS Approves/Rejects (Section 5.8)
  app.post(
    '/api/marks/correction-request',
    requireSession,
    requirePermission('request_mark_correction'),
    (req: AuthenticatedRequest, res) => {
      const { markEntryId, requestedScore, reason } = req.body ?? {};
      const state = schoolRepository.getState();
      const mark = state.marks.find((m) => m.id === markEntryId);
      if (!mark || !reason?.trim()) {
        res.status(400).json({ error: 'Valid mark record and correction reason are required.' });
        return;
      }
      const reqItem: MarkCorrectionRequest = {
        id: `mc-${Date.now()}`,
        markEntryId: mark.id,
        studentId: mark.studentId,
        moduleId: mark.moduleId,
        assessmentId: mark.assessmentId,
        oldScore: mark.score,
        requestedScore: Number(requestedScore),
        reason: String(reason).trim(),
        requestedByUserId: req.sessionUser!.id,
        requestedByName: req.sessionUser!.name,
        status: 'pending',
        reviewedByName: null,
        reviewedAt: null,
        createdAt: new Date().toISOString(),
      };
      schoolRepository.mutate((draft) => {
        draft.markCorrections.unshift(reqItem);
        schoolRepository.appendAuditAndNotification(draft, {
          notification: {
            targetRoles: ['dos'],
            title: 'Mark Correction Request',
            message: `${req.sessionUser!.name} requested score change (${mark.score} -> ${requestedScore}).`,
            category: 'academics',
          },
        });
      });
      res.status(201).json({ correction: reqItem });
    }
  );

  app.patch(
    '/api/marks/corrections/:id',
    requireSession,
    requirePermission('approve_marks_and_publish'),
    (req: AuthenticatedRequest, res) => {
      const { decision } = req.body ?? {};
      if (decision !== 'approved' && decision !== 'rejected') {
        res.status(400).json({ error: 'Decision must be approved or rejected.' });
        return;
      }
      schoolRepository.mutate((draft) => {
        const corr = draft.markCorrections.find((c) => c.id === req.params.id);
        if (!corr) return;
        corr.status = decision;
        corr.reviewedByName = req.sessionUser!.name;
        corr.reviewedAt = new Date().toISOString();
        if (decision === 'approved') {
          const mark = draft.marks.find((m) => m.id === corr.markEntryId);
          if (mark) {
            mark.score = corr.requestedScore;
            mark.updatedAt = new Date().toISOString();
          }
          const stu = draft.students.find((s) => s.id === corr.studentId);
          schoolRepository.appendAuditAndNotification(draft, {
            audit: {
              actorId: req.sessionUser!.id,
              actorName: req.sessionUser!.name,
              actorRole: req.sessionUser!.role,
              action: 'Approved Mark Correction',
              details: `${stu?.fullName ?? corr.studentId}: ${corr.oldScore} -> ${corr.requestedScore} (${corr.reason})`,
            },
            notification: {
              targetRoles: ['student', 'parent'],
              targetStudentId: corr.studentId,
              targetParentId: stu?.parentId,
              title: 'Approved Marks Correction Notice',
              message: `DOS approved a mark correction for ${stu?.fullName ?? 'student'} (${corr.oldScore} -> ${corr.requestedScore}).`,
              category: 'academics',
            },
          });
        }
      });
      res.json({ ok: true });
    }
  );

  // ---------- TIMETABLES (Sections 5.4 & 5.5) ----------
  app.post(
    '/api/timetables/teaching/generate',
    requireSession,
    requirePermission('generate_timetables'),
    (req: AuthenticatedRequest, res) => {
      const dailyPeriods = Math.max(3, Math.min(8, Number(req.body?.dailyPeriods) || 5));
      const publish = req.body?.publish !== false;
      const customRooms = Array.isArray(req.body?.availableRooms)
        ? req.body.availableRooms.map((r: unknown) => String(r).trim()).filter(Boolean)
        : [];
      const availableRooms =
        customRooms.length > 0
          ? customRooms
          : ['ICT Lab 1', 'Masonry Studio', 'Auto Workshop', 'Room B2', 'Room C1'];
      const state = schoolRepository.getState();
      const termName =
        String(req.body?.termName || '').trim() ||
        state.academicTerms.find((t) => t.isCurrent)?.name ||
        'Term 1';
      const result = generateTeachingTimetable({
        academicYear: state.academicYears.find((y) => y.isCurrent)?.name || '2026-2027',
        termName,
        classes: state.classes,
        modules: state.modules,
        dailyPeriods,
        availableRooms,
        published: publish,
      });

      schoolRepository.mutate((draft) => {
        draft.teachingTimetable = result.slots;
        schoolRepository.appendAuditAndNotification(draft, {
          audit: {
            actorId: req.sessionUser!.id,
            actorName: req.sessionUser!.name,
            actorRole: req.sessionUser!.role,
            action: 'Generated Teaching Timetable',
            details: `Generated ${result.slots.length} periods with ${result.conflicts.length} conflicts.`,
          },
          ...(publish
            ? {
                notification: {
                  targetRoles: ['teacher', 'student', 'parent', 'dod'],
                  title: 'Teaching Timetable Published',
                  message: 'DOS generated and published the updated weekly teaching timetable.',
                  category: 'academics' as const,
                },
              }
            : {}),
        });
      });

      res.json(result);
    }
  );

  app.patch(
    '/api/timetables/teaching/:id',
    requireSession,
    requirePermission('generate_timetables'),
    (req: AuthenticatedRequest, res) => {
      const { day, periodIndex, roomName, published } = req.body ?? {};
      const validDays: Weekday[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
      const state = schoolRepository.getState();
      const existing = state.teachingTimetable.find((s) => s.id === req.params.id);
      if (!existing) {
        res.status(404).json({ error: 'Timetable slot not found.' });
        return;
      }
      const nextDay: Weekday = validDays.includes(day) ? day : existing.day;
      const nextPeriod = Number(periodIndex) > 0 ? Number(periodIndex) : existing.periodIndex;
      const nextRoom = roomName?.trim() ? String(roomName).trim() : existing.roomName;

      const conflict = state.teachingTimetable.find(
        (s) =>
          s.id !== existing.id &&
          s.day === nextDay &&
          s.periodIndex === nextPeriod &&
          (s.teacherId === existing.teacherId || s.roomName === nextRoom || s.classId === existing.classId)
      );
      if (conflict) {
        res.status(400).json({
          error: `Schedule conflict with ${conflict.className} (${conflict.moduleName}) in ${conflict.roomName} on ${nextDay} P${nextPeriod}.`,
        });
        return;
      }

      const periodRanges = [
        '08:00 - 08:50',
        '08:55 - 09:45',
        '10:05 - 10:55',
        '11:00 - 11:50',
        '13:30 - 14:20',
        '14:25 - 15:15',
        '15:20 - 16:10',
        '16:15 - 17:05',
      ];

      let updatedSlot: any = null;
      schoolRepository.mutate((draft) => {
        const target = draft.teachingTimetable.find((s) => s.id === req.params.id);
        if (!target) return;
        target.day = nextDay;
        target.periodIndex = nextPeriod;
        target.timeRange = periodRanges[nextPeriod - 1] ?? `Period ${nextPeriod}`;
        target.roomName = nextRoom;
        if (typeof published === 'boolean') target.published = published;
        updatedSlot = target;
        schoolRepository.appendAuditAndNotification(draft, {
          audit: {
            actorId: req.sessionUser!.id,
            actorName: req.sessionUser!.name,
            actorRole: req.sessionUser!.role,
            action: 'Updated Timetable Slot',
            details: `${target.className} ${target.moduleName} moved to ${target.day} P${target.periodIndex} (${target.roomName})`,
          },
          notification: {
            targetRoles: ['teacher', 'student'],
            title: 'Timetable Slot Updated',
            message: `${target.className} ${target.moduleName} is scheduled on ${target.day} P${target.periodIndex} in ${target.roomName}.`,
            category: 'academics',
          },
        });
      });
      res.json({ slot: updatedSlot });
    }
  );

  app.post(
    '/api/timetables/exam/generate',
    requireSession,
    requirePermission('generate_timetables'),
    (req: AuthenticatedRequest, res) => {
      const examSessionName = String(req.body?.examSessionName || 'Term 1 Final Examinations');
      const customDates = Array.isArray(req.body?.examDates)
        ? req.body.examDates.map((d: unknown) => String(d).trim()).filter(Boolean)
        : [];
      const customRooms = Array.isArray(req.body?.rooms)
        ? req.body.rooms.map((r: unknown) => String(r).trim()).filter(Boolean)
        : [];
      const customSupervisors = Array.isArray(req.body?.supervisors)
        ? req.body.supervisors.map((s: unknown) => String(s).trim()).filter(Boolean)
        : [];
      const state = schoolRepository.getState();
      const result = generateExamTimetable({
        examSessionName,
        academicYear: state.academicYears.find((y) => y.isCurrent)?.name || '2026-2027',
        termName: state.academicTerms.find((t) => t.isCurrent)?.name || 'Term 1',
        examDates:
          customDates.length > 0
            ? customDates
            : ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'],
        rooms:
          customRooms.length > 0 ? customRooms : ['Main Hall A', 'ICT Lab 1', 'Masonry Studio'],
        supervisors:
          customSupervisors.length > 0
            ? customSupervisors
            : [
                'Tr. Jean Claude Niyonkuru',
                'Tr. Esperance Mukandayisenga',
                'Tr. Olivier Habinshuti',
              ],
        classes: state.classes,
        modules: state.modules,
        published: true,
      });

      schoolRepository.mutate((draft) => {
        draft.examTimetable = result.slots;
        schoolRepository.appendAuditAndNotification(draft, {
          audit: {
            actorId: req.sessionUser!.id,
            actorName: req.sessionUser!.name,
            actorRole: req.sessionUser!.role,
            action: 'Generated Examination Timetable',
            details: `${examSessionName}: ${result.slots.length} sessions scheduled, ${result.conflicts.length} conflicts.`,
          },
          notification: {
            targetRoles: ['teacher', 'student', 'parent'],
            title: 'Examination Timetable Published',
            message: `${examSessionName} schedule is now live for all trades.`,
            category: 'academics',
          },
        });
      });

      res.json(result);
    }
  );

  // ---------- ATTENDANCE (Sections 9.5, 9.6, 5.11, 6.3) ----------
  app.post(
    '/api/attendance/submit',
    requireSession,
    async (req: AuthenticatedRequest, res) => {
      const user = req.sessionUser!;
      if (
        !canRolePerformAction(user.role, 'record_attendance') &&
        !canRolePerformAction(user.role, 'correct_attendance')
      ) {
        res.status(403).json({
          error: `Access denied: role "${user.role}" cannot submit class attendance.`,
        });
        return;
      }
      const { classId, date, entries } = req.body ?? {};
      if (!classId || !date || !Array.isArray(entries) || entries.length === 0) {
        res.status(400).json({ error: 'Class, date, and attendance marks are required.' });
        return;
      }

      const state = schoolRepository.getState();
      const cls = state.classes.find((c) => c.id === classId);
      if (!cls) {
        res.status(404).json({ error: 'Class not found.' });
        return;
      }
      if (user.role === 'teacher' && cls.classTeacherId !== user.id) {
        res.status(403).json({
          error: `Only the assigned Class Teacher (${cls.classTeacherName}) can submit attendance for ${cls.name}.`,
        });
        return;
      }

      const nowIso = new Date().toISOString();
      const absentStudents: Array<{ studentId: string; studentName: string; parentId: string }> = [];
      let presentCount = 0;
      let absentCount = 0;

      schoolRepository.mutate((draft) => {
        draft.attendanceRecords = draft.attendanceRecords.filter(
          (r) => !(r.classId === classId && r.date === date)
        );
        for (const item of entries) {
          const st = item.status === 'absent' ? 'absent' : 'present';
          if (st === 'present') presentCount++;
          else {
            absentCount++;
            const stu = draft.students.find((s) => s.id === item.studentId);
            if (stu) {
              absentStudents.push({
                studentId: stu.id,
                studentName: stu.fullName,
                parentId: stu.parentId,
              });
            }
          }
          draft.attendanceRecords.push({
            id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            date: String(date),
            classId: String(classId),
            studentId: String(item.studentId),
            status: st,
            markedByUserId: user.id,
            markedByName: user.name,
            submitted: true,
            updatedAt: nowIso,
          });
        }
        draft.attendanceSubmissions = draft.attendanceSubmissions.filter(
          (s) => !(s.classId === classId && s.date === date)
        );
        draft.attendanceSubmissions.unshift({
          id: `asub-${Date.now()}`,
          date: String(date),
          classId: String(classId),
          submittedByUserId: user.id,
          submittedByName: user.name,
          submittedAt: nowIso,
          presentCount,
          absentCount,
        });
        schoolRepository.appendAuditAndNotification(draft, {
          audit: {
            actorId: user.id,
            actorName: user.name,
            actorRole: user.role,
            action: 'Submitted Class Attendance',
            details: `${cls.name} (${date}): ${presentCount} present, ${absentCount} absent.`,
          },
          notification: {
            targetRoles: ['dos', 'dod', 'representer', 'adviser'],
            title: `Attendance Submitted — ${cls.name}`,
            message: `${presentCount} present, ${absentCount} absent on ${date}.`,
            category: 'attendance',
          },
        });
      });

      // Notify parents of absent students AFTER validated submission (Section 9.6 rule)
      const latestState = schoolRepository.getState();
      for (const ab of absentStudents) {
        const parent = latestState.parents.find((p) => p.id === ab.parentId);
        if (!parent) continue;
        const smsMsg = formatAbsenceAlertSms({
          parentName: parent.fullName,
          studentName: ab.studentName,
          className: cls.name,
          date: String(date),
        });
        const smsLog = await dispatchAfricasTalkingSms({
          studentId: ab.studentId,
          parentId: parent.id,
          recipientPhone: parent.phoneNumber,
          recipientName: parent.fullName,
          eventType: 'attendance_absent',
          message: smsMsg,
        });
        schoolRepository.mutate((draft) => {
          draft.smsLogs.unshift(smsLog);
          schoolRepository.appendAuditAndNotification(draft, {
            notification: {
              targetRoles: ['parent', 'student'],
              targetParentId: parent.id,
              targetStudentId: ab.studentId,
              title: 'Student Absence Recorded',
              message: `${ab.studentName} (${cls.name}) was recorded absent on ${date}.`,
              category: 'attendance',
            },
          });
        });
      }

      res.json({ ok: true, presentCount, absentCount });
    }
  );

  // Audited attendance correction (Section 6.3 & 9.5)
  app.patch(
    '/api/attendance/:id/correct',
    requireSession,
    requirePermission('correct_attendance'),
    (req: AuthenticatedRequest, res) => {
      const { status, reason } = req.body ?? {};
      if ((status !== 'present' && status !== 'absent') || !reason?.trim()) {
        res.status(400).json({ error: 'New status and correction reason are required.' });
        return;
      }
      schoolRepository.mutate((draft) => {
        const rec = draft.attendanceRecords.find((r) => r.id === req.params.id);
        if (!rec) return;
        const prev = rec.status;
        rec.status = status;
        rec.correctionReason = String(reason).trim();
        rec.correctedByName = req.sessionUser!.name;
        rec.updatedAt = new Date().toISOString();
        schoolRepository.appendAuditAndNotification(draft, {
          audit: {
            actorId: req.sessionUser!.id,
            actorName: req.sessionUser!.name,
            actorRole: req.sessionUser!.role,
            action: 'Audited Attendance Correction',
            details: `${rec.studentId} (${rec.date}): ${prev} -> ${status} (${rec.correctionReason})`,
          },
        });
      });
      res.json({ ok: true });
    }
  );

  // ---------- LEARNING MATERIALS, ASSIGNMENTS, PROGRESS, NATIONAL EXAMS & EXCELLENCE ----------
  app.post(
    '/api/materials',
    requireSession,
    requirePermission('manage_materials_assignments'),
    (req: AuthenticatedRequest, res) => {
      const { title, description, moduleId, fileType, fileName, fileUrl, fileSizeLabel, topic } =
        req.body ?? {};
      const state = schoolRepository.getState();
      const mod = state.modules.find((m) => m.id === moduleId);
      if (!mod || !title?.trim() || !fileName?.trim()) {
        res.status(400).json({ error: 'Module, document title, and file name are required.' });
        return;
      }
      const item = {
        id: `mat-${Date.now()}`,
        title: String(title).trim(),
        description: String(description || '').trim(),
        moduleId: mod.id,
        classId: mod.classId,
        trade: mod.trade,
        levelName: mod.levelName,
        fileType: (['PDF', 'DOCX', 'PPTX', 'IMAGE'].includes(fileType) ? fileType : 'PDF') as any,
        fileName: String(fileName).trim(),
        fileUrl:
          typeof fileUrl === 'string' && fileUrl.startsWith('/api/files/') ? fileUrl : undefined,
        fileSizeLabel: String(fileSizeLabel || '1.2 MB'),
        topic: String(topic || mod.name).trim(),
        uploadedByName: req.sessionUser!.name,
        createdAt: new Date().toISOString(),
      };
      schoolRepository.mutate((draft) => {
        draft.learningMaterials.unshift(item);
        schoolRepository.appendAuditAndNotification(draft, {
          notification: {
            targetRoles: ['student'],
            title: 'New Learning Material Uploaded',
            message: `${item.title} (${mod.name}) is ready for download.`,
            category: 'academics',
          },
        });
      });
      res.status(201).json({ material: item });
    }
  );

  app.patch(
    '/api/materials/:id',
    requireSession,
    (req: AuthenticatedRequest, res) => {
      const user = req.sessionUser!;
      if (
        !canRolePerformAction(user.role, 'manage_materials_assignments') &&
        !canRolePerformAction(user.role, 'manage_academic_structure')
      ) {
        res.status(403).json({ error: 'Not authorized to edit learning materials.' });
        return;
      }
      const { title, description, topic } = req.body ?? {};
      let updated: any = null;
      schoolRepository.mutate((draft) => {
        const mat = draft.learningMaterials.find((m) => m.id === req.params.id);
        if (!mat) return;
        if (typeof title === 'string' && title.trim()) mat.title = title.trim();
        if (typeof description === 'string') mat.description = description.trim();
        if (typeof topic === 'string' && topic.trim()) mat.topic = topic.trim();
        updated = mat;
      });
      if (!updated) {
        res.status(404).json({ error: 'Learning material not found.' });
        return;
      }
      res.json({ material: updated });
    }
  );

  app.delete(
    '/api/materials/:id',
    requireSession,
    (req: AuthenticatedRequest, res) => {
      const user = req.sessionUser!;
      if (
        !canRolePerformAction(user.role, 'manage_materials_assignments') &&
        !canRolePerformAction(user.role, 'manage_academic_structure')
      ) {
        res.status(403).json({ error: 'Not authorized to remove learning materials.' });
        return;
      }
      let removed = false;
      schoolRepository.mutate((draft) => {
        const before = draft.learningMaterials.length;
        draft.learningMaterials = draft.learningMaterials.filter((m) => m.id !== req.params.id);
        removed = draft.learningMaterials.length < before;
      });
      if (!removed) {
        res.status(404).json({ error: 'Learning material not found.' });
        return;
      }
      res.json({ ok: true });
    }
  );

  app.post(
    '/api/assignments',
    requireSession,
    requirePermission('manage_materials_assignments'),
    (req: AuthenticatedRequest, res) => {
      const { title, instructions, moduleId, assessmentId, deadline } = req.body ?? {};
      const state = schoolRepository.getState();
      const mod = state.modules.find((m) => m.id === moduleId);
      if (!mod || !title?.trim()) {
        res.status(400).json({ error: 'Module and assignment title are required.' });
        return;
      }
      const item = {
        id: `asgn-${Date.now()}`,
        title: String(title).trim(),
        instructions: String(instructions || '').trim(),
        moduleId: mod.id,
        classId: mod.classId,
        assessmentId: String(assessmentId || ''),
        deadline: String(deadline || '2026-12-10'),
        attachmentName: null,
        createdByName: req.sessionUser!.name,
        createdAt: new Date().toISOString(),
      };
      schoolRepository.mutate((draft) => {
        draft.assignments.unshift(item);
        schoolRepository.appendAuditAndNotification(draft, {
          notification: {
            targetRoles: ['student'],
            title: 'New Assignment Published',
            message: `${item.title} (${mod.name}) — Due ${item.deadline}.`,
            category: 'academics',
          },
        });
      });
      res.status(201).json({ assignment: item });
    }
  );

  app.post(
    '/api/assignments/:id/submit',
    requireSession,
    requirePermission('submit_assignment'),
    (req: AuthenticatedRequest, res) => {
      const user = req.sessionUser!;
      const { submissionNote, fileName, fileUrl } = req.body ?? {};
      if (!user.studentId || !fileName?.trim()) {
        res.status(400).json({ error: 'Student session and file attachment are required.' });
        return;
      }
      const sub = {
        id: `asub-${Date.now()}`,
        assignmentId: req.params.id,
        studentId: user.studentId,
        studentName: user.name,
        submissionNote: String(submissionNote || 'Submitted via Student Portal').trim(),
        fileName: String(fileName).trim(),
        fileUrl:
          typeof fileUrl === 'string' && fileUrl.startsWith('/api/files/') ? fileUrl : undefined,
        submittedAt: new Date().toISOString(),
        gradeScore: null,
        teacherFeedback: null,
      };
      schoolRepository.mutate((draft) => {
        draft.assignmentSubmissions.unshift(sub);
      });
      res.status(201).json({ submission: sub });
    }
  );

  app.patch(
    '/api/assignments/submissions/:id/grade',
    requireSession,
    requirePermission('manage_materials_assignments'),
    (req: AuthenticatedRequest, res) => {
      const { gradeScore, teacherFeedback, syncToMarks } = req.body ?? {};
      const numericScore = Number(gradeScore);
      if (!Number.isFinite(numericScore) || numericScore < 0) {
        res.status(400).json({ error: 'Valid non-negative grade score is required.' });
        return;
      }
      const state = schoolRepository.getState();
      const sub = state.assignmentSubmissions.find((s) => s.id === req.params.id);
      if (!sub) {
        res.status(404).json({ error: 'Assignment submission not found.' });
        return;
      }
      const asgn = state.assignments.find((a) => a.id === sub.assignmentId);
      const linkedAsm = asgn?.assessmentId
        ? state.assessments.find((a) => a.id === asgn.assessmentId)
        : undefined;

      if (linkedAsm && numericScore > linkedAsm.maxMarks) {
        res.status(400).json({
          error: `Grade score must be between 0 and ${linkedAsm.maxMarks} (assessment maximum).`,
        });
        return;
      }

      let updatedSub: any = null;
      schoolRepository.mutate((draft) => {
        const targetSub = draft.assignmentSubmissions.find((s) => s.id === req.params.id);
        if (!targetSub) return;
        targetSub.gradeScore = numericScore;
        targetSub.teacherFeedback = String(teacherFeedback || 'Graded').trim();
        updatedSub = targetSub;

        if (syncToMarks && asgn && linkedAsm) {
          const existingMark = draft.marks.find(
            (m) =>
              m.studentId === targetSub.studentId &&
              m.moduleId === asgn.moduleId &&
              m.assessmentId === linkedAsm.id
          );
          const nowIso = new Date().toISOString();
          if (existingMark) {
            if (existingMark.status !== 'published' && existingMark.status !== 'approved') {
              existingMark.score = numericScore;
              existingMark.status = 'draft';
              existingMark.updatedAt = nowIso;
            }
          } else {
            draft.marks.push({
              id: `mrk-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
              studentId: targetSub.studentId,
              moduleId: asgn.moduleId,
              assessmentId: linkedAsm.id,
              score: numericScore,
              status: 'draft',
              enteredByUserId: req.sessionUser!.id,
              enteredByName: req.sessionUser!.name,
              updatedAt: nowIso,
            });
          }
        }

        schoolRepository.appendAuditAndNotification(draft, {
          audit: {
            actorId: req.sessionUser!.id,
            actorName: req.sessionUser!.name,
            actorRole: req.sessionUser!.role,
            action: 'Graded Student Assignment',
            details: `${targetSub.studentName}: ${numericScore}${linkedAsm ? `/${linkedAsm.maxMarks}` : ''} (${asgn?.title ?? targetSub.assignmentId})`,
          },
          notification: {
            targetRoles: ['student'],
            targetStudentId: targetSub.studentId,
            title: 'Assignment Graded',
            message: `${asgn?.title ?? 'Assignment'} graded: ${numericScore}. ${targetSub.teacherFeedback}`,
            category: 'academics',
          },
        });
      });
      res.json({ submission: updatedSub });
    }
  );

  app.post(
    '/api/teacher-progress',
    requireSession,
    requirePermission('submit_teacher_progress'),
    (req: AuthenticatedRequest, res) => {
      const { moduleId, completedTopics, unfinishedTopics, challenges } = req.body ?? {};
      const state = schoolRepository.getState();
      const mod = state.modules.find((m) => m.id === moduleId);
      if (!mod || !completedTopics?.trim()) {
        res.status(400).json({ error: 'Module and completed topics are required.' });
        return;
      }
      const report = {
        id: `tpr-${Date.now()}`,
        teacherId: req.sessionUser!.id,
        teacherName: req.sessionUser!.name,
        moduleId: mod.id,
        classId: mod.classId,
        completedTopics: String(completedTopics).trim(),
        unfinishedTopics: String(unfinishedTopics || 'None').trim(),
        challenges: String(challenges || 'No blockers').trim(),
        dosFeedback: null,
        status: 'submitted' as const,
        createdAt: new Date().toISOString(),
      };
      schoolRepository.mutate((draft) => {
        draft.teacherProgressReports.unshift(report);
      });
      res.status(201).json({ report });
    }
  );

  app.patch(
    '/api/teacher-progress/:id',
    requireSession,
    requirePermission('manage_academic_structure'),
    (req: AuthenticatedRequest, res) => {
      const { dosFeedback } = req.body ?? {};
      if (!dosFeedback?.trim()) {
        res.status(400).json({ error: 'DOS review feedback is required.' });
        return;
      }
      let updated: any = null;
      schoolRepository.mutate((draft) => {
        const rep = draft.teacherProgressReports.find((r) => r.id === req.params.id);
        if (!rep) return;
        rep.dosFeedback = String(dosFeedback).trim();
        rep.status = 'reviewed';
        updated = rep;
        schoolRepository.appendAuditAndNotification(draft, {
          audit: {
            actorId: req.sessionUser!.id,
            actorName: req.sessionUser!.name,
            actorRole: req.sessionUser!.role,
            action: 'Reviewed Syllabus Progress Report',
            details: `${rep.teacherName}: ${rep.dosFeedback}`,
          },
          notification: {
            targetRoles: ['teacher'],
            targetUserId: rep.teacherId,
            title: 'DOS Reviewed Your Progress Report',
            message: rep.dosFeedback,
            category: 'academics',
          },
        });
      });
      if (!updated) {
        res.status(404).json({ error: 'Progress report not found.' });
        return;
      }
      res.json({ report: updated });
    }
  );

  app.post(
    '/api/national-exams',
    requireSession,
    requirePermission('manage_national_exams'),
    (req: AuthenticatedRequest, res) => {
      const { studentId, indexNumber, readinessStatus } = req.body ?? {};
      const state = schoolRepository.getState();
      const stu = state.students.find((s) => s.id === studentId);
      if (!stu || !indexNumber?.trim()) {
        res.status(400).json({ error: 'Student and RTB national index number are required.' });
        return;
      }
      const cand = {
        id: `nec-${Date.now()}`,
        studentId: stu.id,
        admissionNo: stu.admissionNo,
        studentName: stu.fullName,
        trade: stu.trade,
        levelName: stu.levelName,
        indexNumber: String(indexNumber).trim().toUpperCase(),
        registrationStatus: 'registered' as const,
        readinessStatus: (readinessStatus === 'needs_support' ? 'needs_support' : 'ready') as 'ready' | 'needs_support',
        academicYear: '2026-2027',
      };
      schoolRepository.mutate((draft) => {
        draft.nationalExamCandidates.unshift(cand);
      });
      res.status(201).json({ candidate: cand });
    }
  );

  app.patch(
    '/api/national-exams/:id',
    requireSession,
    requirePermission('manage_national_exams'),
    (req: AuthenticatedRequest, res) => {
      const { registrationStatus, readinessStatus } = req.body ?? {};
      let updated: any = null;
      schoolRepository.mutate((draft) => {
        const cand = draft.nationalExamCandidates.find((c) => c.id === req.params.id);
        if (!cand) return;
        if (['registered', 'pending_docs', 'verified'].includes(registrationStatus)) {
          cand.registrationStatus = registrationStatus;
        }
        if (['ready', 'needs_support'].includes(readinessStatus)) {
          cand.readinessStatus = readinessStatus;
        }
        updated = cand;
      });
      if (!updated) {
        res.status(404).json({ error: 'National exam candidate not found.' });
        return;
      }
      res.json({ candidate: updated });
    }
  );

  app.post(
    '/api/excellence/publish',
    requireSession,
    requirePermission('publish_excellence'),
    (req: AuthenticatedRequest, res) => {
      const mode: 'top_10' | 'best_per_trade' =
        req.body?.mode === 'top_10' ? 'top_10' : 'best_per_trade';
      const state = schoolRepository.getState();
      const entries = buildExcellenceList({
        mode,
        students: state.students,
        modules: state.modules,
        assessments: state.assessments,
        marks: state.marks,
      });

      const pub = {
        id: `pub-${mode}-${Date.now()}`,
        academicYear: '2026-2027',
        termName: 'Term 1',
        mode,
        entries,
        approvedByName: req.sessionUser!.name,
        publishedAt: new Date().toISOString(),
      };

      schoolRepository.mutate((draft) => {
        draft.excellencePublications = [
          pub,
          ...draft.excellencePublications.filter((p) => p.mode !== mode),
        ];
        schoolRepository.appendAuditAndNotification(draft, {
          audit: {
            actorId: req.sessionUser!.id,
            actorName: req.sessionUser!.name,
            actorRole: req.sessionUser!.role,
            action: 'Published Academic Excellence to Website',
            details: `${mode === 'top_10' ? 'Top 10 Students' : 'Best Student Per Trade'} (${entries.length} entries)`,
          },
        });
      });

      res.status(201).json({ publication: pub });
    }
  );

  // ---------- ACCOUNTANT FINANCIAL MANAGEMENT (Section 10) ----------
  app.post(
    '/api/finance/payments',
    requireSession,
    requirePermission('manage_fees_payments'),
    async (req: AuthenticatedRequest, res) => {
      const { studentId, amount, paymentMethod, paymentDate, note } = req.body ?? {};
      const parsedAmount = Math.round(Number(amount) || 0);
      if (!studentId || parsedAmount <= 0) {
        res.status(400).json({ error: 'Student and positive payment amount are required.' });
        return;
      }
      const state = schoolRepository.getState();
      const stu = state.students.find((s) => s.id === studentId);
      const parent = stu ? state.parents.find((p) => p.id === stu.parentId) : undefined;
      if (!stu) {
        res.status(404).json({ error: 'Student not found.' });
        return;
      }

      const seq = 1001 + state.feePayments.length;
      const payment: FeePaymentRecord = {
        id: `fpay-${Date.now()}`,
        referenceNo: `PAY-2026-${seq}`,
        receiptNo: `RCT-2026-${seq}`,
        studentId: stu.id,
        amount: parsedAmount,
        paymentMethod: paymentMethod || 'MTN MoMo',
        paymentDate: String(paymentDate || new Date().toISOString().slice(0, 10)),
        academicYear: '2026-2027',
        termName: 'Term 1',
        recordedByName: req.sessionUser!.name,
        note: String(note || 'School fee payment confirmed').trim(),
        createdAt: new Date().toISOString(),
      };

      let updatedBalance = stu.feeBalance;

      schoolRepository.mutate((draft) => {
        draft.feePayments.unshift(payment);
        const target = draft.students.find((s) => s.id === stu.id);
        if (target) {
          const allPays = draft.feePayments.filter((p) => p.studentId === stu.id);
          const allAdjs = draft.feeAdjustments.filter((a) => a.studentId === stu.id);
          const recalc = recalculateStudentFeeTotals({
            feePayable: target.feePayable,
            payments: allPays,
            adjustments: allAdjs,
          });
          Object.assign(target, recalc);
          updatedBalance = recalc.feeBalance;
        }
        schoolRepository.appendAuditAndNotification(draft, {
          audit: {
            actorId: req.sessionUser!.id,
            actorName: req.sessionUser!.name,
            actorRole: req.sessionUser!.role,
            action: 'Recorded Fee Payment',
            details: `${stu.fullName}: ${parsedAmount.toLocaleString()} RWF (${payment.receiptNo})`,
          },
          notification: {
            targetRoles: ['parent', 'student'],
            targetParentId: stu.parentId,
            targetStudentId: stu.id,
            title: 'Fee Payment Receipt Issued',
            message: `Payment of ${parsedAmount.toLocaleString()} RWF confirmed (${payment.receiptNo}). Balance: ${updatedBalance.toLocaleString()} RWF.`,
            category: 'fees',
          },
        });
      });

      if (parent) {
        const smsLog = await dispatchAfricasTalkingSms({
          studentId: stu.id,
          parentId: parent.id,
          recipientPhone: parent.phoneNumber,
          recipientName: parent.fullName,
          eventType: 'fee_receipt',
          message: formatFeePaymentSms({
            parentName: parent.fullName,
            studentName: stu.fullName,
            amount: parsedAmount,
            receiptNo: payment.receiptNo,
            remainingBalance: updatedBalance,
          }),
        });
        schoolRepository.mutate((draft) => {
          draft.smsLogs.unshift(smsLog);
        });
      }

      res.status(201).json({ payment, remainingBalance: updatedBalance });
    }
  );

  app.post(
    '/api/finance/adjustments',
    requireSession,
    requirePermission('manage_fees_payments'),
    (req: AuthenticatedRequest, res) => {
      const { studentId, adjustmentType, amount, reason } = req.body ?? {};
      const parsedAmount = Math.round(Number(amount) || 0);
      if (!studentId || parsedAmount <= 0 || !reason?.trim()) {
        res.status(400).json({ error: 'Student, positive amount, and reason are required.' });
        return;
      }
      const adj: FeeAdjustmentRecord = {
        id: `fadj-${Date.now()}`,
        studentId: String(studentId),
        adjustmentType: adjustmentType || 'discount',
        amount: parsedAmount,
        reason: String(reason).trim(),
        approvedByName: req.sessionUser!.name,
        createdAt: new Date().toISOString(),
      };
      schoolRepository.mutate((draft) => {
        draft.feeAdjustments.unshift(adj);
        const target = draft.students.find((s) => s.id === adj.studentId);
        if (target) {
          const allPays = draft.feePayments.filter((p) => p.studentId === target.id);
          const allAdjs = draft.feeAdjustments.filter((a) => a.studentId === target.id);
          Object.assign(
            target,
            recalculateStudentFeeTotals({
              feePayable: target.feePayable,
              payments: allPays,
              adjustments: allAdjs,
            })
          );
        }
        schoolRepository.appendAuditAndNotification(draft, {
          audit: {
            actorId: req.sessionUser!.id,
            actorName: req.sessionUser!.name,
            actorRole: req.sessionUser!.role,
            action: 'Recorded Financial Adjustment',
            details: `${adj.adjustmentType} ${parsedAmount.toLocaleString()} RWF — ${adj.reason}`,
          },
        });
      });
      res.status(201).json({ adjustment: adj });
    }
  );

  app.post(
    '/api/finance/fee-structures',
    requireSession,
    requirePermission('manage_fees_payments'),
    (req: AuthenticatedRequest, res) => {
      const {
        academicYear,
        termName,
        trade,
        levelName,
        tuitionAmount,
        boardingAndMaterials,
        applyToMatchingStudents,
      } = req.body ?? {};
      const tuition = Math.max(0, Math.round(Number(tuitionAmount) || 0));
      const boarding = Math.max(0, Math.round(Number(boardingAndMaterials) || 0));
      const totalAmount = tuition + boarding;
      if (!SCHOOL_TRADES.includes(trade) || !levelName?.trim() || totalAmount <= 0) {
        res.status(400).json({ error: 'Valid trade, level, and positive fee total are required.' });
        return;
      }
      const structure: FeeStructureRecord = {
        id: `fs-${Date.now()}`,
        academicYear: String(academicYear || '2026-2027').trim(),
        termName: String(termName || 'Term 1').trim(),
        trade,
        levelName: String(levelName).trim(),
        tuitionAmount: tuition,
        boardingAndMaterials: boarding,
        totalAmount,
      };
      let updatedStudentsCount = 0;
      schoolRepository.mutate((draft) => {
        const idx = draft.feeStructures.findIndex(
          (f) =>
            f.academicYear === structure.academicYear &&
            f.termName === structure.termName &&
            f.trade === structure.trade &&
            f.levelName === structure.levelName
        );
        if (idx >= 0) {
          draft.feeStructures[idx] = { ...draft.feeStructures[idx], ...structure, id: draft.feeStructures[idx].id };
        } else {
          draft.feeStructures.unshift(structure);
        }

        if (applyToMatchingStudents) {
          for (const stu of draft.students) {
            if (stu.trade === structure.trade && stu.levelName === structure.levelName && stu.studentStatus === 'active') {
              stu.feePayable = structure.totalAmount;
              const allPays = draft.feePayments.filter((p) => p.studentId === stu.id);
              const allAdjs = draft.feeAdjustments.filter((a) => a.studentId === stu.id);
              Object.assign(
                stu,
                recalculateStudentFeeTotals({
                  feePayable: stu.feePayable,
                  payments: allPays,
                  adjustments: allAdjs,
                })
              );
              updatedStudentsCount++;
            }
          }
        }
        schoolRepository.appendAuditAndNotification(draft, {
          audit: {
            actorId: req.sessionUser!.id,
            actorName: req.sessionUser!.name,
            actorRole: req.sessionUser!.role,
            action: 'Configured Fee Structure',
            details: `${structure.trade} ${structure.levelName} (${structure.termName}): ${structure.totalAmount.toLocaleString()} RWF (updated ${updatedStudentsCount} students)`,
          },
        });
      });
      res.status(201).json({ feeStructure: structure, updatedStudentsCount });
    }
  );

  // ---------- CANTEEN MANAGEMENT (Section 11 — Separate from School Fees) ----------
  app.post(
    '/api/canteen/products',
    requireSession,
    requirePermission('manage_canteen'),
    (req: AuthenticatedRequest, res) => {
      const { name, category, unitPrice, stockQty, lowStockThreshold } = req.body ?? {};
      if (!name?.trim() || Number(unitPrice) <= 0) {
        res.status(400).json({ error: 'Product name and valid unit price are required.' });
        return;
      }
      const prod: CanteenProduct = {
        id: `cprod-${Date.now()}`,
        name: String(name).trim(),
        category: category || 'Bakery & Snacks',
        unitPrice: Math.round(Number(unitPrice)),
        stockQty: Math.max(0, Math.round(Number(stockQty) || 0)),
        lowStockThreshold: Math.max(1, Math.round(Number(lowStockThreshold) || 10)),
        active: true,
        updatedAt: new Date().toISOString(),
      };
      schoolRepository.mutate((draft) => {
        draft.canteenProducts.unshift(prod);
      });
      res.status(201).json({ product: prod });
    }
  );

  app.patch(
    '/api/canteen/products/:id',
    requireSession,
    requirePermission('manage_canteen'),
    (req: AuthenticatedRequest, res) => {
      const { name, category, unitPrice, lowStockThreshold, active } = req.body ?? {};
      let updated: CanteenProduct | undefined;
      schoolRepository.mutate((draft) => {
        const prod = draft.canteenProducts.find((p) => p.id === req.params.id);
        if (!prod) return;
        if (typeof name === 'string' && name.trim()) prod.name = name.trim();
        if (category && ['Bakery & Snacks', 'Beverages', 'Hot Meals', 'Stationery'].includes(category)) {
          prod.category = category;
        }
        if (Number(unitPrice) > 0) prod.unitPrice = Math.round(Number(unitPrice));
        if (Number(lowStockThreshold) >= 1) prod.lowStockThreshold = Math.round(Number(lowStockThreshold));
        if (typeof active === 'boolean') prod.active = active;
        prod.updatedAt = new Date().toISOString();
        updated = prod;
      });
      if (!updated) {
        res.status(404).json({ error: 'Canteen product not found.' });
        return;
      }
      res.json({ product: updated });
    }
  );

  app.post(
    '/api/canteen/stock',
    requireSession,
    requirePermission('manage_canteen'),
    (req: AuthenticatedRequest, res) => {
      const { productId, movementType, quantity, note } = req.body ?? {};
      const qty = Math.round(Number(quantity) || 0);
      if (!productId || qty <= 0) {
        res.status(400).json({ error: 'Product and positive quantity are required.' });
        return;
      }
      const delta = movementType === 'damaged_expired' ? -qty : qty;
      schoolRepository.mutate((draft) => {
        const prod = draft.canteenProducts.find((p) => p.id === productId);
        if (!prod) return;
        prod.stockQty = Math.max(0, prod.stockQty + delta);
        prod.updatedAt = new Date().toISOString();
        draft.canteenStockMovements.unshift({
          id: `cmov-${Date.now()}`,
          productId: prod.id,
          productName: prod.name,
          movementType: movementType === 'damaged_expired' ? 'damaged_expired' : 'restock',
          quantityDelta: delta,
          note: String(note || 'Stock update').trim(),
          recordedByName: req.sessionUser!.name,
          createdAt: new Date().toISOString(),
        });
      });
      res.json({ ok: true });
    }
  );

  app.post(
    '/api/canteen/sales',
    requireSession,
    requirePermission('manage_canteen'),
    (req: AuthenticatedRequest, res) => {
      const { productId, quantity, buyerNote } = req.body ?? {};
      const qty = Math.round(Number(quantity) || 0);
      const state = schoolRepository.getState();
      const prod = state.canteenProducts.find((p) => p.id === productId);
      if (!prod || qty <= 0) {
        res.status(400).json({ error: 'Valid product and positive quantity required.' });
        return;
      }
      if (prod.stockQty < qty) {
        res.status(400).json({ error: `Insufficient stock for ${prod.name} (${prod.stockQty} left).` });
        return;
      }

      const sale = {
        id: `csale-${Date.now()}`,
        receiptNo: `CNT-2026-${String(state.canteenSales.length + 1).padStart(3, '0')}`,
        productId: prod.id,
        productName: prod.name,
        quantity: qty,
        unitPrice: prod.unitPrice,
        totalAmount: prod.unitPrice * qty,
        buyerNote: String(buyerNote || 'Walk-in student purchase').trim(),
        soldByName: req.sessionUser!.name,
        createdAt: new Date().toISOString(),
      };

      schoolRepository.mutate((draft) => {
        const target = draft.canteenProducts.find((p) => p.id === prod.id);
        if (target) {
          target.stockQty = Math.max(0, target.stockQty - qty);
          target.updatedAt = new Date().toISOString();
        }
        draft.canteenSales.unshift(sale);
        draft.canteenStockMovements.unshift({
          id: `cmov-${Date.now()}`,
          productId: prod.id,
          productName: prod.name,
          movementType: 'sale',
          quantityDelta: -qty,
          note: `POS Sale ${sale.receiptNo}`,
          recordedByName: req.sessionUser!.name,
          createdAt: new Date().toISOString(),
        });
      });

      res.status(201).json({ sale });
    }
  );

  // ---------- DOD DISCIPLINE, MATRON WELFARE, PATRON CLUBS & EXIT PERMISSIONS ----------
  app.post(
    '/api/permissions',
    requireSession,
    requirePermission('request_permission'),
    (req: AuthenticatedRequest, res) => {
      const user = req.sessionUser!;
      const { studentId, category, destination, reason, departureAt, expectedReturnAt } = req.body ?? {};
      const targetStuId = user.role === 'student' && user.studentId ? user.studentId : String(studentId || '');
      if (!targetStuId || !destination?.trim() || !reason?.trim()) {
        res.status(400).json({ error: 'Student, destination, and reason are required.' });
        return;
      }
      const state = schoolRepository.getState();
      const stu = state.students.find((s) => s.id === targetStuId);
      if (!stu) {
        res.status(404).json({ error: 'Student not found.' });
        return;
      }

      const perm: PermissionRecord = {
        id: `perm-${Date.now()}`,
        passCode: generatePassCode(state.permissions.length),
        studentId: stu.id,
        category: (category || 'Weekend Home') as PermissionCategory,
        destination: String(destination).trim(),
        reason: String(reason).trim(),
        departureAt: new Date(departureAt || Date.now() + 3600_000).toISOString(),
        expectedReturnAt: new Date(expectedReturnAt || Date.now() + 8 * 3600_000).toISOString(),
        actualReturnAt: null,
        status: 'pending',
        reviewedByName: null,
        reviewedByRole: null,
        patronNote: null,
        smsNotified: false,
        createdAt: new Date().toISOString(),
        reviewedAt: null,
      };

      schoolRepository.mutate((draft) => {
        draft.permissions.unshift(perm);
        schoolRepository.appendAuditAndNotification(draft, {
          notification: {
            targetRoles: ['patron', 'matron', 'dod'],
            title: 'New Exit Permission Request',
            message: `${stu.fullName} (${stu.trade}) requested exeat to ${perm.destination}.`,
            category: 'permissions',
          },
        });
      });

      res.status(201).json({ permission: perm });
    }
  );

  app.patch(
    '/api/permissions/:id/decision',
    requireSession,
    requirePermission('approve_permission'),
    async (req: AuthenticatedRequest, res) => {
      const { decision, patronNote } = req.body ?? {};
      if (decision !== 'approved' && decision !== 'rejected') {
        res.status(400).json({ error: 'Decision must be approved or rejected.' });
        return;
      }
      const state = schoolRepository.getState();
      const perm = state.permissions.find((p) => p.id === req.params.id);
      if (!perm) {
        res.status(404).json({ error: 'Permission not found.' });
        return;
      }
      const stu = state.students.find((s) => s.id === perm.studentId);
      const parent = stu ? state.parents.find((p) => p.id === stu.parentId) : undefined;
      if (!stu || !parent) {
        res.status(404).json({ error: 'Linked student or parent missing.' });
        return;
      }

      const noteText =
        patronNote?.trim() ||
        (decision === 'approved'
          ? 'Verified parent home address & approved.'
          : 'Declined after review.');

      const smsBody =
        decision === 'approved'
          ? formatPermissionApprovalSms({
              parentName: parent.fullName,
              studentName: stu.fullName,
              trade: stu.trade,
              levelName: stu.levelName,
              passCode: perm.passCode,
              destination: perm.destination,
              departureAt: perm.departureAt,
              expectedReturnAt: perm.expectedReturnAt,
              approvedBy: req.sessionUser!.name,
            })
          : formatPermissionRejectionSms({
              parentName: parent.fullName,
              studentName: stu.fullName,
              passCode: perm.passCode,
              reason: noteText,
              reviewedBy: req.sessionUser!.name,
            });

      const smsLog = await dispatchAfricasTalkingSms({
        studentId: stu.id,
        parentId: parent.id,
        recipientPhone: parent.phoneNumber,
        recipientName: parent.fullName,
        eventType: decision === 'approved' ? 'permission_approved' : 'permission_rejected',
        message: smsBody,
      });

      schoolRepository.mutate((draft) => {
        const target = draft.permissions.find((p) => p.id === perm.id);
        if (target) {
          target.status = decision;
          target.reviewedByName = req.sessionUser!.name;
          target.reviewedByRole = req.sessionUser!.role;
          target.patronNote = noteText;
          target.smsNotified = true;
          target.reviewedAt = new Date().toISOString();
        }
        if (decision === 'approved') {
          const s = draft.students.find((x) => x.id === stu.id);
          if (s) s.campusStatus = 'off_campus';
        }
        draft.smsLogs.unshift(smsLog);
        schoolRepository.appendAuditAndNotification(draft, {
          audit: {
            actorId: req.sessionUser!.id,
            actorName: req.sessionUser!.name,
            actorRole: req.sessionUser!.role,
            action: `Permission ${decision}`,
            details: `${perm.passCode} for ${stu.fullName} — SMS sent to ${parent.phoneNumber}`,
          },
          notification: {
            targetRoles: ['parent', 'student', 'dos', 'dod'],
            targetParentId: parent.id,
            targetStudentId: stu.id,
            title: `Exit Permission ${decision === 'approved' ? 'Approved' : 'Declined'}`,
            message: `${stu.fullName} (${perm.passCode}) ${decision} by ${req.sessionUser!.name}.`,
            category: 'permissions',
          },
        });
      });

      res.json({ ok: true, smsLog });
    }
  );

  app.patch(
    '/api/permissions/:id/gate',
    requireSession,
    requirePermission('mark_returned'),
    async (req: AuthenticatedRequest, res) => {
      const action = req.body?.action;
      if (action !== 'check_out' && action !== 'return') {
        res.status(400).json({ error: 'Action must be check_out or return.' });
        return;
      }
      const state = schoolRepository.getState();
      const perm = state.permissions.find((p) => p.id === req.params.id);
      if (!perm) {
        res.status(404).json({ error: 'Permission not found.' });
        return;
      }
      const stu = state.students.find((s) => s.id === perm.studentId);
      const parent = stu ? state.parents.find((p) => p.id === stu.parentId) : undefined;
      if (!stu || !parent) {
        res.status(404).json({ error: 'Linked student or parent missing.' });
        return;
      }

      if (action === 'check_out') {
        schoolRepository.mutate((draft) => {
          const p = draft.permissions.find((x) => x.id === perm.id);
          if (p) p.status = 'checked_out';
          const s = draft.students.find((x) => x.id === stu.id);
          if (s) s.campusStatus = 'off_campus';
        });
        res.json({ ok: true, smsLog: null });
        return;
      }

      const returnedAt = new Date().toISOString();
      const smsLog = await dispatchAfricasTalkingSms({
        studentId: stu.id,
        parentId: parent.id,
        recipientPhone: parent.phoneNumber,
        recipientName: parent.fullName,
        eventType: 'student_returned',
        message: formatReturnConfirmationSms({
          parentName: parent.fullName,
          studentName: stu.fullName,
          passCode: perm.passCode,
          returnedAt,
        }),
      });

      schoolRepository.mutate((draft) => {
        const p = draft.permissions.find((x) => x.id === perm.id);
        if (p) {
          p.status = 'returned';
          p.actualReturnAt = returnedAt;
        }
        const s = draft.students.find((x) => x.id === stu.id);
        if (s) s.campusStatus = 'on_campus';
        draft.smsLogs.unshift(smsLog);
      });

      res.json({ ok: true, smsLog });
    }
  );

  app.post(
    '/api/discipline',
    requireSession,
    requirePermission('record_discipline'),
    async (req: AuthenticatedRequest, res) => {
      const {
        studentId,
        title,
        category,
        severity,
        pointsDelta,
        location,
        warningIssued,
        followUpRequired,
        description,
        actionTaken,
      } = req.body ?? {};
      const parsedDelta = Number(pointsDelta);
      if (!studentId || !title?.trim() || !description?.trim() || !actionTaken?.trim() || !Number.isFinite(parsedDelta) || parsedDelta === 0) {
        res.status(400).json({ error: 'Student, title, description, action taken, and non-zero points adjustment are required.' });
        return;
      }
      const state = schoolRepository.getState();
      const stu = state.students.find((s) => s.id === studentId);
      const parent = stu ? state.parents.find((p) => p.id === stu.parentId) : undefined;
      if (!stu || !parent) {
        res.status(404).json({ error: 'Student or linked parent not found.' });
        return;
      }

      const { scoreBefore, scoreAfter } = calculateUpdatedConduct(stu.conductScore, parsedDelta);
      const smsMsg = formatDisciplineAlertSms({
        parentName: parent.fullName,
        studentName: stu.fullName,
        trade: stu.trade,
        levelName: stu.levelName,
        title: String(title).trim(),
        pointsDelta: parsedDelta,
        scoreAfter,
        actionTaken: String(actionTaken).trim(),
        recordedBy: req.sessionUser!.name,
      });

      const smsLog = await dispatchAfricasTalkingSms({
        studentId: stu.id,
        parentId: parent.id,
        recipientPhone: parent.phoneNumber,
        recipientName: parent.fullName,
        eventType: 'discipline_alert',
        message: smsMsg,
      });

      const rec: DisciplineRecord = {
        id: `disc-${Date.now()}`,
        studentId: stu.id,
        title: String(title).trim(),
        category: (category || 'Classroom & Lab Conduct') as DisciplineCategory,
        severity: (severity || (parsedDelta > 0 ? 'commendation' : 'moderate')) as DisciplineSeverity,
        pointsDelta: parsedDelta,
        scoreBefore,
        scoreAfter,
        location: String(location || 'Garden TSS Campus').trim(),
        warningIssued: String(warningIssued || 'Conduct Entry Logged').trim(),
        followUpRequired: String(followUpRequired || 'Monitor conduct').trim(),
        caseStatus: parsedDelta > 0 ? 'closed' : 'open',
        description: String(description).trim(),
        actionTaken: String(actionTaken).trim(),
        recordedByName: req.sessionUser!.name,
        recordedByRole: req.sessionUser!.role,
        parentSmsSent: true,
        createdAt: new Date().toISOString(),
      };

      schoolRepository.mutate((draft) => {
        draft.disciplineRecords.unshift(rec);
        const s = draft.students.find((x) => x.id === stu.id);
        if (s) s.conductScore = scoreAfter;
        draft.smsLogs.unshift(smsLog);
        schoolRepository.appendAuditAndNotification(draft, {
          audit: {
            actorId: req.sessionUser!.id,
            actorName: req.sessionUser!.name,
            actorRole: req.sessionUser!.role,
            action: 'Recorded Discipline Case',
            details: `${stu.fullName}: ${rec.title} (${parsedDelta} pts -> ${scoreAfter}/100)`,
          },
          notification: {
            targetRoles: ['parent', 'student', 'dod', 'dos', 'representer', 'adviser'],
            targetParentId: parent.id,
            targetStudentId: stu.id,
            title: `Conduct Update — ${stu.fullName}`,
            message: `${rec.title} (${parsedDelta > 0 ? `+${parsedDelta}` : parsedDelta} pts). New score: ${scoreAfter}/100.`,
            category: 'discipline',
          },
        });
      });

      res.status(201).json({ disciplineRecord: rec, smsLog });
    }
  );

  app.patch(
    '/api/discipline/:id/status',
    requireSession,
    requirePermission('update_discipline_case'),
    (req: AuthenticatedRequest, res) => {
      const caseStatus = req.body?.caseStatus as CaseStatus;
      if (!['open', 'under_review', 'resolved', 'closed'].includes(caseStatus)) {
        res.status(400).json({ error: 'Invalid case status.' });
        return;
      }
      schoolRepository.mutate((draft) => {
        const rec = draft.disciplineRecords.find((r) => r.id === req.params.id);
        if (rec) rec.caseStatus = caseStatus;
      });
      res.json({ ok: true });
    }
  );

  // Matron & Patron Welfare Management (Section 8)
  app.post(
    '/api/welfare',
    requireSession,
    requirePermission('manage_welfare'),
    (req: AuthenticatedRequest, res) => {
      const { studentId, category, title, description, intervention, followUpNote, confidentialToWelfare } =
        req.body ?? {};
      if (!studentId || !title?.trim() || !description?.trim() || !intervention?.trim()) {
        res.status(400).json({ error: 'Student, title, description, and welfare intervention are required.' });
        return;
      }
      const rec: WelfareRecord = {
        id: `wel-${Date.now()}`,
        studentId: String(studentId),
        category: category || 'Health / Illness',
        title: String(title).trim(),
        description: String(description).trim(),
        intervention: String(intervention).trim(),
        followUpNote: String(followUpNote || 'Ongoing Matron monitoring').trim(),
        status: 'open',
        confidentialToWelfare: confidentialToWelfare !== false,
        recordedByName: req.sessionUser!.name,
        recordedByRole: req.sessionUser!.role,
        createdAt: new Date().toISOString(),
      };
      schoolRepository.mutate((draft) => {
        draft.welfareRecords.unshift(rec);
        schoolRepository.appendAuditAndNotification(draft, {
          audit: {
            actorId: req.sessionUser!.id,
            actorName: req.sessionUser!.name,
            actorRole: req.sessionUser!.role,
            action: 'Logged Student Welfare Record',
            details: `${rec.title} (${rec.category})`,
          },
          notification: {
            targetRoles: ['matron', 'patron', 'dod', 'dos', 'representer', 'adviser'],
            title: 'Welfare Concern Logged',
            message: `${rec.title} — ${rec.intervention}`,
            category: 'welfare',
          },
        });
      });
      res.status(201).json({ welfareRecord: rec });
    }
  );

  app.patch(
    '/api/welfare/:id',
    requireSession,
    requirePermission('manage_welfare'),
    (req: AuthenticatedRequest, res) => {
      const { status, followUpNote } = req.body ?? {};
      schoolRepository.mutate((draft) => {
        const w = draft.welfareRecords.find((x) => x.id === req.params.id);
        if (!w) return;
        if (['open', 'monitoring', 'resolved'].includes(status)) w.status = status;
        if (followUpNote?.trim()) w.followUpNote = String(followUpNote).trim();
      });
      res.json({ ok: true });
    }
  );

  // Patron Mentoring, Clubs & Competitions (Section 7)
  app.post(
    '/api/patron/activities',
    requireSession,
    requirePermission('manage_patron_activities'),
    (req: AuthenticatedRequest, res) => {
      const { activityType, title, clubOrProgram, scheduleDate, studentIds, outcomeOrNotes } = req.body ?? {};
      if (!title?.trim() || !clubOrProgram?.trim()) {
        res.status(400).json({ error: 'Activity title and club/program name are required.' });
        return;
      }
      const item = {
        id: `pat-${Date.now()}`,
        activityType: activityType || 'Club',
        title: String(title).trim(),
        clubOrProgram: String(clubOrProgram).trim(),
        scheduleDate: String(scheduleDate || new Date().toISOString().slice(0, 10)),
        studentIds: Array.isArray(studentIds) ? studentIds : [],
        outcomeOrNotes: String(outcomeOrNotes || '').trim(),
        recordedByName: req.sessionUser!.name,
        createdAt: new Date().toISOString(),
      };
      schoolRepository.mutate((draft) => {
        draft.patronActivities.unshift(item);
      });
      res.status(201).json({ activity: item });
    }
  );

  app.patch(
    '/api/patron/activities/:id',
    requireSession,
    requirePermission('manage_patron_activities'),
    (req: AuthenticatedRequest, res) => {
      const { title, clubOrProgram, scheduleDate, studentIds, outcomeOrNotes } = req.body ?? {};
      let updated: any = null;
      schoolRepository.mutate((draft) => {
        const act = draft.patronActivities.find((a) => a.id === req.params.id);
        if (!act) return;
        if (typeof title === 'string' && title.trim()) act.title = title.trim();
        if (typeof clubOrProgram === 'string' && clubOrProgram.trim()) {
          act.clubOrProgram = clubOrProgram.trim();
        }
        if (typeof scheduleDate === 'string' && scheduleDate.trim()) {
          act.scheduleDate = scheduleDate.trim();
        }
        if (Array.isArray(studentIds)) {
          act.studentIds = studentIds.map((id) => String(id));
        }
        if (typeof outcomeOrNotes === 'string') {
          act.outcomeOrNotes = outcomeOrNotes.trim();
        }
        updated = act;
      });
      if (!updated) {
        res.status(404).json({ error: 'Patron activity not found.' });
        return;
      }
      res.json({ activity: updated });
    }
  );

  // ---------- PARENT SUGGESTIONS & FEEDBACK (Section 13.8) ----------
  app.post(
    '/api/suggestions',
    requireSession,
    requirePermission('submit_parent_suggestion'),
    (req: AuthenticatedRequest, res) => {
      const user = req.sessionUser!;
      const { category, title, message } = req.body ?? {};
      if (!user.parentId || !title?.trim() || !message?.trim()) {
        res.status(400).json({ error: 'Suggestion title and details are required.' });
        return;
      }
      const suggestion = {
        id: `sug-${Date.now()}`,
        parentId: user.parentId,
        parentName: user.name,
        category: category || 'General Feedback',
        title: String(title).trim(),
        message: String(message).trim(),
        status: 'Submitted' as SuggestionStatus,
        managementResponse: null,
        respondedByName: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      schoolRepository.mutate((draft) => {
        draft.parentSuggestions.unshift(suggestion);
        schoolRepository.appendAuditAndNotification(draft, {
          notification: {
            targetRoles: ['representer', 'adviser', 'dos', 'dod'],
            title: 'New Parent Suggestion Received',
            message: `${user.name}: ${suggestion.title}`,
            category: 'suggestions',
          },
        });
      });
      res.status(201).json({ suggestion });
    }
  );

  app.patch(
    '/api/suggestions/:id',
    requireSession,
    requirePermission('review_parent_suggestion'),
    (req: AuthenticatedRequest, res) => {
      const { status, managementResponse } = req.body ?? {};
      const validStatuses: SuggestionStatus[] = [
        'Submitted',
        'Under review',
        'In progress',
        'Responded',
        'Resolved',
        'Closed',
      ];
      if (!validStatuses.includes(status)) {
        res.status(400).json({ error: 'Valid suggestion status required.' });
        return;
      }
      schoolRepository.mutate((draft) => {
        const target = draft.parentSuggestions.find((s) => s.id === req.params.id);
        if (!target) return;
        target.status = status;
        if (managementResponse?.trim()) {
          target.managementResponse = String(managementResponse).trim();
        }
        target.respondedByName = req.sessionUser!.name;
        target.updatedAt = new Date().toISOString();
        schoolRepository.appendAuditAndNotification(draft, {
          notification: {
            targetRoles: ['parent'],
            targetParentId: target.parentId,
            title: `Suggestion Updated: ${status}`,
            message: `${target.title} — ${target.managementResponse || status}`,
            category: 'suggestions',
          },
        });
      });
      res.json({ ok: true });
    }
  );

  // ---------- ANNOUNCEMENTS, WEBSITE CMS, NOTIFICATIONS & MANUAL SMS ----------
  app.post(
    '/api/announcements',
    requireSession,
    requirePermission('manage_announcements_website'),
    (req: AuthenticatedRequest, res) => {
      const { title, content, audience, category, publishedToWebsite } = req.body ?? {};
      if (!title?.trim() || !content?.trim()) {
        res.status(400).json({ error: 'Announcement title and content are required.' });
        return;
      }
      const ann = {
        id: `ann-${Date.now()}`,
        title: String(title).trim(),
        content: String(content).trim(),
        audience: audience || 'all',
        category: category || 'Administration',
        publishedToWebsite: Boolean(publishedToWebsite),
        approvedByName: req.sessionUser!.name,
        createdAt: new Date().toISOString(),
      };
      schoolRepository.mutate((draft) => {
        draft.announcements.unshift(ann);
        schoolRepository.appendAuditAndNotification(draft, {
          audit: {
            actorId: req.sessionUser!.id,
            actorName: req.sessionUser!.name,
            actorRole: req.sessionUser!.role,
            action: 'Published School Announcement',
            details: ann.title,
          },
          notification: {
            targetRoles: ['representer', 'adviser', 'dos', 'dod', 'teacher', 'parent', 'student', 'accountant', 'canteen', 'patron', 'matron'],
            title: ann.title,
            message: ann.content.slice(0, 120),
            category: 'system',
          },
        });
      });
      res.status(201).json({ announcement: ann });
    }
  );

  app.patch(
    '/api/announcements/:id',
    requireSession,
    requirePermission('manage_announcements_website'),
    (req: AuthenticatedRequest, res) => {
      const { title, content, audience, category, publishedToWebsite } = req.body ?? {};
      let updated: any = null;
      schoolRepository.mutate((draft) => {
        const ann = draft.announcements.find((a) => a.id === req.params.id);
        if (!ann) return;
        if (typeof title === 'string' && title.trim()) ann.title = title.trim();
        if (typeof content === 'string' && content.trim()) ann.content = content.trim();
        if (audience) ann.audience = audience;
        if (category) ann.category = category;
        if (typeof publishedToWebsite === 'boolean') ann.publishedToWebsite = publishedToWebsite;
        updated = ann;
      });
      if (!updated) {
        res.status(404).json({ error: 'Announcement not found.' });
        return;
      }
      res.json({ announcement: updated });
    }
  );

  app.delete(
    '/api/announcements/:id',
    requireSession,
    requirePermission('manage_announcements_website'),
    (req: AuthenticatedRequest, res) => {
      schoolRepository.mutate((draft) => {
        draft.announcements = draft.announcements.filter((a) => a.id !== req.params.id);
      });
      res.json({ ok: true });
    }
  );

  app.patch(
    '/api/website',
    requireSession,
    requirePermission('manage_announcements_website'),
    (req: AuthenticatedRequest, res) => {
      const body = req.body ?? {};
      const editableFields = [
        'schoolName',
        'locationLabel',
        'tagline',
        'aboutSummary',
        'historySummary',
        'leadershipNote',
        'admissionsInfo',
        'contactEmail',
        'contactPhone',
      ] as const;
      let updatedWebsite: any = null;
      schoolRepository.mutate((draft) => {
        for (const field of editableFields) {
          if (typeof body[field] === 'string' && body[field].trim()) {
            draft.website[field] = body[field].trim();
          }
        }
        updatedWebsite = draft.website;
        schoolRepository.appendAuditAndNotification(draft, {
          audit: {
            actorId: req.sessionUser!.id,
            actorName: req.sessionUser!.name,
            actorRole: req.sessionUser!.role,
            action: 'Updated Public School Website Content',
            details: `Updated public profile for ${draft.website.schoolName}`,
          },
        });
      });
      res.json({ website: updatedWebsite });
    }
  );

  app.post(
    '/api/website/gallery',
    requireSession,
    requirePermission('manage_announcements_website'),
    (req: AuthenticatedRequest, res) => {
      const { title, caption, trade, imageUrl } = req.body ?? {};
      if (!title?.trim() || !imageUrl?.trim()) {
        res.status(400).json({ error: 'Gallery title and image URL are required.' });
        return;
      }
      const safeUrl = String(imageUrl).trim();
      if (!safeUrl.startsWith('/api/files/') && !safeUrl.startsWith('/src/assets/')) {
        res.status(400).json({ error: 'Gallery photo must be uploaded through Garden Link storage.' });
        return;
      }
      const item = {
        id: `gal-${Date.now()}`,
        title: String(title).trim(),
        caption: String(caption || '').trim(),
        trade: (SCHOOL_TRADES.includes(trade) ? trade : 'Campus') as TradeName | 'Campus',
        imageUrl: safeUrl,
      };
      schoolRepository.mutate((draft) => {
        draft.website.galleryItems.unshift(item);
      });
      res.status(201).json({ item });
    }
  );

  app.delete(
    '/api/website/gallery/:id',
    requireSession,
    requirePermission('manage_announcements_website'),
    (req: AuthenticatedRequest, res) => {
      schoolRepository.mutate((draft) => {
        draft.website.galleryItems = draft.website.galleryItems.filter(
          (g) => g.id !== req.params.id
        );
      });
      res.json({ ok: true });
    }
  );

  app.get(
    '/api/system/backup',
    requireSession,
    requirePermission('manage_users'),
    (req: AuthenticatedRequest, res) => {
      const snapshot = schoolRepository.getSnapshot();
      schoolRepository.mutate((draft) => {
        schoolRepository.appendAuditAndNotification(draft, {
          audit: {
            actorId: req.sessionUser!.id,
            actorName: req.sessionUser!.name,
            actorRole: req.sessionUser!.role,
            action: 'Exported Sanitized System Backup',
            details: `${snapshot.students.length} students, ${snapshot.parents.length} parents, ${snapshot.marks.length} marks`,
          },
        });
      });
      res.setHeader('Content-Disposition', 'attachment; filename="garden-link-backup.json"');
      res.json(snapshot);
    }
  );

  app.patch('/api/notifications/read', requireSession, (req: AuthenticatedRequest, res) => {
    const userId = req.sessionUser!.id;
    schoolRepository.mutate((draft) => {
      for (const n of draft.notifications) {
        if (!n.isReadByIds.includes(userId)) n.isReadByIds.push(userId);
      }
    });
    res.json({ ok: true });
  });

  app.post(
    '/api/sms/send',
    requireSession,
    requirePermission('send_manual_sms'),
    async (req: AuthenticatedRequest, res) => {
      const { studentId, message } = req.body ?? {};
      if (!studentId || !message?.trim()) {
        res.status(400).json({ error: 'Student and SMS text are required.' });
        return;
      }
      const state = schoolRepository.getState();
      const stu = state.students.find((s) => s.id === studentId);
      const parent = stu ? state.parents.find((p) => p.id === stu.parentId) : undefined;
      if (!stu || !parent) {
        res.status(404).json({ error: 'Student or linked parent not found.' });
        return;
      }
      const smsLog = await dispatchAfricasTalkingSms({
        studentId: stu.id,
        parentId: parent.id,
        recipientPhone: parent.phoneNumber,
        recipientName: parent.fullName,
        eventType: 'manual_notice',
        message: String(message).trim(),
      });
      schoolRepository.mutate((draft) => {
        draft.smsLogs.unshift(smsLog);
      });
      res.status(201).json({ smsLog });
    }
  );

  app.get('/api/schema-sql', requireSession, (_req, res) => {
    try {
      const schemaPath = path.resolve(process.cwd(), 'supabase/schema.sql');
      res.type('text/plain').send(fs.readFileSync(schemaPath, 'utf8'));
    } catch {
      res.status(404).send('-- Schema file not found');
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Garden Link (Garden TVET TSS Ngoma) running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
