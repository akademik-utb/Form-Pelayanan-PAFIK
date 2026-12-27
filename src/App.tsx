import { useState, useEffect, useCallback, useMemo } from 'react';
import { User } from 'firebase/auth';
import {
  AlertCircle,
  CalendarRange,
  CheckCircle2,
  ClipboardEdit,
  FileSpreadsheet,
  GraduationCap,
  Home,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  Plus,
  RefreshCw,
  TableProperties,
  X,
} from 'lucide-react';
import {
  clearAccessToken,
  googleSignIn,
  initAuth,
  logout,
} from './lib/firebaseAuth';
import {
  appendNote,
  appendServiceRecord,
  appendTask,
  deleteNote,
  deleteServiceRecord,
  deleteTask,
  ensureNotesSheet,
  ensureTasksSheet,
  fetchNotes,
  fetchServiceRecords,
  fetchTasks,
  FIXED_SPREADSHEET_ID,
  getSpreadsheetMetadata,
  NOTES_SHEET_TITLE,
  TASKS_SHEET_TITLE,
  UnauthorizedError,
  updateNote,
  updateServiceRecord,
  updateTask,
} from './lib/sheetsApi';
import {
  AppView,
  ConfirmDialogState,
  NewNotePayload,
  NewServicePayload,
  NewTaskPayload,
  ServiceRecord,
  SharedNote,
  SheetTabInfo,
  SpreadsheetConnection,
  TeamTask,
  UpdateNotePayload,
  UpdateServicePayload,
  UpdateTaskPayload,
} from './types/service';
import { formatDateTimeID } from './utils/datetime';
import { SignedOutLanding } from './components/SignedOutLanding';
import { SheetSetupView } from './components/SheetSetupView';
import { ServiceForm } from './components/ServiceForm';
import { RecordsTable } from './components/RecordsTable';
import { OverviewView } from './components/OverviewView';
import { HomeNotesView } from './components/HomeNotesView';
import { TeamWorkspaceView } from './components/TeamWorkspaceView';
import { RecordDetailModal } from './components/RecordDetailModal';
import { NoteEditModal } from './components/NoteEditModal';
import { TaskFormModal } from './components/TaskFormModal';
import { ConfirmModal } from './components/ConfirmModal';
import {
  SyncState,
  SyncStatusIndicator,
  TabSyncInfo,
} from './components/SyncStatusIndicator';

const VIEW_LABELS: Record<AppView, string> = {
  home: 'Beranda',
  overview: 'Ringkasan',
  form: 'Input Pelayanan',
  records: 'Data Pelayanan',
  tasks: 'Timeline & Kerja',
  sheet: 'Info Spreadsheet',
};

