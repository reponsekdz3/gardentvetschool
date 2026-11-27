import { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { motion } from 'motion/react';
import {
  emailStep,
  forgotPassword,
  loginParentWithCredentials,
  loginWithEmail,
  resetPassword,
  switchRoleSession,
} from '../api/client';
import { getRoleDisplayName } from '../shared/schoolRules';
import { type SessionUser, type UserRole } from '../shared/types';

interface LoginPortalViewProps {
  onSuccess: (user: SessionUser) => Promise<void>;
  onBackToWebsite: () => void;
}

const ROLE_EMAIL_HINTS: Record<UserRole, string> = {
  representer: 'representer@gardentvet.rw',
  adviser: 'adviser@gardentvet.rw',
  dos: 'dos@gardentvet.rw',
  dod: 'dod@gardentvet.rw',
  teacher: 'teacher@gardentvet.rw',
  accountant: 'accountant@gardentvet.rw',
  canteen: 'canteen@gardentvet.rw',
  patron: 'patron@gardentvet.rw',
  matron: 'matron@gardentvet.rw',
  student: 'kevin.mugisha@student.gardentvet.rw',
  parent: 'grace.mukamana@parent.rw',
};

const ROLE_GROUPS: Array<{ label: string; roles: UserRole[] }> = [
  {
    label: 'School Executive & Academic Leadership',
    roles: ['representer', 'adviser', 'dos', 'dod', 'teacher'],
  },
  {
    label: 'Finance, Canteen & Student Care',
    roles: ['accountant', 'canteen', 'patron', 'matron'],
  },
  {
    label: 'Family & Student Portals',
    roles: ['parent', 'student'],
  },
];

export function LoginPortalView({ onSuccess, onBackToWebsite }: LoginPortalViewProps) {
  const [authTab, setAuthTab] = useState<'email' | 'parent_phone' | 'forgot'>('email');
  const [twoStepMode, setTwoStepMode] = useState(false);
  const [stepTwoEmailConfirmed, setStepTwoEmailConfirmed] = useState(false);

  const [email, setEmail] = useState('representer@gardentvet.rw');
  const [password, setPassword] = useState('garden2026');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  const [parentPhone, setParentPhone] = useState('+250788310442');
  const [parentPasscode, setParentPasscode] = useState('garden2026');

  const [forgotEmail, setForgotEmail] = useState('');
  const [resetTokenInput, setResetTokenInput] = useState('');
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [recoveryNotice, setRecoveryNotice] = useState<string | null>(null);
  const [previewToken, setPreviewToken] = useState<string | null>(null);

  const [busy, setBusy] = useState(false);
  const [busyRole, setBusyRole] = useState<UserRole | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleEmailContinueOrLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (twoStepMode && !stepTwoEmailConfirmed) {
        await emailStep(email);
        setStepTwoEmailConfirmed(true);
        return;
      }
      const { user } = await loginWithEmail({ email, password });
      await onSuccess(user);
    } catch (err: any) {
      setError(err.message || 'Sign-in failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleParentPhoneLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const { user } = await loginParentWithCredentials({
        phoneNumber: parentPhone,
        passcode: parentPasscode,
      });
      await onSuccess(user);
    } catch (err: any) {
      setError(err.message || 'Parent login failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setRecoveryNotice(null);
    setBusy(true);
    try {
      const res = await forgotPassword(forgotEmail);
      setRecoveryNotice(res.message);
      if (res.previewResetToken) {
        setPreviewToken(res.previewResetToken);
        setResetTokenInput(res.previewResetToken);
      }
    } catch (err: any) {
      setError(err.message || 'Recovery request failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await resetPassword({
        token: resetTokenInput,
        newPassword: newPasswordInput,
      });
      setRecoveryNotice(res.message);
      setAuthTab('email');
      setEmail(forgotEmail);
      setPassword(newPasswordInput);
      setPreviewToken(null);
    } catch (err: any) {
      setError(err.message || 'Could not reset password.');
    } finally {
      setBusy(false);
    }
  };

  const handleQuickRole = async (role: UserRole) => {
    setError(null);
    setBusyRole(role);
    try {
      const { user } = await switchRoleSession({ role });
      await onSuccess(user);
    } catch (err: any) {
      setError(err.message || `Could not open ${role} workspace.`);
    } finally {
      setBusyRole(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#f7f9f6] text-green-950 flex flex-col">
      <header className="bg-white border-b border-green-900/12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
          <div className="flex items-center gap-2.5 text-sm sm:text-base font-extrabold text-green-950 whitespace-nowrap">
            <span className="w-8 h-8 rounded-lg bg-green-900 text-yellow-400 flex items-center justify-center text-xs font-extrabold">
              GL
            </span>
            <span>Garden Link V1</span>
          </div>

          <button
            type="button"
            onClick={onBackToWebsite}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-xl border border-green-900/15 bg-white hover:bg-yellow-50 text-xs font-bold text-green-950 cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to School Website
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10 w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Email-First Sign In Card */}
        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-5 rounded-2xl border border-green-900/12 bg-white p-6 sm:p-7 space-y-5"
        >
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-green-800">
              Garden TVET TSS · Ngoma District
            </p>
            <h1 className="text-xl sm:text-2xl font-extrabold text-green-950">
              Sign In to Garden Link
            </h1>
            <p className="text-xs text-stone-600">
              Use your registered email or parent phone credentials. Demo password:{' '}
              <span className="font-mono font-bold text-green-900">garden2026</span>
            </p>
          </div>

          {/* Auth Mode Tabs */}
          <div className="grid grid-cols-3 gap-1 bg-[#f7f9f6] border border-green-900/10 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setAuthTab('email');
                setError(null);
              }}
              className={`py-2 px-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                authTab === 'email' ? 'bg-green-900 text-yellow-300' : 'text-stone-700'
              }`}
            >
              Email Login
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthTab('parent_phone');
                setError(null);
              }}
              className={`py-2 px-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                authTab === 'parent_phone' ? 'bg-green-900 text-yellow-300' : 'text-stone-700'
              }`}
            >
              Parent Phone
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthTab('forgot');
                setError(null);
              }}
              className={`py-2 px-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                authTab === 'forgot' ? 'bg-green-900 text-yellow-300' : 'text-stone-700'
              }`}
            >
              Reset Password
            </button>
          </div>

          {authTab === 'email' && (
            <form onSubmit={handleEmailContinueOrLogin} className="space-y-4">
              <div className="flex items-center justify-between text-xs">
                <label className="inline-flex items-center gap-2 font-medium text-stone-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={twoStepMode}
                    onChange={(e) => {
                      setTwoStepMode(e.target.checked);
                      setStepTwoEmailConfirmed(false);
                    }}
                    className="rounded border-stone-300 text-green-900"
                  />
                  Use &quot;Continue with email&quot; 2-step flow
                </label>
                {stepTwoEmailConfirmed && (
                  <button
                    type="button"
                    onClick={() => setStepTwoEmailConfirmed(false)}
                    className="text-green-800 font-bold underline cursor-pointer"
                  >
                    Change email
                  </button>
                )}
              </div>

              <label className="block text-xs font-bold text-green-950">
                Email Address
                <div className="relative mt-1">
                  <Mail className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    disabled={twoStepMode && stepTwoEmailConfirmed}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@gardentvet.rw"
                    className="w-full pl-9 pr-3 py-2.5 min-h-[44px] rounded-xl border border-stone-300 bg-[#f7f9f6] focus:bg-white text-sm"
                  />
                </div>
              </label>

              {(!twoStepMode || stepTwoEmailConfirmed) && (
                <label className="block text-xs font-bold text-green-950">
                  Password
                  <div className="relative mt-1">
                    <Lock className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full pl-9 pr-11 py-2.5 min-h-[44px] rounded-xl border border-stone-300 bg-[#f7f9f6] focus:bg-white text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-stone-500 hover:text-green-950 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </label>
              )}

              <div className="flex items-center justify-between text-xs">
                <label className="inline-flex items-center gap-2 text-stone-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded border-stone-300 text-green-900"
                  />
                  Remember me
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setForgotEmail(email);
                    setAuthTab('forgot');
                  }}
                  className="font-bold text-green-900 hover:underline cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 min-h-[46px] rounded-xl bg-yellow-400 hover:bg-yellow-300 disabled:opacity-50 text-green-950 text-sm font-extrabold cursor-pointer transition-colors"
              >
                {busy
                  ? 'Signing in...'
                  : twoStepMode && !stepTwoEmailConfirmed
                  ? 'Continue with email'
                  : 'Sign In to Garden Link'}
              </button>
            </form>
          )}

          {authTab === 'parent_phone' && (
            <form onSubmit={handleParentPhoneLogin} className="space-y-4">
              <p className="text-xs text-stone-600">
                Parents can sign in using either their linked email or registered Rwanda phone number + portal passcode.
              </p>
              <label className="block text-xs font-bold text-green-950">
                Registered Parent Phone
                <div className="relative mt-1">
                  <Phone className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    required
                    value={parentPhone}
                    onChange={(e) => setParentPhone(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 min-h-[44px] rounded-xl border border-stone-300 bg-[#f7f9f6] text-sm font-mono"
                  />
                </div>
              </label>
              <label className="block text-xs font-bold text-green-950">
                Parent Passcode
                <input
                  type="password"
                  required
                  value={parentPasscode}
                  onChange={(e) => setParentPasscode(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 min-h-[44px] rounded-xl border border-stone-300 bg-[#f7f9f6] text-sm"
                />
              </label>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 min-h-[46px] rounded-xl bg-green-900 hover:bg-green-800 text-yellow-300 text-sm font-extrabold cursor-pointer transition-colors"
              >
                {busy ? 'Verifying...' : 'Sign In as Parent'}
              </button>
            </form>
          )}

          {authTab === 'forgot' && (
            <div className="space-y-4">
              <form onSubmit={handleRequestReset} className="space-y-3">
                <label className="block text-xs font-bold text-green-950">
                  Account Email for Recovery
                  <input
                    type="email"
                    required
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    placeholder="user@gardentvet.rw"
                    className="mt-1 w-full px-3 py-2.5 min-h-[44px] rounded-xl border border-stone-300 bg-[#f7f9f6] text-sm"
                  />
                </label>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 min-h-[44px] rounded-xl bg-green-900 text-yellow-300 text-xs font-extrabold cursor-pointer"
                >
                  Request Single-Use Reset Token
                </button>
              </form>

              {recoveryNotice && (
                <div className="rounded-xl bg-yellow-50 border border-yellow-300 p-3 text-xs text-green-950 space-y-1">
                  <p className="font-semibold">{recoveryNotice}</p>
                  {previewToken && (
                    <p className="font-mono text-[11px] bg-white px-2 py-1 rounded border border-yellow-200">
                      Preview Reset Token: <strong>{previewToken}</strong>
                    </p>
                  )}
                </div>
              )}

              <form onSubmit={handleConfirmReset} className="space-y-3 pt-2 border-t border-stone-100">
                <label className="block text-xs font-bold text-green-950">
                  One-Time Reset Token
                  <input
                    type="text"
                    required
                    value={resetTokenInput}
                    onChange={(e) => setResetTokenInput(e.target.value)}
                    placeholder="RST-..."
                    className="mt-1 w-full px-3 py-2 min-h-[42px] rounded-xl border border-stone-300 bg-[#f7f9f6] text-xs font-mono"
                  />
                </label>
                <label className="block text-xs font-bold text-green-950">
                  New Password (min 6 characters)
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPasswordInput}
                    onChange={(e) => setNewPasswordInput(e.target.value)}
                    className="mt-1 w-full px-3 py-2 min-h-[42px] rounded-xl border border-stone-300 bg-[#f7f9f6] text-sm"
                  />
                </label>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 min-h-[44px] rounded-xl bg-yellow-400 hover:bg-yellow-300 text-green-950 text-xs font-extrabold cursor-pointer"
                >
                  Update Password
                </button>
              </form>
            </div>
          )}

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-semibold text-red-700">
              {error}
            </div>
          )}
        </motion.section>

        {/* Right: Categorized 11-Role Garden Link Quick Workspace Directory */}
        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, delay: 0.04, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-7 rounded-2xl border border-green-900/12 bg-white p-6 sm:p-7 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-stone-100">
            <div>
              <h2 className="text-lg font-extrabold text-green-950">
                11 Official Garden Link Role Workspaces
              </h2>
              <p className="text-xs text-stone-600 mt-0.5">
                Launch any isolated role workspace directly, or populate its credentials into the sign-in form.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-green-900">
              <ShieldCheck className="w-4 h-4 text-green-700" />
              Strict RBAC Enforced
            </span>
          </div>

          <div className="space-y-5">
            {ROLE_GROUPS.map((group) => (
              <div key={group.label} className="space-y-2.5">
                <p className="text-xs font-bold text-green-800">{group.label}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {group.roles.map((role) => (
                    <div
                      key={role}
                      className="rounded-xl border border-green-900/12 bg-[#f7f9f6] hover:bg-yellow-50/60 p-3 flex items-center justify-between gap-3 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-[13px] font-extrabold text-green-950 truncate">
                          {getRoleDisplayName(role)}
                        </p>
                        <p className="text-[11px] font-mono text-stone-600 truncate">
                          {ROLE_EMAIL_HINTS[role]}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setAuthTab('email');
                            setEmail(ROLE_EMAIL_HINTS[role]);
                            setPassword('garden2026');
                          }}
                          title="Fill email login form"
                          aria-label={`Fill email for ${getRoleDisplayName(role)}`}
                          className="p-2 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 cursor-pointer"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={busyRole === role}
                          onClick={() => handleQuickRole(role)}
                          aria-label={`Open ${getRoleDisplayName(role)}`}
                          className="px-3 py-1.5 min-h-[34px] rounded-lg bg-green-900 hover:bg-green-800 disabled:opacity-50 text-yellow-300 text-xs font-bold whitespace-nowrap cursor-pointer transition-colors"
                        >
                          {busyRole === role ? 'Opening...' : 'Open'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-stone-100 flex items-center gap-2 text-xs text-stone-600">
            <CheckCircle2 className="w-4 h-4 text-green-700 shrink-0" />
            <span>
              All role sessions carry isolated Bearer tokens and server-verified permissions.
            </span>
          </div>
        </motion.section>
      </main>
    </div>
  );
}
