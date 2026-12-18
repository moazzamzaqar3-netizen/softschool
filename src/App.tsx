import React, { useEffect, useState } from 'react';
import {
  Award,
  DatabaseBackup,
  FileEdit,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircle,
  Moon,
  Printer,
  Settings,
  Stethoscope,
  Sun,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { BackupVaultView } from './components/BackupVaultView';
import { DashboardView } from './components/DashboardView';
import { DocumentStudioView } from './components/DocumentStudioView';
import { ExamsView } from './components/ExamsView';
import { FeesView } from './components/FeesView';
import { LoginScreen } from './components/LoginScreen';
import { MaintenanceView } from './components/MaintenanceView';
import { SchoolLogo } from './components/SchoolLogo';
import { SettingsView } from './components/SettingsView';
import { SplashScreen } from './components/SplashScreen';
import { StaffView } from './components/StaffView';
import { StudentsView } from './components/StudentsView';
import { WhatsAppHubView } from './components/WhatsAppHubView';
import { createFreshOnboardingDatabase, DEFAULT_SETTINGS } from './data/seedData';
import {
  ExamRecord,
  FeeReceipt,
  NavSection,
  SchoolDatabase,
  SchoolNotice,
  SchoolSettings,
  StaffMember,
  Student,
  StudioDocument,
} from './types/school';
import { normalizeImportedDatabase } from './utils/schoolLogic';
import {
  loadDatabaseFromIndexedDb,
  loadLegacyLocalStorageDatabase,
  saveDatabaseToIndexedDb,
} from './utils/storage';

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'students', label: 'Students & Docs', icon: Users },
  { id: 'fees', label: 'Fees & Receipts', icon: IndianRupee },
  { id: 'staff', label: 'Staff & Payroll', icon: UserCheck },
  { id: 'exams', label: 'Exams & Report Cards', icon: Award },
  { id: 'studio', label: 'Document Studio', icon: FileEdit },
  { id: 'whatsapp', label: 'WhatsApp Desk', icon: MessageCircle },
  { id: 'backup', label: 'Backup Vault', icon: DatabaseBackup },
  { id: 'maintenance', label: 'System Health', icon: Stethoscope },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function App() {
  const [database, setDatabase] = useState<SchoolDatabase | null>(null);
  const [loadingDb, setLoadingDb] = useState(true);
  const [showSplash, setShowSplash] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Quick cross-module deep links
  const [classFilterForStudents, setClassFilterForStudents] = useState<string>('All');
  const [autoOpenNewStudent, setAutoOpenNewStudent] = useState(false);
  const [autoOpenCollectFee, setAutoOpenCollectFee] = useState(false);

  // Load IndexedDB with seamless legacy localStorage migration
  useEffect(() => {
    let active = true;
    const hydrate = async () => {
      const fromIdb = await loadDatabaseFromIndexedDb();
      if (!active) return;
      if (fromIdb) {
        const normalized = normalizeImportedDatabase(fromIdb, DEFAULT_SETTINGS);
        setDatabase(normalized);
        setShowSplash(normalized.settings.showSplashOnLaunch);
        setLoadingDb(false);
        return;
      }

      const legacy = loadLegacyLocalStorageDatabase();
      if (legacy) {
        const migrated = normalizeImportedDatabase(
          legacy as Partial<SchoolDatabase>,
          DEFAULT_SETTINGS
        );
        setDatabase(migrated);
        await saveDatabaseToIndexedDb(migrated);
        setShowSplash(migrated.settings.showSplashOnLaunch);
        setLoadingDb(false);
        return;
      }

      const fresh = createFreshOnboardingDatabase();
      setDatabase(fresh);
      await saveDatabaseToIndexedDb(fresh);
      setShowSplash(fresh.settings.showSplashOnLaunch);
      setLoadingDb(false);
    };
    void hydrate();
    return () => {
      active = false;
    };
  }, []);

  // Persist every change to IndexedDB
  useEffect(() => {
    if (!database) return;
    void saveDatabaseToIndexedDb(database);
  }, [database]);

  // Apply light/dark mode on root element
  useEffect(() => {
    if (!database) return;
    const root = document.documentElement;
    if (database.settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [database?.settings.theme]);

  if (loadingDb || !database) {
    return (
      <div className="min-h-screen bg-[#5F0F1C] flex items-center justify-center text-white font-semibold">
        Loading HNM Public School Pro...
      </div>
    );
  }

  const { settings } = database;

  if (showSplash) {
    return (
      <SplashScreen
        settings={settings}
        onComplete={() => setShowSplash(false)}
      />
    );
  }

  const updateDatabase = (updater: (prev: SchoolDatabase) => SchoolDatabase) => {
    setDatabase((prev) => (prev ? updater(prev) : prev));
  };

  const handleCompleteFreshSetup = (email: string, password: string) => {
    updateDatabase(() => ({
      schemaVersion: 2,
      settings: {
        ...DEFAULT_SETTINGS,
        adminEmail: email,
        adminPassword: password,
        setupCompleted: true,
        feeMonthsElapsed: 1,
        theme: settings.theme,
      },
      students: [],
      receipts: [],
      staff: [],
      exams: [],
      studioDocs: database.studioDocs,
      notices: [],
    }));
    setIsAuthenticated(true);
    setActiveSection('dashboard');
  };

  const handleRestoreBackupFromLogin = (nextDb: SchoolDatabase) => {
    setDatabase(nextDb);
    setIsAuthenticated(true);
    setActiveSection('dashboard');
  };

  if (!isAuthenticated) {
    return (
      <LoginScreen
        settings={settings}
        hasExistingData={
          database.students.length > 0 ||
          database.receipts.length > 0 ||
          database.staff.length > 0
        }
        onLoginSuccess={() => setIsAuthenticated(true)}
        onCompleteFreshSetup={handleCompleteFreshSetup}
        onRestoreBackupFromLogin={handleRestoreBackupFromLogin}
      />
    );
  }

  // Handlers
  const handleUpdateSettings = (nextSettings: SchoolSettings) => {
    updateDatabase((prev) => ({ ...prev, settings: nextSettings }));
  };

  const handleAddStudent = (student: Student) => {
    updateDatabase((prev) => ({ ...prev, students: [student, ...prev.students] }));
  };

  const handleBulkAddStudents = (imported: Student[]) => {
    updateDatabase((prev) => ({ ...prev, students: [...imported, ...prev.students] }));
  };

  const handleUpdateStudent = (student: Student) => {
    updateDatabase((prev) => ({
      ...prev,
      students: prev.students.map((s) => (s.id === student.id ? student : s)),
    }));
  };

  const handleDeleteStudent = (studentId: string) => {
    updateDatabase((prev) => ({
      ...prev,
      students: prev.students.filter((s) => s.id !== studentId),
      receipts: prev.receipts.filter((r) => r.studentId !== studentId),
      exams: prev.exams.filter((e) => e.studentId !== studentId),
    }));
  };

  const handleAddReceipt = (receipt: FeeReceipt) => {
    updateDatabase((prev) => ({ ...prev, receipts: [receipt, ...prev.receipts] }));
  };

  const handleDeleteReceipt = (receiptId: string) => {
    updateDatabase((prev) => ({
      ...prev,
      receipts: prev.receipts.filter((r) => r.id !== receiptId),
    }));
  };

  const handleAddStaff = (member: StaffMember) => {
    updateDatabase((prev) => ({ ...prev, staff: [member, ...prev.staff] }));
  };

  const handleUpdateStaff = (member: StaffMember) => {
    updateDatabase((prev) => ({
      ...prev,
      staff: prev.staff.map((m) => (m.id === member.id ? member : m)),
    }));
  };

  const handleDeleteStaff = (staffId: string) => {
    updateDatabase((prev) => ({
      ...prev,
      staff: prev.staff.filter((m) => m.id !== staffId),
    }));
  };

  const handleSaveExamRecord = (record: ExamRecord) => {
    updateDatabase((prev) => {
      const idx = prev.exams.findIndex(
        (e) =>
          e.studentId === record.studentId &&
          e.term === record.term &&
          e.className === record.className
      );
      if (idx === -1) return { ...prev, exams: [...prev.exams, record] };
      const copy = [...prev.exams];
      copy[idx] = record;
      return { ...prev, exams: copy };
    });
  };

  const handleBulkSaveExamRecords = (records: ExamRecord[]) => {
    updateDatabase((prev) => {
      const copy = [...prev.exams];
      for (const record of records) {
        const idx = copy.findIndex(
          (e) =>
            e.studentId === record.studentId &&
            e.term === record.term &&
            e.className === record.className
        );
        if (idx === -1) copy.push(record);
        else copy[idx] = record;
      }
      return { ...prev, exams: copy };
    });
  };

  const handleSaveStudioDoc = (doc: StudioDocument) => {
    updateDatabase((prev) => {
      const exists = prev.studioDocs.some((d) => d.id === doc.id);
      return {
        ...prev,
        studioDocs: exists
          ? prev.studioDocs.map((d) => (d.id === doc.id ? doc : d))
          : [doc, ...prev.studioDocs],
      };
    });
  };

  const handleDeleteStudioDoc = (docId: string) => {
    updateDatabase((prev) => ({
      ...prev,
      studioDocs: prev.studioDocs.filter((d) => d.id !== docId),
    }));
  };

  const handleAddNotice = (notice: SchoolNotice) => {
    updateDatabase((prev) => ({ ...prev, notices: [notice, ...prev.notices] }));
  };

  const handleDeleteNotice = (noticeId: string) => {
    updateDatabase((prev) => ({
      ...prev,
      notices: prev.notices.filter((n) => n.id !== noticeId),
    }));
  };

  const handleQuickAction = (action: 'new-admission' | 'collect-fee' | 'new-doc' | 'whatsapp') => {
    if (action === 'new-admission') {
      setClassFilterForStudents('All');
      setAutoOpenNewStudent(true);
      setActiveSection('students');
    } else if (action === 'collect-fee') {
      setAutoOpenCollectFee(true);
      setActiveSection('fees');
    } else if (action === 'new-doc') {
      setActiveSection('studio');
    } else {
      setActiveSection('whatsapp');
    }
  };

  const navigateTo = (section: NavSection) => {
    setActiveSection(section);
    setMobileMenuOpen(false);
  };

  const currentNavLabel = NAV_ITEMS.find((n) => n.id === activeSection)?.label ?? 'Dashboard';

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 no-print">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-3">
          <SchoolLogo
            customLogoDataUrl={settings.customLogoDataUrl}
            schoolName={settings.schoolShortName}
            size="sm"
          />
          <div className="min-w-0">
            <h1 className="text-sm font-extrabold text-[#7F1D1D] dark:text-rose-400 truncate uppercase leading-tight">
              {settings.schoolShortName}
            </h1>
            <p className="text-[11px] font-mono text-slate-500 truncate">
              Session {settings.academicSession}
            </p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition cursor-pointer ${
                  active
                    ? 'bg-[#7F1D1D] text-white shadow-xs'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <div className="px-2 text-[10px] font-mono text-slate-500 truncate">
            UDISE: {settings.udiseCode}
          </div>
          <button
            type="button"
            onClick={() => setIsAuthenticated(false)}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Lock &amp; Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print" role="dialog" aria-modal="true" aria-label="Navigation Menu">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white dark:bg-slate-900 h-full flex flex-col shadow-2xl">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5 min-w-0">
                <SchoolLogo
                  customLogoDataUrl={settings.customLogoDataUrl}
                  schoolName={settings.schoolShortName}
                  size="sm"
                />
                <span className="font-bold text-sm text-[#7F1D1D] dark:text-rose-400 truncate">
                  {settings.schoolShortName}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateTo(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium cursor-pointer ${
                      active
                        ? 'bg-[#7F1D1D] text-white'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setIsAuthenticated(false);
                }}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Lock &amp; Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-14 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-4 lg:px-6 flex items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-1.5 -ml-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="font-bold text-sm sm:text-base text-slate-900 dark:text-white truncate">
              {currentNavLabel}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                handleUpdateSettings({
                  ...settings,
                  printerMode: settings.printerMode === 'bw' ? 'color' : 'bw',
                })
              }
              title="Toggle B&W Ink-Saver / Full-Color Printer Mode"
              className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold border transition cursor-pointer ${
                settings.printerMode === 'bw'
                  ? 'border-slate-800 bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-white dark:border-slate-500'
                  : 'border-[#7F1D1D]/40 bg-[#7F1D1D]/5 text-[#7F1D1D] dark:text-rose-300'
              }`}
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{settings.printerMode === 'bw' ? 'B&W Print' : 'Color Print'}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                handleUpdateSettings({
                  ...settings,
                  theme: settings.theme === 'dark' ? 'light' : 'dark',
                })
              }
              aria-label="Toggle color theme"
              className="p-2 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {settings.theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-slate-600" />
              )}
            </button>
          </div>
        </header>

        {/* Active View */}
        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          {activeSection === 'dashboard' && (
            <DashboardView
              settings={settings}
              students={database.students}
              staff={database.staff}
              receipts={database.receipts}
              onNavigate={navigateTo}
              onQuickAction={handleQuickAction}
              onSelectClassFilter={(cls) => {
                setClassFilterForStudents(cls);
                setActiveSection('students');
              }}
            />
          )}

          {activeSection === 'students' && (
            <StudentsView
              settings={settings}
              students={database.students}
              receipts={database.receipts}
              initialClassFilter={classFilterForStudents}
              autoOpenNewModal={autoOpenNewStudent}
              onAutoOpenConsumed={() => setAutoOpenNewStudent(false)}
              onAddStudent={handleAddStudent}
              onBulkAddStudents={handleBulkAddStudents}
              onUpdateStudent={handleUpdateStudent}
              onDeleteStudent={handleDeleteStudent}
            />
          )}

          {activeSection === 'fees' && (
            <FeesView
              settings={settings}
              students={database.students}
              receipts={database.receipts}
              autoOpenCollectModal={autoOpenCollectFee}
              onAutoOpenConsumed={() => setAutoOpenCollectFee(false)}
              onAddReceipt={handleAddReceipt}
              onDeleteReceipt={handleDeleteReceipt}
              onUpdateSettings={handleUpdateSettings}
            />
          )}

          {activeSection === 'staff' && (
            <StaffView
              settings={settings}
              staff={database.staff}
              onAddStaff={handleAddStaff}
              onUpdateStaff={handleUpdateStaff}
              onDeleteStaff={handleDeleteStaff}
            />
          )}

          {activeSection === 'exams' && (
            <ExamsView
              settings={settings}
              students={database.students}
              exams={database.exams}
              onSaveExamRecord={handleSaveExamRecord}
              onBulkSaveExamRecords={handleBulkSaveExamRecords}
            />
          )}

          {activeSection === 'studio' && (
            <DocumentStudioView
              settings={settings}
              studioDocs={database.studioDocs}
              onSaveStudioDoc={handleSaveStudioDoc}
              onDeleteStudioDoc={handleDeleteStudioDoc}
            />
          )}

          {activeSection === 'whatsapp' && (
            <WhatsAppHubView
              settings={settings}
              students={database.students}
              receipts={database.receipts}
              notices={database.notices}
              onAddNotice={handleAddNotice}
              onDeleteNotice={handleDeleteNotice}
            />
          )}

          {activeSection === 'backup' && (
            <BackupVaultView
              database={database}
              onReplaceDatabase={(nextDb) => setDatabase(nextDb)}
              onMarkBackupSaved={() =>
                handleUpdateSettings({
                  ...settings,
                  lastBackupAt: new Date().toISOString(),
                })
              }
            />
          )}

          {activeSection === 'maintenance' && (
            <MaintenanceView
              database={database}
              onReplaceDatabase={(nextDb) => setDatabase(nextDb)}
              onUpdateLastHealthCheck={(iso) =>
                handleUpdateSettings({
                  ...settings,
                  lastHealthCheckAt: iso,
                })
              }
            />
          )}

          {activeSection === 'settings' && (
            <SettingsView settings={settings} onUpdateSettings={handleUpdateSettings} />
          )}
        </main>
      </div>
    </div>
  );
}

export default App;
