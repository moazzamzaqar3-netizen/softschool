import React, { useRef, useState } from 'react';
import { Eye, EyeOff, Lock, ShieldCheck, Upload, UserPlus } from 'lucide-react';
import { SchoolDatabase, SchoolSettings } from '../types/school';
import { decryptDatabaseBackup, isEncryptedEnvelope } from '../utils/cryptoBackup';
import { normalizeImportedDatabase } from '../utils/schoolLogic';
import { DEFAULT_SETTINGS } from '../data/seedData';
import { SchoolLogo } from './SchoolLogo';

interface LoginScreenProps {
  settings: SchoolSettings;
  hasExistingData: boolean;
  onLoginSuccess: () => void;
  onCompleteFreshSetup: (adminEmail: string, adminPassword: string) => void;
  onRestoreBackupFromLogin: (nextDb: SchoolDatabase) => void;
}

type AuthMode = 'login' | 'fresh';

export const LoginScreen: React.FC<LoginScreenProps> = ({
  settings,
  hasExistingData,
  onLoginSuccess,
  onCompleteFreshSetup,
  onRestoreBackupFromLogin,
}) => {
  const needsFirstSetup = !settings.setupCompleted || !settings.adminPassword;
  const [mode, setMode] = useState<AuthMode>(needsFirstSetup ? 'fresh' : 'login');

  const [email, setEmail] = useState(settings.adminEmail || 'principal@hnmpublicschool.in');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  // Encrypted restore dialog
  const [pendingEnvelope, setPendingEnvelope] = useState<unknown>(null);
  const [decryptPass, setDecryptPass] = useState('');
  const [decryptError, setDecryptError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Enter both Principal Login ID and password.');
      return;
    }
    if (
      email.trim().toLowerCase() === settings.adminEmail.trim().toLowerCase() &&
      password === settings.adminPassword
    ) {
      onLoginSuccess();
    } else {
      setError('Incorrect Principal credentials. Check your ID or password.');
    }
  };

  const handleFreshSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !email.includes('@')) {
      setError('Enter a valid Principal Login ID (email format).');
      return;
    }
    if (password.length < 4) {
      setError('Create a password of at least 4 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match. Re-enter carefully.');
      return;
    }
    onCompleteFreshSetup(email.trim(), password);
  };

  const handleBackupFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (isEncryptedEnvelope(parsed)) {
          setPendingEnvelope(parsed);
          setDecryptPass('');
          setDecryptError('');
          return;
        }
        if (!parsed.settings || !Array.isArray(parsed.students) || !Array.isArray(parsed.staff)) {
          throw new Error('Invalid format');
        }
        const normalized = normalizeImportedDatabase(parsed as SchoolDatabase, DEFAULT_SETTINGS);
        onRestoreBackupFromLogin(normalized);
      } catch {
        setError('Could not read backup file. Choose a valid HNM .json or encrypted .hnmenc backup.');
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.readAsText(file);
  };

  const handleDecryptAndRestore = async (e: React.FormEvent) => {
    e.preventDefault();
    setDecryptError('');
    try {
      const decrypted = await decryptDatabaseBackup(
        pendingEnvelope as Parameters<typeof decryptDatabaseBackup>[0],
        decryptPass
      );
      const normalized = normalizeImportedDatabase(decrypted, DEFAULT_SETTINGS);
      setPendingEnvelope(null);
      onRestoreBackupFromLogin(normalized);
    } catch (err) {
      setDecryptError(err instanceof Error ? err.message : 'Incorrect passphrase.');
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-slate-50 dark:bg-slate-950">
      {/* Left Institutional Panel */}
      <div className="lg:col-span-5 bg-[#5F0F1C] text-white p-8 sm:p-12 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-3.5">
            <div className="bg-white rounded-full p-1">
              <SchoolLogo
                customLogoDataUrl={settings.customLogoDataUrl}
                schoolName={settings.schoolShortName}
                size="md"
              />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold tracking-wide uppercase leading-snug">
                {settings.schoolShortName}
              </p>
              <p className="text-[11px] text-rose-100">
                Affi. No.: {settings.affiliationNo} · UDISE: {settings.udiseCode}
              </p>
            </div>
          </div>

          <div className="mt-10 lg:mt-16">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight uppercase leading-tight">
              {settings.schoolName}
            </h1>
            <p className="mt-3 text-sm text-rose-100 leading-relaxed max-w-md">
              Private office portal for admissions, school fee ledger, duplicate UPI QR receipts, staff payroll, CBSE report cards, Document Studio, and 1-click WhatsApp communication.
            </p>
          </div>
        </div>

        <div className="mt-10 pt-5 border-t border-white/20 text-xs text-rose-100 space-y-1">
          <p className="font-semibold text-white">
            Principal: {settings.principalName} · Manager: {settings.managerName}
          </p>
          <p className="uppercase">{settings.address}</p>
          <p>Session {settings.academicSession} ({settings.sessionStartMonth} – {settings.sessionEndMonth})</p>
        </div>
      </div>

      {/* Right Auth / Onboarding Panel */}
      <div className="lg:col-span-7 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 space-y-5">
          {/* Mode Switcher */}
          <div
            className="grid grid-cols-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg"
            role="tablist"
            aria-label="Account mode"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              disabled={needsFirstSetup}
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`px-3 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                mode === 'login'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Principal Login
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'fresh'}
              onClick={() => {
                setMode('fresh');
                setError('');
              }}
              className={`px-3 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                mode === 'fresh'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Fresh Setup
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs font-semibold text-[#7F1D1D] dark:text-rose-400">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            <span>Private Browser-Local School Office</span>
          </div>

          {mode === 'login' ? (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                  Unlock School Portal
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Enter your private Principal password to open records.
                </p>
              </div>

              <div>
                <label htmlFor="login-email" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Principal Login ID
                </label>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label htmlFor="login-pass" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="login-pass"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your private password"
                    className="w-full pl-3.5 pr-10 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <div role="alert" className="px-3.5 py-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs font-medium text-red-700 dark:text-red-400">
                  {error}
                </div>
              )}

              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#7F1D1D] hover:bg-[#5F0F1C] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                <Lock className="w-4 h-4" aria-hidden="true" />
                <span>Sign In as Principal</span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleFreshSubmit} className="space-y-4">
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                  First-Time Principal Setup
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Create your private Login ID &amp; password. All official HNM school details, codes, fee rules, and subject structure are ready with a completely empty ledger for your real records.
                  {hasExistingData && (
                    <span className="block mt-1 text-amber-700 dark:text-amber-400 font-medium">
                      Note: Completing Fresh Setup clears existing browser records unless backed up first.
                    </span>
                  )}
                </p>
              </div>

              <div>
                <label htmlFor="fresh-email" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  New Principal Login ID
                </label>
                <input
                  id="fresh-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label htmlFor="fresh-pass" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Create Private Password
                </label>
                <input
                  id="fresh-pass"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 4 characters"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label htmlFor="fresh-confirm" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Confirm Password
                </label>
                <input
                  id="fresh-confirm"
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>

              {error && (
                <div role="alert" className="px-3.5 py-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs font-medium text-red-700 dark:text-red-400">
                  {error}
                </div>
              )}

              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#7F1D1D] hover:bg-[#5F0F1C] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                <UserPlus className="w-4 h-4" aria-hidden="true" />
                <span>Create Private Account &amp; Start Fresh</span>
              </button>
            </form>
          )}

          {/* Restore Backup right from Login screen (for 2nd device setup) */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json,.hnmenc"
              onChange={handleBackupFile}
              className="hidden"
              aria-label="Restore school backup copy"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Restore from Backup Copy (.json / .hnmenc)</span>
            </button>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              Records stay privately inside this browser using high-capacity IndexedDB storage (no cloud registration required). Download regular backups in Backup Vault.
            </p>
          </div>
        </div>
      </div>

      {/* Encrypted Backup Passphrase Modal */}
      {pendingEnvelope !== null && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="decrypt-login-title"
        >
          <form
            onSubmit={handleDecryptAndRestore}
            className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
          >
            <h2 id="decrypt-login-title" className="text-base font-bold text-slate-900 dark:text-slate-100">
              Unlock Encrypted Backup
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Enter the passphrase used when this AES-256 encrypted backup was created.
            </p>
            <input
              type="password"
              value={decryptPass}
              onChange={(e) => setDecryptPass(e.target.value)}
              placeholder="Backup passphrase"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
            {decryptError && (
              <p role="alert" className="text-xs text-red-600 dark:text-red-400 font-medium">
                {decryptError}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingEnvelope(null)}
                className="px-3.5 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#7F1D1D] text-white cursor-pointer"
              >
                Decrypt &amp; Restore
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