export default function App() {
  // Authentication state (gated with zero fake data)
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Fixed spreadsheet state (no localStorage dependency)
  const [connection, setConnection] = useState<SpreadsheetConnection | null>(null);
  const [availableTabs, setAvailableTabs] = useState<SheetTabInfo[]>([]);
  const [notesTab, setNotesTab] = useState<SheetTabInfo | null>(null);
  const [tasksTab, setTasksTab] = useState<SheetTabInfo | null>(null);
  const [isConnectingSheet, setIsConnectingSheet] = useState(false);
  const [activeView, setActiveView] = useState<AppView>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Live spreadsheet data
  const [records, setRecords] = useState<ServiceRecord[]>([]);
  const [hasExpectedHeaders, setHasExpectedHeaders] = useState(true);
  const [isLoadingRecords, setIsLoadingRecords] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  // Shared notes data (stored in "Notes" tab of the same fixed spreadsheet)
  const [notes, setNotes] = useState<SharedNote[]>([]);
  const [isLoadingNotes, setIsLoadingNotes] = useState(false);
  const [notesError, setNotesError] = useState<string | null>(null);

  // Team timeline & worksheet data (stored in "Timeline Tugas" tab)
  const [tasks, setTasks] = useState<TeamTask[]>([]);
  const [isLoadingTasks, setIsLoadingTasks] = useState(false);
  const [tasksError, setTasksError] = useState<string | null>(null);

  // Sync status tracking
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [activeWrites, setActiveWrites] = useState(0);
  const [recordsLastSyncedAt, setRecordsLastSyncedAt] = useState<Date | null>(null);
  const [notesLastSyncedAt, setNotesLastSyncedAt] = useState<Date | null>(null);
  const [tasksLastSyncedAt, setTasksLastSyncedAt] = useState<Date | null>(null);

  // Modals & notifications
  const [selectedRecord, setSelectedRecord] = useState<ServiceRecord | null>(null);
  const [selectedNote, setSelectedNote] = useState<SharedNote | null>(null);
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TeamTask | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);
  const [toast, setToast] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const notify = useCallback((type: 'success' | 'error', message: string) => {
    setToast({ type, message });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const handleUnauthorized = useCallback(() => {
    clearAccessToken();
    setToken(null);
    setUser(null);
    setConnection(null);
    setAvailableTabs([]);
    setNotesTab(null);
    setTasksTab(null);
    setRecords([]);
    setNotes([]);
    setTasks([]);
    setRecordsLastSyncedAt(null);
    setNotesLastSyncedAt(null);
    setTasksLastSyncedAt(null);
    setNeedsAuth(true);
    setAuthNotice('Sesi akses Google telah berakhir. Silakan masuk kembali untuk melanjutkan.');
  }, []);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const runTrackedWrite = useCallback(async <T,>(fn: () => Promise<T>): Promise<T> => {
    setActiveWrites((prev) => prev + 1);
    try {
      return await fn();
    } finally {
      setActiveWrites((prev) => Math.max(0, prev - 1));
    }
  }, []);

  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, accessToken) => {
        setUser(signedInUser);
        setToken(accessToken);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setUser(null);
        setToken(null);
        setConnection(null);
        setAvailableTabs([]);
        setNotesTab(null);
        setTasksTab(null);
        setRecords([]);
        setNotes([]);
        setTasks([]);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, []);

  const refreshRecords = useCallback(
    async (overrideToken?: string, overrideConn?: SpreadsheetConnection) => {
      const activeToken = overrideToken ?? token;
      const activeConn = overrideConn ?? connection;
      if (!activeToken || !activeConn) return;

      setIsLoadingRecords(true);
      setDataError(null);
      try {
        const result = await fetchServiceRecords(
          activeToken,
          activeConn.spreadsheetId,
          activeConn.sheetName
        );
        setRecords(result.records);
        setHasExpectedHeaders(result.hasExpectedHeaders);
        setRecordsLastSyncedAt(new Date());
      } catch (err) {
        if (err instanceof UnauthorizedError) {
          handleUnauthorized();
          return;
        }
        setDataError(
          err instanceof Error
            ? err.message
            : 'Gagal memuat data dari Google Sheets.'
        );
      } finally {
        setIsLoadingRecords(false);
      }
    },
    [token, connection, handleUnauthorized]
  );

  const refreshNotes = useCallback(
    async (
      overrideToken?: string,
      overrideNotesTab?: SheetTabInfo,
      knownTabs?: SheetTabInfo[]
    ) => {
      const activeToken = overrideToken ?? token;
      if (!activeToken) return;

      setIsLoadingNotes(true);
      setNotesError(null);
      try {
        let targetTab = overrideNotesTab ?? notesTab;
        if (!targetTab) {
          const tabs =
            knownTabs ??
            (availableTabs.length > 0
              ? availableTabs
              : (await getSpreadsheetMetadata(activeToken, FIXED_SPREADSHEET_ID)).sheets);
          targetTab = await ensureNotesSheet(activeToken, FIXED_SPREADSHEET_ID, tabs);
          setNotesTab(targetTab);
        }
        const fetched = await fetchNotes(
          activeToken,
          FIXED_SPREADSHEET_ID,
          targetTab.title
        );
        setNotes(fetched);
        setNotesLastSyncedAt(new Date());
      } catch (err) {
        if (err instanceof UnauthorizedError) {
          handleUnauthorized();
          return;
        }
        setNotesError(
          err instanceof Error
            ? err.message
            : 'Gagal memuat notes bersama dari Google Sheets.'
        );
      } finally {
        setIsLoadingNotes(false);
      }
    },
    [token, notesTab, availableTabs, handleUnauthorized]
  );

  const refreshTasks = useCallback(
    async (
      overrideToken?: string,
      overrideTasksTab?: SheetTabInfo,
      knownTabs?: SheetTabInfo[]
    ) => {
      const activeToken = overrideToken ?? token;
      if (!activeToken) return;

      setIsLoadingTasks(true);
      setTasksError(null);
      try {
        let targetTab = overrideTasksTab ?? tasksTab;
        if (!targetTab) {
          const tabs =
            knownTabs ??
            (availableTabs.length > 0
              ? availableTabs
              : (await getSpreadsheetMetadata(activeToken, FIXED_SPREADSHEET_ID)).sheets);
          targetTab = await ensureTasksSheet(activeToken, FIXED_SPREADSHEET_ID, tabs);
          setTasksTab(targetTab);
        }
        const fetched = await fetchTasks(
          activeToken,
          FIXED_SPREADSHEET_ID,
          targetTab.title
        );
        setTasks(fetched);
        setTasksLastSyncedAt(new Date());
      } catch (err) {
        if (err instanceof UnauthorizedError) {
          handleUnauthorized();
          return;
        }
        setTasksError(
          err instanceof Error
            ? err.message
            : 'Gagal memuat timeline tugas dari Google Sheets.'
        );
      } finally {
        setIsLoadingTasks(false);
      }
    },
    [token, tasksTab, availableTabs, handleUnauthorized]
  );

  // Connect automatically to FIXED_SPREADSHEET_ID immediately after sign-in
  const connectFixedSpreadsheet = useCallback(
    async (overrideToken?: string) => {
      const activeToken = overrideToken ?? token;
      if (!activeToken) return;

      setIsConnectingSheet(true);
      setDataError(null);
      try {
        const meta = await getSpreadsheetMetadata(activeToken, FIXED_SPREADSHEET_ID);
        if (meta.sheets.length === 0) {
          throw new Error('Spreadsheet tidak memiliki tab sheet yang tersedia.');
        }

        // Prefer "Data Pelayanan"; otherwise skip "Notes" and "Timeline Tugas" tabs
        const reservedTabs = new Set([
          NOTES_SHEET_TITLE.toLowerCase(),
          TASKS_SHEET_TITLE.toLowerCase(),
        ]);
        const preferredTab =
          meta.sheets.find((s) => s.title.trim().toLowerCase() === 'data pelayanan') ??
          meta.sheets.find((s) => !reservedTabs.has(s.title.trim().toLowerCase())) ??
          meta.sheets[0];

        const nextConn: SpreadsheetConnection = {
          spreadsheetId: meta.spreadsheetId,
          spreadsheetTitle: meta.title,
          sheetId: preferredTab.sheetId,
          sheetName: preferredTab.title,
        };

        setAvailableTabs(meta.sheets);
        setConnection(nextConn);
        await Promise.all([
          refreshRecords(activeToken, nextConn),
          refreshNotes(activeToken, undefined, meta.sheets),
          refreshTasks(activeToken, undefined, meta.sheets),
        ]);
      } catch (err) {
        if (err instanceof UnauthorizedError) {
          handleUnauthorized();
          return;
        }
        setConnection(null);
        setAvailableTabs([]);
        setNotesTab(null);
        setTasksTab(null);
        setRecords([]);
        setNotes([]);
        setTasks([]);
        setRecordsLastSyncedAt(null);
        setNotesLastSyncedAt(null);
        setTasksLastSyncedAt(null);
        setDataError(
          err instanceof Error
            ? err.message
            : `Tidak dapat mengakses spreadsheet (${FIXED_SPREADSHEET_ID}). Pastikan akun Google Anda memiliki izin edit.`
        );
      } finally {
        setIsConnectingSheet(false);
      }
    },
    [token, handleUnauthorized, refreshRecords, refreshNotes, refreshTasks]
  );

  // Automatically connect and fetch spreadsheet rows when authenticated
  useEffect(() => {
    if (!needsAuth && token && !connection && !isConnectingSheet && !dataError) {
      void connectFixedSpreadsheet(token);
    }
  }, [needsAuth, token, connection, isConnectingSheet, dataError, connectFixedSpreadsheet]);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    setDataError(null);
    try {
      const result = await googleSignIn();
      if (result) {
        setUser(result.user);
        setToken(result.accessToken);
        setNeedsAuth(false);
        setActiveView('home');
        void connectFixedSpreadsheet(result.accessToken);
      }
    } catch (err) {
      console.error('Login gagal:', err);
      setAuthNotice(
        'Proses masuk dibatalkan atau pop-up diblokir browser. Izinkan pop-up dan coba lagi.'
      );
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    setUser(null);
    setToken(null);
    setConnection(null);
    setAvailableTabs([]);
    setNotesTab(null);
    setTasksTab(null);
    setRecords([]);
    setNotes([]);
    setTasks([]);
    setDataError(null);
    setNotesError(null);
    setTasksError(null);
    setRecordsLastSyncedAt(null);
    setNotesLastSyncedAt(null);
    setTasksLastSyncedAt(null);
    setNeedsAuth(true);
    setAuthNotice(null);
    setSelectedRecord(null);
    setSelectedNote(null);
    setEditingTask(null);
    setTaskModalOpen(false);
    setConfirmDialog(null);
  };

  const handleSelectTab = (tab: SheetTabInfo) => {
    if (!connection || !token) return;
    const nextConn: SpreadsheetConnection = {
      ...connection,
      sheetId: tab.sheetId,
      sheetName: tab.title,
    };
    setConnection(nextConn);
    setRecords([]);
    void refreshRecords(token, nextConn);
    notify('success', `Beralih ke tab "${tab.title}".`);
  };

  const existingTicketIds = useMemo(
    () => records.map((r) => r.idTiket).filter(Boolean),
    [records]
  );

  const defaultUserName = useMemo(() => {
    if (user?.displayName?.trim()) return user.displayName.trim();
    if (user?.email?.trim()) return user.email.trim();
    return '';
  }, [user]);

  // Append a brand-new row to Google Sheets
  const handleCreateRecord = async (payload: NewServicePayload) => {
    if (!token || !connection) {
      throw new Error('Spreadsheet belum terhubung.');
    }
    try {
      await runTrackedWrite(() =>
        appendServiceRecord(
          token,
          connection.spreadsheetId,
          connection.sheetName,
          payload
        )
      );
      await refreshRecords();
      notify('success', `Tiket ${payload.idTiket} tersimpan di Google Sheets.`);
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        handleUnauthorized();
        throw err;
      }
      throw err;
    }
  };

  // Request confirmed update (Progress / Catatan / Fields)
  const handleRequestUpdate = (record: ServiceRecord, updates: UpdateServicePayload) => {
    if (!token || !connection) return;

    const transitioningToDone =
      record.progress !== 'Selesai' && updates.progress === 'Selesai';
    const leavingDone =
      record.progress === 'Selesai' && updates.progress !== 'Selesai';

    const details: Array<{ label: string; before?: string; after: string }> = [
      { label: 'ID Tiket', after: record.idTiket || `Baris ${record.rowNumber}` },
      { label: 'Mahasiswa', after: `${updates.namaMahasiswa} (${updates.nim})` },
    ];

    if (record.progress !== updates.progress) {
      details.push({
        label: 'Progress',
        before: record.progress,
        after: updates.progress,
      });
    }
    if (record.waktuSelesai !== updates.waktuSelesai) {
      details.push({
        label: 'Waktu Selesai',
        before: record.waktuSelesai || 'Belum selesai',
        after: updates.waktuSelesai || 'Dikosongkan',
      });
    }
    if (record.catatan !== updates.catatan) {
      details.push({
        label: 'Catatan',
        before: record.catatan || 'Kosong',
        after: updates.catatan || 'Kosong',
      });
    }
    if (record.permasalahan !== updates.permasalahan) {
      details.push({
        label: 'Permasalahan',
        before: record.permasalahan,
        after: updates.permasalahan,
      });
    }
    if (record.penyerahanForm !== updates.penyerahanForm) {
      details.push({
        label: 'Penyerahan',
        before: record.penyerahanForm,
        after: updates.penyerahanForm,
      });
    }
    if (record.user !== updates.user) {
      details.push({
        label: 'User',
        before: record.user,
        after: updates.user,
      });
    }

    setConfirmDialog({
      title: 'Konfirmasi Pembaruan Data di Google Sheets',
      description: `Perubahan akan langsung memperbarui baris ${record.rowNumber} pada tab "${connection.sheetName}".`,
      details,
      warningNote: transitioningToDone
        ? `Tanggal & jam selesai otomatis akan dicatat sebagai ${updates.waktuSelesai}.`
        : leavingDone
          ? 'Status diubah dari Selesai, sehingga Tanggal & Jam Selesai akan dikosongkan.'
          : undefined,
      confirmLabel: 'Simpan Perubahan',
      variant: 'primary',
      onConfirm: async () => {
        try {
          await runTrackedWrite(() =>
            updateServiceRecord(
              token,
              connection.spreadsheetId,
              connection.sheetName,
              record,
              updates
            )
          );
          setSelectedRecord(null);
          await refreshRecords();
          notify(
            'success',
            transitioningToDone
              ? `Pelayanan ${record.idTiket} ditandai Selesai (${updates.waktuSelesai}).`
              : `Data ${record.idTiket} berhasil diperbarui.`
          );
        } catch (err) {
          if (err instanceof UnauthorizedError) {
            handleUnauthorized();
            return;
          }
          notify(
            'error',
            err instanceof Error ? err.message : 'Gagal memperbarui data di Google Sheets.'
          );
          throw err;
        }
      },
    });
  };

  // One-click "Tandai Selesai" shortcut with mandatory confirmation dialog
  const handleQuickComplete = (record: ServiceRecord) => {
    const completionTime = formatDateTimeID(new Date());
    handleRequestUpdate(record, {
      nim: record.nim,
      namaMahasiswa: record.namaMahasiswa,
      permasalahan: record.permasalahan,
      penyerahanForm: record.penyerahanForm,
      user: record.user,
      catatan: record.catatan,
      progress: 'Selesai',
      waktuSelesai: completionTime,
    });
  };

  // Request confirmed deletion of a row from Google Sheets
  const handleRequestDelete = (record: ServiceRecord) => {
    if (!token || !connection) return;

    setConfirmDialog({
      title: 'Hapus Baris Data dari Google Sheets?',
      description: `Tindakan ini akan menghapus baris ${record.rowNumber} secara permanen dari tab "${connection.sheetName}" di "${connection.spreadsheetTitle}".`,
      details: [
        { label: 'ID Tiket', after: record.idTiket || `Baris ${record.rowNumber}` },
        { label: 'NIM', after: record.nim || '—' },
        { label: 'Nama Mahasiswa', after: record.namaMahasiswa || '—' },
        { label: 'Permasalahan', after: record.permasalahan || '—' },
      ],
      warningNote:
        'Baris yang dihapus tidak dapat dikembalikan melalui aplikasi. Pastikan Anda memilih data yang benar.',
      confirmLabel: 'Hapus Permanen',
      variant: 'danger',
      onConfirm: async () => {
        try {
          await runTrackedWrite(() =>
            deleteServiceRecord(
              token,
              connection.spreadsheetId,
              connection.sheetId,
              record.rowNumber
            )
          );
          setSelectedRecord(null);
          await refreshRecords();
          notify('success', `Data ${record.idTiket || record.namaMahasiswa} telah dihapus.`);
        } catch (err) {
          if (err instanceof UnauthorizedError) {
            handleUnauthorized();
            return;
          }
          notify(
            'error',
            err instanceof Error ? err.message : 'Gagal menghapus data dari Google Sheets.'
          );
          throw err;
        }
      },
    });
  };

  // Create a brand-new shared note in the Notes tab
  const handleCreateNote = async (payload: NewNotePayload) => {
    if (!token) {
      throw new Error('Sesi masuk tidak tersedia.');
    }
    try {
      const targetTab =
        notesTab ??
        (await ensureNotesSheet(token, FIXED_SPREADSHEET_ID, availableTabs));
      if (!notesTab) {
        setNotesTab(targetTab);
      }
      await runTrackedWrite(() =>
        appendNote(token, FIXED_SPREADSHEET_ID, targetTab.title, payload)
      );
      await refreshNotes(token, targetTab);
      notify('success', 'Note bersama berhasil dibagikan.');
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        handleUnauthorized();
        throw err;
      }
      throw err;
    }
  };

  // Request confirmed update on an existing shared note
  const handleRequestUpdateNote = (note: SharedNote, updates: UpdateNotePayload) => {
    if (!token || !notesTab) return;

    const details: Array<{ label: string; before?: string; after: string }> = [
      { label: 'ID Note', after: note.idNote || `Baris ${note.rowNumber}` },
    ];
    if (note.user !== updates.user) {
      details.push({ label: 'User', before: note.user, after: updates.user });
    }
    if (note.judul !== updates.judul) {
      details.push({
        label: 'Judul',
        before: note.judul || 'Tanpa judul',
        after: updates.judul || 'Tanpa judul',
      });
    }
    if (note.isiNote !== updates.isiNote) {
      details.push({
        label: 'Isi Note',
        before: note.isiNote,
        after: updates.isiNote,
      });
    }
    if (note.disematkan !== updates.disematkan) {
      details.push({
        label: 'Sematan',
        before: note.disematkan ? 'Disematkan' : 'Normal',
        after: updates.disematkan ? 'Disematkan' : 'Normal',
      });
    }

    setConfirmDialog({
      title: 'Konfirmasi Perubahan Note Bersama',
      description: `Perubahan akan langsung diperbarui pada baris ${note.rowNumber} tab "${notesTab.title}" dan terlihat oleh semua user.`,
      details,
      confirmLabel: 'Simpan Perubahan',
      variant: 'primary',
      onConfirm: async () => {
        try {
          await runTrackedWrite(() =>
            updateNote(token, FIXED_SPREADSHEET_ID, notesTab.title, note, updates)
          );
          setSelectedNote(null);
          await refreshNotes(token, notesTab);
          notify('success', 'Note bersama berhasil diperbarui.');
        } catch (err) {
          if (err instanceof UnauthorizedError) {
            handleUnauthorized();
            return;
          }
          notify(
            'error',
            err instanceof Error ? err.message : 'Gagal memperbarui note.'
          );
          throw err;
        }
      },
    });
  };

  // Toggle pin state via mandatory confirmation dialog
  const handleTogglePinNote = (note: SharedNote) => {
    handleRequestUpdateNote(note, {
      user: note.user,
      judul: note.judul,
      isiNote: note.isiNote,
      disematkan: !note.disematkan,
    });
  };

  // Request confirmed deletion of a shared note
  const handleRequestDeleteNote = (note: SharedNote) => {
    if (!token || !notesTab) return;

    setConfirmDialog({
      title: 'Hapus Note Bersama?',
      description: `Note ini akan dihapus permanen dari tab "${notesTab.title}" di Google Sheets sehingga tidak lagi terlihat oleh user lain.`,
      details: [
        { label: 'User', after: note.user || '—' },
        { label: 'Judul', after: note.judul || 'Tanpa judul' },
        { label: 'Isi Note', after: note.isiNote || '—' },
      ],
      warningNote: 'Note yang dihapus tidak dapat dikembalikan melalui aplikasi.',
      confirmLabel: 'Hapus Permanen',
      variant: 'danger',
      onConfirm: async () => {
        try {
          await runTrackedWrite(() =>
            deleteNote(token, FIXED_SPREADSHEET_ID, notesTab.sheetId, note.rowNumber)
          );
          setSelectedNote(null);
          await refreshNotes(token, notesTab);
          notify('success', 'Note bersama telah dihapus.');
        } catch (err) {
          if (err instanceof UnauthorizedError) {
            handleUnauthorized();
            return;
          }
          notify(
            'error',
            err instanceof Error ? err.message : 'Gagal menghapus note.'
          );
          throw err;
        }
      },
    });
  };

  const existingTaskIds = useMemo(
    () => tasks.map((t) => t.idTugas).filter(Boolean),
    [tasks]
  );

  // Create a brand-new team task in Timeline Tugas tab
  const handleCreateTask = async (payload: NewTaskPayload) => {
    if (!token) {
      throw new Error('Sesi masuk tidak tersedia.');
    }
    try {
      const targetTab =
        tasksTab ??
        (await ensureTasksSheet(token, FIXED_SPREADSHEET_ID, availableTabs));
      if (!tasksTab) {
        setTasksTab(targetTab);
      }
      await runTrackedWrite(() =>
        appendTask(token, FIXED_SPREADSHEET_ID, targetTab.title, payload)
      );
      await refreshTasks(token, targetTab);
      notify('success', `Tugas ${payload.idTugas} ditambahkan ke timeline tim.`);
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        handleUnauthorized();
        throw err;
      }
      throw err;
    }
  };

  // Request confirmed update on an existing team task
  const handleRequestUpdateTask = (task: TeamTask, updates: UpdateTaskPayload) => {
    if (!token || !tasksTab) return;

    const details: Array<{ label: string; before?: string; after: string }> = [
      { label: 'ID Tugas', after: task.idTugas || `Baris ${task.rowNumber}` },
      { label: 'Tugas', before: task.namaTugas, after: updates.namaTugas },
    ];
    if (task.pic !== updates.pic) {
      details.push({ label: 'PIC', before: task.pic, after: updates.pic });
    }
    if (task.status !== updates.status) {
      details.push({ label: 'Status', before: task.status, after: updates.status });
    }
    if (task.progress !== updates.progress) {
      details.push({
        label: 'Progress',
        before: `${task.progress}%`,
        after: `${updates.progress}%`,
      });
    }
    if (
      task.tanggalMulai !== updates.tanggalMulai ||
      task.tanggalSelesai !== updates.tanggalSelesai
    ) {
      details.push({
        label: 'Jadwal',
        before: `${task.tanggalMulai} s/d ${task.tanggalSelesai}`,
        after: `${updates.tanggalMulai} s/d ${updates.tanggalSelesai}`,
      });
    }
    if (task.prioritas !== updates.prioritas) {
      details.push({
        label: 'Prioritas',
        before: task.prioritas,
        after: updates.prioritas,
      });
    }
    if (task.catatanKerja !== updates.catatanKerja) {
      details.push({
        label: 'Catatan Kerja',
        before: task.catatanKerja || 'Kosong',
        after: updates.catatanKerja || 'Kosong',
      });
    }

    setConfirmDialog({
      title: 'Konfirmasi Perubahan Tugas Tim',
      description: `Perubahan akan langsung memperbarui baris ${task.rowNumber} pada tab "${tasksTab.title}".`,
      details,
      confirmLabel: 'Simpan Perubahan',
      variant: 'primary',
      onConfirm: async () => {
        try {
          await runTrackedWrite(() =>
            updateTask(token, FIXED_SPREADSHEET_ID, tasksTab.title, task, updates)
          );
          setTaskModalOpen(false);
          setEditingTask(null);
          await refreshTasks(token, tasksTab);
          notify('success', `Tugas "${updates.namaTugas}" berhasil diperbarui.`);
        } catch (err) {
          if (err instanceof UnauthorizedError) {
            handleUnauthorized();
            return;
          }
          notify(
            'error',
            err instanceof Error ? err.message : 'Gagal memperbarui tugas tim.'
          );
          throw err;
        }
      },
    });
  };

  // Quick complete shortcut (sets Status = Selesai, Progress = 100%)
  const handleQuickCompleteTask = (task: TeamTask) => {
    handleRequestUpdateTask(task, {
      namaTugas: task.namaTugas,
      deskripsi: task.deskripsi,
      pic: task.pic,
      prioritas: task.prioritas,
      tanggalMulai: task.tanggalMulai,
      tanggalSelesai: task.tanggalSelesai,
      status: 'Selesai',
      progress: 100,
      catatanKerja: task.catatanKerja,
      terakhirDiperbarui: formatDateTimeID(new Date()),
    });
  };

  // Request confirmed deletion of a team task
  const handleRequestDeleteTask = (task: TeamTask) => {
    if (!token || !tasksTab) return;

    setConfirmDialog({
      title: 'Hapus Tugas dari Timeline?',
      description: `Tugas ini akan dihapus permanen dari tab "${tasksTab.title}" di Google Sheets.`,
      details: [
        { label: 'ID Tugas', after: task.idTugas || `Baris ${task.rowNumber}` },
        { label: 'Nama Tugas', after: task.namaTugas || '—' },
        { label: 'PIC', after: task.pic || '—' },
      ],
      warningNote: 'Tugas yang dihapus tidak dapat dikembalikan melalui aplikasi.',
      confirmLabel: 'Hapus Permanen',
      variant: 'danger',
      onConfirm: async () => {
        try {
          await runTrackedWrite(() =>
            deleteTask(token, FIXED_SPREADSHEET_ID, tasksTab.sheetId, task.rowNumber)
          );
          setTaskModalOpen(false);
          setEditingTask(null);
          await refreshTasks(token, tasksTab);
          notify('success', `Tugas "${task.namaTugas}" telah dihapus.`);
        } catch (err) {
          if (err instanceof UnauthorizedError) {
            handleUnauthorized();
            return;
          }
          notify(
            'error',
            err instanceof Error ? err.message : 'Gagal menghapus tugas.'
          );
          throw err;
        }
      },
    });
  };

  const navigate = (view: AppView) => {
    setActiveView(view);
    setMobileMenuOpen(false);
  };

  const handleSyncAll = useCallback(() => {
    if (!connection) return;
    void Promise.all([refreshRecords(), refreshNotes(), refreshTasks()]);
  }, [connection, refreshRecords, refreshNotes, refreshTasks]);

  const lastSyncedAt = useMemo(() => {
    const timestamps = [
      recordsLastSyncedAt,
      notesLastSyncedAt,
      tasksLastSyncedAt,
    ].filter((d): d is Date => d !== null);
    if (timestamps.length === 0) return null;
    return new Date(Math.max(...timestamps.map((d) => d.getTime())));
  }, [recordsLastSyncedAt, notesLastSyncedAt, tasksLastSyncedAt]);

  const isAnySyncing = isLoadingRecords || isLoadingNotes || isLoadingTasks;

  const syncState: SyncState = !isOnline
    ? 'offline'
    : isConnectingSheet
      ? 'connecting'
      : activeWrites > 0
        ? 'saving'
        : isAnySyncing
          ? 'syncing'
          : !connection || dataError || notesError || tasksError
            ? 'error'
            : 'synced';

  const tabSyncInfos: TabSyncInfo[] = useMemo(
    () => [
      {
        id: 'records',
        label: 'Data Pelayanan',
        tabName: connection?.sheetName ?? 'Data Pelayanan',
        count: records.length,
        isLoading: isLoadingRecords,
        error: dataError,
        lastSyncedAt: recordsLastSyncedAt,
      },
      {
        id: 'notes',
        label: 'Notes Bersama',
        tabName: notesTab?.title ?? NOTES_SHEET_TITLE,
        count: notes.length,
        isLoading: isLoadingNotes,
        error: notesError,
        lastSyncedAt: notesLastSyncedAt,
      },
      {
        id: 'tasks',
        label: 'Timeline & Kerja',
        tabName: tasksTab?.title ?? TASKS_SHEET_TITLE,
        count: tasks.length,
        isLoading: isLoadingTasks,
        error: tasksError,
        lastSyncedAt: tasksLastSyncedAt,
      },
    ],
    [
      connection?.sheetName,
      records.length,
      isLoadingRecords,
      dataError,
      recordsLastSyncedAt,
      notesTab?.title,
      notes.length,
      isLoadingNotes,
      notesError,
      notesLastSyncedAt,
      tasksTab?.title,
      tasks.length,
      isLoadingTasks,
      tasksError,
      tasksLastSyncedAt,
    ]
  );

  if (isCheckingAuth) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 text-slate-600">
        <Loader2 className="h-6 w-6 animate-spin text-blue-700" aria-hidden="true" />
        <p className="mt-3 text-sm font-medium">Memeriksa sesi masuk...</p>
      </div>
    );
  }

  if (needsAuth || !token || !user) {
    return (
      <SignedOutLanding
        onSignIn={handleLogin}
        isSigningIn={isLoggingIn}
        notice={authNotice}
      />
    );
  }

  const navItems: Array<{
    id: AppView;
    label: string;
    Icon: typeof LayoutDashboard;
    requiresConnection?: boolean;
  }> = [
    { id: 'home', label: 'Beranda', Icon: Home, requiresConnection: true },
    { id: 'overview', label: 'Ringkasan', Icon: LayoutDashboard, requiresConnection: true },
    { id: 'form', label: 'Input Pelayanan', Icon: ClipboardEdit, requiresConnection: true },
    { id: 'records', label: 'Data Pelayanan', Icon: TableProperties, requiresConnection: true },
    { id: 'tasks', label: 'Timeline & Kerja', Icon: CalendarRange, requiresConnection: true },
    { id: 'sheet', label: 'Info Spreadsheet', Icon: FileSpreadsheet },
  ];

  const userInitial = (user.displayName || user.email || 'U')
    .trim()
    .charAt(0)
    .toUpperCase();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Mobile slide-over backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform duration-200 lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand */}
        <div className="flex h-16 items-center justify-between border-b border-slate-100 px-5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-900 text-white">
              <GraduationCap className="h-4 w-4" aria-hidden="true" />
            </div>
            <span className="truncate font-display text-[15px] font-bold tracking-tight text-slate-900">
              Pelayanan Mahasiswa
            </span>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 lg:hidden"
            aria-label="Tutup navigasi"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation links */}
        <nav className="flex-1 space-y-1 p-3" aria-label="Navigasi utama">
          {navItems.map(({ id, label, Icon, requiresConnection }) => {
            const isActive = activeView === id;
            const disabled = Boolean(requiresConnection && !connection);
            return (
              <button
                key={id}
                type="button"
                disabled={disabled}
                onClick={() => navigate(id)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-blue-50 text-blue-900'
                    : disabled
                      ? 'cursor-not-allowed text-slate-300'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? 'text-blue-800' : disabled ? 'text-slate-300' : 'text-slate-500'
                  }`}
                  aria-hidden="true"
                />
                <span>{label}</span>
                {id === 'records' && connection && !isLoadingRecords && (
                  <span className="ml-auto font-mono text-xs tabular-nums text-slate-500">
                    {records.length}
                  </span>
                )}
                {id === 'home' && connection && !isLoadingNotes && (
                  <span className="ml-auto font-mono text-xs tabular-nums text-slate-500">
                    {notes.length}
                  </span>
                )}
                {id === 'tasks' && connection && !isLoadingTasks && (
                  <span className="ml-auto font-mono text-xs tabular-nums text-slate-500">
                    {tasks.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Connected sheet indicator + user account footer */}
        <div className="border-t border-slate-100 p-4 space-y-3">
          {connection ? (
            <button
              type="button"
              onClick={() => navigate('sheet')}
              className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-left transition-colors hover:bg-slate-100"
            >
              <p className="text-[11px] font-medium text-slate-500">Database Aktif</p>
              <p className="mt-0.5 truncate text-xs font-semibold text-slate-900">
                {connection.spreadsheetTitle}
              </p>
              <p className="truncate text-[11px] text-slate-500">
                Tab: {connection.sheetName}
              </p>
            </button>
          ) : isConnectingSheet ? (
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-600">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-700" aria-hidden="true" />
              Menghubungkan spreadsheet...
            </div>
          ) : (
            <button
              type="button"
              onClick={() => void connectFixedSpreadsheet()}
              className="w-full rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-left text-xs font-medium text-red-900 hover:bg-red-100"
            >
              Gagal terhubung · Coba lagi
            </button>
          )}

          <div className="flex items-center gap-2.5 pt-1">
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName ?? 'Akun Google'}
                referrerPolicy="no-referrer"
                className="h-8 w-8 shrink-0 rounded-full object-cover"
              />
            ) : (
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold text-slate-700">
                {userInitial}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-slate-900">
                {user.displayName || 'Petugas Akademik'}
              </p>
              <p className="truncate text-[11px] text-slate-500">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
              title="Keluar akun Google"
              aria-label="Keluar akun Google"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main layout column */}
      <div className="lg:pl-64">
        {/* Top bar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Buka menu navigasi"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden text-slate-500 sm:inline whitespace-nowrap">
                Pelayanan Mahasiswa
              </span>
              <span className="hidden text-slate-300 sm:inline" aria-hidden="true">
                /
              </span>
              <span className="truncate font-display font-semibold text-slate-900 whitespace-nowrap">
                {VIEW_LABELS[activeView]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <SyncStatusIndicator
              state={syncState}
              lastSyncedAt={lastSyncedAt}
              tabs={tabSyncInfos}
              hasConnection={Boolean(connection)}
              onSyncAll={handleSyncAll}
              onReconnect={() => void connectFixedSpreadsheet()}
            />
            {connection && (
              <button
                type="button"
                onClick={handleSyncAll}
                disabled={isAnySyncing || activeWrites > 0 || !isOnline}
                className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
                title="Sinkronkan ulang dari Google Sheets"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isAnySyncing ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span className="hidden sm:inline">Sinkronkan</span>
              </button>
            )}
            {connection && activeView !== 'form' && (
              <button
                type="button"
                onClick={() => navigate('form')}
                className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-blue-700 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Input Baru
              </button>
            )}
          </div>
        </header>

        {/* Main viewport */}
        <main className="mx-auto max-w-[1240px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {/* Global toast notification */}
          {toast && (
            <div
              role="status"
              className={`mb-5 flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm ${
                toast.type === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-red-200 bg-red-50 text-red-900'
              }`}
            >
              <div className="flex items-center gap-2.5">
                {toast.type === 'success' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
                )}
                <span>{toast.message}</span>
              </div>
              <button
                type="button"
                onClick={() => setToast(null)}
                className="rounded p-1 hover:bg-black/5"
                aria-label="Tutup notifikasi"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Persistent fetch/access error banner with retry */}
          {dataError && (
            <div
              role="alert"
              className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="font-medium">{dataError}</p>
                  {!connection && (
                    <p className="mt-1 text-xs text-red-800">
                      Pastikan spreadsheet dengan ID{' '}
                      <span className="font-mono">{FIXED_SPREADSHEET_ID}</span> telah dibagikan
                      dengan akses Editor ke akun <span className="font-medium">{user.email}</span>.
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  void (connection ? refreshRecords() : connectFixedSpreadsheet())
                }
                className="whitespace-nowrap shrink-0 rounded-md border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-100"
              >
                Coba Lagi
              </button>
            </div>
          )}

          {/* Header warning outside Info Spreadsheet view */}
          {connection && !hasExpectedHeaders && activeView !== 'sheet' && !isLoadingRecords && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
              <span>
                Header kolom pada tab <strong>{connection.sheetName}</strong> belum terdeteksi sesuai format standar.
              </span>
              <button
                type="button"
                onClick={() => navigate('sheet')}
                className="whitespace-nowrap shrink-0 rounded-md bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-800"
              >
                Atur di Info Spreadsheet
              </button>
            </div>
          )}

          {/* Connecting state */}
          {!connection && isConnectingSheet ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white px-6 py-20 text-center">
              <Loader2 className="h-7 w-7 animate-spin text-blue-700" aria-hidden="true" />
              <p className="mt-4 font-display text-base font-semibold text-slate-900">
                Menghubungkan ke Google Sheets
              </p>
              <p className="mt-1 font-mono text-xs text-slate-500">
                {FIXED_SPREADSHEET_ID}
              </p>
            </div>
          ) : activeView === 'sheet' || !connection ? (
            <SheetSetupView
              token={token}
              connection={connection}
              availableTabs={availableTabs}
              recordCount={records.length}
              hasExpectedHeaders={hasExpectedHeaders}
              isLoading={isConnectingSheet || isLoadingRecords}
              lastSyncedAt={lastSyncedAt}
              syncState={syncState}
              onSelectTab={handleSelectTab}
              onRefreshData={() => refreshRecords()}
              onReconnect={() => connectFixedSpreadsheet()}
              onUnauthorized={handleUnauthorized}
              onRequestConfirm={setConfirmDialog}
              onNotify={notify}
            />
          ) : activeView === 'home' ? (
            <HomeNotesView
              notes={notes}
              notesTabName={notesTab?.title ?? NOTES_SHEET_TITLE}
              defaultUserName={defaultUserName}
              isLoading={isLoadingNotes}
              notesError={notesError}
              onRetryLoad={() => void refreshNotes()}
              onCreateNote={handleCreateNote}
              onTogglePin={handleTogglePinNote}
              onSelectNote={setSelectedNote}
              onRequestDelete={handleRequestDeleteNote}
              onGoToForm={() => navigate('form')}
            />
          ) : activeView === 'overview' ? (
            <OverviewView
              connection={connection}
              records={records}
              isLoading={isLoadingRecords}
              onGoToForm={() => navigate('form')}
              onGoToRecords={() => navigate('records')}
              onSelectRecord={setSelectedRecord}
            />
          ) : activeView === 'form' ? (
            <ServiceForm
              connection={connection}
              defaultUserName={defaultUserName}
              existingTicketIds={existingTicketIds}
              onSubmitRecord={handleCreateRecord}
              onGoToRecords={() => navigate('records')}
            />
          ) : activeView === 'tasks' ? (
            <TeamWorkspaceView
              tasks={tasks}
              tasksTabName={tasksTab?.title ?? TASKS_SHEET_TITLE}
              defaultUserName={defaultUserName}
              isLoading={isLoadingTasks}
              tasksError={tasksError}
              onRetryLoad={() => void refreshTasks()}
              onOpenCreateModal={() => {
                setEditingTask(null);
                setTaskModalOpen(true);
              }}
              onOpenEditModal={(task) => {
                setEditingTask(task);
                setTaskModalOpen(true);
              }}
              onQuickCreateTask={handleCreateTask}
              onQuickCompleteTask={handleQuickCompleteTask}
              onRequestDeleteTask={handleRequestDeleteTask}
            />
          ) : (
            <RecordsTable
              records={records}
              isLoading={isLoadingRecords}
              onQuickComplete={handleQuickComplete}
              onSelectRecord={setSelectedRecord}
              onRequestDelete={handleRequestDelete}
              onGoToForm={() => navigate('form')}
            />
          )}
        </main>
      </div>

      {/* Record detail & edit modal */}
      <RecordDetailModal
        record={selectedRecord}
        onClose={() => setSelectedRecord(null)}
        onRequestUpdate={handleRequestUpdate}
        onRequestDelete={handleRequestDelete}
      />

      {/* Shared note edit modal */}
      <NoteEditModal
        note={selectedNote}
        onClose={() => setSelectedNote(null)}
        onRequestUpdate={handleRequestUpdateNote}
        onRequestDelete={handleRequestDeleteNote}
      />

      {/* Team task create / edit modal */}
      <TaskFormModal
        isOpen={taskModalOpen}
        editingTask={editingTask}
        existingTaskIds={existingTaskIds}
        defaultUserName={defaultUserName}
        onClose={() => {
          setTaskModalOpen(false);
          setEditingTask(null);
        }}
        onCreateTask={handleCreateTask}
        onRequestUpdateTask={handleRequestUpdateTask}
        onRequestDeleteTask={handleRequestDeleteTask}
      />

      {/* Mandatory confirmation modal for all mutating/destructive Sheet operations */}
      <ConfirmModal
        dialog={confirmDialog}
        onClose={() => setConfirmDialog(null)}
      />
    </div>
  );
}
