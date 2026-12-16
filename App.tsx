import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { 
  Users, 
  Calendar as CalendarIcon, 
  Wand2, 
  RefreshCw, 
  Eraser, 
  Info, 
  ArrowLeftRight, 
  Cloud, 
  CloudOff, 
  Loader2, 
  Clock, 
  LogOut, 
  FileSpreadsheet, 
  FileText, 
  RotateCcw,
  Filter,
  LayoutGrid,
  List,
  Menu,
  X,
  Paintbrush,
  Cake
} from 'lucide-react';

import ScheduleGrid from './components/ScheduleGrid';
import ScheduleAgendaView from './components/ScheduleAgendaView';
import { EmployeeFilterMultiSelect } from './components/EmployeeFilterMultiSelect';
import ShiftEditor from './components/ShiftEditor';
import SwapControls from './components/SwapControls';
import EmployeeManager from './components/EmployeeManager';
import ShiftManager from './components/ShiftManager';
import DateNavigation from './components/DateNavigation';
import GeneratorModal from './components/GeneratorModal';
import Login from './components/Login';
import HistoryModal from './components/HistoryModal';
import DailyScheduleModal from './components/DailyScheduleModal';
import PaintToolbar from './components/PaintToolbar';
import BirthdayModal from './components/BirthdayModal';

import {
  INITIAL_EMPLOYEES,
  SHIFT_TYPES,
  DEFAULT_DILIGENCIA_TYPES,
  APP_VERSION,
  isEmployeeBirthdayToday,
} from './constants';
import {
  Employee,
  ScheduleEntry,
  Selection,
  AppMode,
  ShiftType,
  ScheduleState,
  SyncOperation,
  HistoryLog,
  PaintBrush,
  PaintConflictMode,
  PaintCellChange,
} from './types';
import { generatePatternSchedule } from './services/patternService';
import {
  saveDataToCloud,
  isCloudConfigured,
  subscribeToAuth,
  logout,
  subscribeToMainDoc,
  subscribeToScheduleChunks,
  executeSyncOperation,
} from './services/firebaseService';
import {
  applyDiligenciaOps,
  applyEmployeeOps,
  applyScheduleOps,
  applyShiftOps,
} from './services/syncReducer';
import { exportToExcel, exportToPDF } from './services/exportService';

// Helpers
const toISODate = (d: Date) => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const getDaysInMonth = (date: Date) => {
  const year = date.getFullYear();
  const month = date.getMonth();
  const days = [];
  const lastDay = new Date(year, month + 1, 0);

  for (let d = 1; d <= lastDay.getDate(); d++) {
    days.push(new Date(year, month, d));
  }
  return days;
};

const getDaysInRange = (startStr: string, endStr: string) => {
    const start = new Date(startStr);
    const end = new Date(endStr);
    const days = [];
    
    // Safety check for infinite loops or massive ranges
    const diffTime = Math.abs(end.getTime() - start.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)); 
    if (diffDays > 365) return [start]; // Limit to 1 year for performance

    const current = new Date(start);
    while (current <= end) {
        days.push(new Date(current));
        current.setDate(current.getDate() + 1);
    }
    return days;
};

const mergeDefaultShifts = (loaded: ShiftType[]): ShiftType[] => {
  const merged = [...loaded];
  SHIFT_TYPES.forEach(def => {
    if (!merged.some(m => m.id === def.id)) {
      merged.push(def);
    }
  });
  return merged;
};

// Local Cache & Persistent Outbox Keys
const STORAGE_KEY_SCHEDULE = 'escalapro_schedule_v1';
const STORAGE_KEY_EMPLOYEES = 'escalapro_employees_v1';
const STORAGE_KEY_SHIFTS = 'escalapro_shifts_v1';
const STORAGE_KEY_DILIGENCIAS = 'escalapro_diligencias_v1';
const STORAGE_KEY_PENDING_OPS = 'escalapro_pending_ops_v1';

const loadPendingOps = (): SyncOperation[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_PENDING_OPS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const persistPendingOps = (ops: SyncOperation[]) => {
  try {
    localStorage.setItem(STORAGE_KEY_PENDING_OPS, JSON.stringify(ops));
  } catch (e) {
    console.error('Failed to persist pending operations locally:', e);
  }
};

const loadLocalCachedEmployees = (): Employee[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_EMPLOYEES);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {}
  return INITIAL_EMPLOYEES;
};

const loadLocalCachedShifts = (): ShiftType[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SHIFTS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return mergeDefaultShifts(parsed);
    }
  } catch {}
  return SHIFT_TYPES;
};

const loadLocalCachedSchedule = (): ScheduleState => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SCHEDULE);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {}
  return {};
};

const loadLocalCachedDiligencias = (): string[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_DILIGENCIAS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return DEFAULT_DILIGENCIA_TYPES;
};

const App: React.FC = () => {
  // --- UI State ---
  const [user, setUser] = useState<any>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [cloudStatus, setCloudStatus] = useState<'connected' | 'offline' | 'error'>(
    typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'connected'
  );

  const [currentDate, setCurrentDate] = useState(new Date());
  
  // Custom View State
  const [viewMode, setViewMode] = useState<'month' | 'custom'>('month');
  const [customStartDate, setCustomStartDate] = useState(() => toISODate(new Date()));
  const [customEndDate, setCustomEndDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return toISODate(d);
  });

  // Authoritative Cloud Snapshot States + Durable Offline/Concurrent Outbox
  const [cloudEmployees, setCloudEmployees] = useState<Employee[]>(() => loadLocalCachedEmployees());
  const [cloudShifts, setCloudShifts] = useState<ShiftType[]>(() => loadLocalCachedShifts());
  const [cloudDiligencias, setCloudDiligencias] = useState<string[]>(() => loadLocalCachedDiligencias());
  const [legacyCloudSchedule, setLegacyCloudSchedule] = useState<ScheduleState>({});
  const [chunkCloudSchedule, setChunkCloudSchedule] = useState<ScheduleState>(() => loadLocalCachedSchedule());
  const [pendingOps, setPendingOps] = useState<SyncOperation[]>(() => loadPendingOps());

  const pendingOpsRef = useRef<SyncOperation[]>(pendingOps);
  pendingOpsRef.current = pendingOps;

  const userRef = useRef<any>(user);
  userRef.current = user;

  const cloudSchedule = useMemo(() => {
    const merged: ScheduleState = {};
    const addEntries = (source: ScheduleState) => {
      Object.values(source).forEach((entries) => {
        if (!Array.isArray(entries)) return;
        entries.forEach((entry) => {
          const k = `${entry.dateStr}_${entry.employeeId}`;
          if (!merged[k]) merged[k] = [];
          if (!merged[k].some((e) => e.id === entry.id)) {
            merged[k].push(entry);
          }
        });
      });
    };
    addEntries(legacyCloudSchedule);
    addEntries(chunkCloudSchedule);
    return merged;
  }, [legacyCloudSchedule, chunkCloudSchedule]);

  // Effective UI State = Cloud State + Optimistic Pending Operations (0ms UI latency, never loses unsynced edits)
  const employees = useMemo(
    () => applyEmployeeOps(cloudEmployees, pendingOps),
    [cloudEmployees, pendingOps]
  );
  const shifts = useMemo(
    () => applyShiftOps(cloudShifts, pendingOps),
    [cloudShifts, pendingOps]
  );
  const diligencias = useMemo(
    () => applyDiligenciaOps(cloudDiligencias, pendingOps),
    [cloudDiligencias, pendingOps]
  );
  const schedule = useMemo(
    () => applyScheduleOps(cloudSchedule, pendingOps),
    [cloudSchedule, pendingOps]
  );

  const employeesRef = useRef(employees);
  employeesRef.current = employees;
  const shiftsRef = useRef(shifts);
  shiftsRef.current = shifts;
  const diligenciasRef = useRef(diligencias);
  diligenciasRef.current = diligencias;
  
  // Interaction State
  const [mode, setMode] = useState<AppMode>(AppMode.VIEW);
  const [selections, setSelections] = useState<Selection[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [activeBrush, setActiveBrush] = useState<PaintBrush | null>(null);
  const [conflictMode, setConflictMode] = useState<PaintConflictMode>('replace');
  const [showPaintBar, setShowPaintBar] = useState(false);
  
  // Modals
  const [showShiftEditor, setShowShiftEditor] = useState(false);
  const [showEmployeeManager, setShowEmployeeManager] = useState(false);
  const [showShiftManager, setShowShiftManager] = useState(false);
  const [showGeneratorModal, setShowGeneratorModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [historyModalTab, setHistoryModalTab] = useState<'history' | 'versions'>('history');
  const [showDailyModal, setShowDailyModal] = useState(false);
  const [showBirthdayModal, setShowBirthdayModal] = useState(false);
  const [selectedDailyDate, setSelectedDailyDate] = useState(() => toISODate(new Date()));
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [clipboardDay, setClipboardDay] = useState<{ dateStr: string, entries: ScheduleEntry[] } | null>(null);

  const openHistoryModal = (tab: 'history' | 'versions' = 'history') => {
    setHistoryModalTab(tab);
    setShowHistoryModal(true);
  };

  const handleOpenDailyReport = (dateStr?: string) => {
    if (dateStr) {
      setSelectedDailyDate(dateStr);
    } else {
      setSelectedDailyDate(toISODate(currentDate));
    }
    setShowDailyModal(true);
  };

  // Mobile / View Customization
  const [selectedEmployeeIds, setSelectedEmployeeIds] = useState<string[]>([]);
  const [scheduleViewMode, setScheduleViewMode] = useState<'grid' | 'agenda'>('grid');

  // Active employees: only operational staff currently at the company (excludes deactivated employees)
  const activeEmployees = useMemo(() => {
    return employees.filter(e => e.isActive !== false);
  }, [employees]);

  // Active employees celebrating their birthday today
  const birthdayEmployees = useMemo(() => {
    const today = new Date();
    return activeEmployees.filter((emp) => isEmployeeBirthdayToday(emp.birthDate, today));
  }, [activeEmployees]);

  // Automatically trigger birthday popup once per day (or whenever a new birthday is added today)
  useEffect(() => {
    if (!user || isLoading || birthdayEmployees.length === 0) return;
    const todayKey = toISODate(new Date());
    const signature = birthdayEmployees
      .map((e) => e.id)
      .sort()
      .join(',');
    const storageKey = `escalapro_birthday_seen_${todayKey}`;
    try {
      if (localStorage.getItem(storageKey) !== signature) {
        setShowBirthdayModal(true);
      }
    } catch {
      setShowBirthdayModal(true);
    }
  }, [user, isLoading, birthdayEmployees]);

  const handleDismissBirthdayModal = () => {
    const todayKey = toISODate(new Date());
    const signature = birthdayEmployees
      .map((e) => e.id)
      .sort()
      .join(',');
    try {
      localStorage.setItem(`escalapro_birthday_seen_${todayKey}`, signature);
    } catch {}
    setShowBirthdayModal(false);
  };

  const displayedEmployees = useMemo(() => {
    if (selectedEmployeeIds.includes('__NONE__')) {
      return [];
    }
    const cleanIds = selectedEmployeeIds.filter(id => id !== '__NONE__');
    if (cleanIds.length === 0 || cleanIds.length === activeEmployees.length) {
      return activeEmployees;
    }
    const set = new Set(cleanIds);
    return activeEmployees.filter(e => set.has(e.id));
  }, [activeEmployees, selectedEmployeeIds]);
  
  const isFlushingRef = useRef(false);
  const retryTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryAttemptRef = useRef(0);

  const flushPendingOps = useCallback(async () => {
    if (isFlushingRef.current) return;
    if (!userRef.current || !isCloudConfigured()) return;
    if (pendingOpsRef.current.length === 0) return;

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setCloudStatus('offline');
      return;
    }

    if (retryTimeoutRef.current) {
      clearTimeout(retryTimeoutRef.current);
      retryTimeoutRef.current = null;
    }

    isFlushingRef.current = true;
    setIsSaving(true);

    try {
      while (pendingOpsRef.current.length > 0) {
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
          setCloudStatus('offline');
          break;
        }

        const currentOp = pendingOpsRef.current[0];
        try {
          await executeSyncOperation(
            currentOp,
            employeesRef.current,
            shiftsRef.current,
            diligenciasRef.current
          );

          // Atomically remove only the completed operation, keeping any newer ops added mid-flight
          const remaining = pendingOpsRef.current.filter(
            (op) => op.id !== currentOp.id
          );
          pendingOpsRef.current = remaining;
          persistPendingOps(remaining);
          setPendingOps(remaining);
          retryAttemptRef.current = 0;
          setCloudStatus('connected');
        } catch (err) {
          console.warn('Falha ao sincronizar operação, mantendo na fila local:', err);
          setCloudStatus(
            typeof navigator !== 'undefined' && navigator.onLine === false
              ? 'offline'
              : 'error'
          );
          const delay = Math.min(15000, 1500 * Math.pow(2, retryAttemptRef.current));
          retryAttemptRef.current += 1;
          retryTimeoutRef.current = setTimeout(() => {
            flushPendingOps();
          }, delay);
          break;
        }
      }
    } finally {
      isFlushingRef.current = false;
      setIsSaving(false);
    }
  }, []);

  const createHistoryPayload = useCallback(
    (action: HistoryLog['action'], details: string): HistoryLog | undefined => {
      if (!userRef.current?.email) return undefined;
      return {
        id: crypto.randomUUID(),
        timestamp: new Date().toISOString(),
        userEmail: userRef.current.email,
        action,
        details,
      };
    },
    []
  );

  const enqueueSyncOp = useCallback(
    (op: SyncOperation) => {
      if (!isCloudConfigured()) {
        // Offline / unconfigured local-only fallback
        setCloudEmployees((prev) => applyEmployeeOps(prev, [op]));
        setCloudShifts((prev) => applyShiftOps(prev, [op]));
        setCloudDiligencias((prev) => applyDiligenciaOps(prev, [op]));
        setChunkCloudSchedule((prev) => applyScheduleOps(prev, [op]));
        return;
      }

      const next = [...pendingOpsRef.current, op];
      pendingOpsRef.current = next;
      persistPendingOps(next);
      setPendingOps(next);
      flushPendingOps();
    },
    [flushPendingOps]
  );

  // --- Auth Effect ---
  useEffect(() => {
    const unsubscribe = subscribeToAuth((u) => {
      setUser(u);
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // --- Real-Time Cloud Subscriptions (Instant Multi-Session Sync) ---
  useEffect(() => {
    if (!user) return;

    if (!isCloudConfigured()) {
      setCloudStatus('offline');
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    let mainReady = false;
    let chunksReady = false;
    let unblocked = false;

    const finishInitialLoad = () => {
      if (!unblocked && mainReady && chunksReady) {
        unblocked = true;
        setIsLoading(false);
      }
    };

    // Safety fallback if completely offline with empty IndexedDB cache
    const initialFallbackTimer = setTimeout(() => {
      if (!unblocked) {
        unblocked = true;
        setIsLoading(false);
      }
    }, 5000);

    const unsubMain = subscribeToMainDoc(
      (snap) => {
        if (snap.employees) {
          setCloudEmployees(snap.employees);
        }
        if (snap.shifts) {
          setCloudShifts(mergeDefaultShifts(snap.shifts));
        }
        if (snap.diligencias !== null) {
          setCloudDiligencias(snap.diligencias);
        }
        setLegacyCloudSchedule(snap.legacySchedule);

        if (!snap.fromCache) {
          setCloudStatus('connected');
        } else if (typeof navigator !== 'undefined' && navigator.onLine === false) {
          setCloudStatus('offline');
        }

        mainReady = true;
        finishInitialLoad();
      },
      (err) => {
        console.warn('Erro na subscrição principal em tempo real:', err);
        setCloudStatus(
          typeof navigator !== 'undefined' && navigator.onLine === false
            ? 'offline'
            : 'error'
        );
        mainReady = true;
        finishInitialLoad();
      }
    );

    const unsubChunks = subscribeToScheduleChunks(
      (snap) => {
        setChunkCloudSchedule(snap.schedule);
        if (!snap.fromCache) {
          setCloudStatus('connected');
        }
        chunksReady = true;
        finishInitialLoad();
      },
      (err) => {
        console.warn('Erro na subscrição de escalas em tempo real:', err);
        setCloudStatus(
          typeof navigator !== 'undefined' && navigator.onLine === false
            ? 'offline'
            : 'error'
        );
        chunksReady = true;
        finishInitialLoad();
      }
    );

    // Immediately flush any queued offline ops from previous sessions
    flushPendingOps();

    return () => {
      clearTimeout(initialFallbackTimer);
      unsubMain();
      unsubChunks();
    };
  }, [user, flushPendingOps]);

  // --- Network Reconnect, Visibility & Same-Browser Tab Sync ---
  useEffect(() => {
    const handleOnline = () => {
      setCloudStatus('connected');
      flushPendingOps();
    };
    const handleOffline = () => {
      setCloudStatus('offline');
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        flushPendingOps();
      }
    };
    const handleStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY_PENDING_OPS) {
        const updated = loadPendingOps();
        pendingOpsRef.current = updated;
        setPendingOps(updated);
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('storage', handleStorage);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('storage', handleStorage);
      if (retryTimeoutRef.current) {
        clearTimeout(retryTimeoutRef.current);
      }
    };
  }, [flushPendingOps]);

  // --- Keep Local Backup Snapshot Updated ---
  useEffect(() => {
    if (isLoading || !user) return;
    try {
      localStorage.setItem(STORAGE_KEY_EMPLOYEES, JSON.stringify(employees));
      localStorage.setItem(STORAGE_KEY_SHIFTS, JSON.stringify(shifts));
      localStorage.setItem(STORAGE_KEY_DILIGENCIAS, JSON.stringify(diligencias));
      localStorage.setItem(STORAGE_KEY_SCHEDULE, JSON.stringify(schedule));
    } catch (e) {
      console.warn('Local cache write skipped:', e);
    }
  }, [employees, shifts, diligencias, schedule, isLoading, user]);

  // --- Derived State ---
  const displayedDays = useMemo(() => {
    if (viewMode === 'month') {
        return getDaysInMonth(currentDate);
    } else {
        return getDaysInRange(customStartDate, customEndDate);
    }
  }, [currentDate, viewMode, customStartDate, customEndDate]);

  // Helper to get entries for the single selected cell (if any)
  const activeEntries = useMemo(() => {
    if (selections.length !== 1) return [];
    const { dateStr, employeeId } = selections[0];
    const key = `${dateStr}_${employeeId}`;
    return schedule[key] || [];
  }, [selections, schedule]);

  // Keep active brush valid if a shift type is deleted
  useEffect(() => {
    if (activeBrush?.type === 'shift' && !shifts.some((s) => s.id === activeBrush.shiftId)) {
      const sorted = [...shifts].sort((a, b) =>
        a.code.localeCompare(b.code, 'pt', { numeric: true, sensitivity: 'base' })
      );
      if (sorted.length > 0) {
        setActiveBrush({ type: 'shift', shiftId: sorted[0].id });
      } else {
        setActiveBrush({ type: 'eraser' });
      }
    }
  }, [shifts, activeBrush]);

  // Exit Paint Mode and minimize palette on ESC key
  useEffect(() => {
    if (mode !== AppMode.PAINT && !showPaintBar) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === 'Escape' &&
        !showShiftEditor &&
        !showEmployeeManager &&
        !showShiftManager &&
        !showGeneratorModal &&
        !showHistoryModal &&
        !showDailyModal
      ) {
        setMode((prev) => (prev === AppMode.PAINT ? AppMode.VIEW : prev));
        setShowPaintBar(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    mode,
    showPaintBar,
    showShiftEditor,
    showEmployeeManager,
    showShiftManager,
    showGeneratorModal,
    showHistoryModal,
    showDailyModal,
  ]);

  // --- Handlers ---

  const getDefaultBrush = useCallback((): PaintBrush => {
    if (
      activeBrush &&
      (activeBrush.type === 'eraser' ||
        shifts.some((s) => s.id === activeBrush.shiftId))
    ) {
      return activeBrush;
    }
    const sorted = [...shifts].sort((a, b) =>
      a.code.localeCompare(b.code, 'pt', { numeric: true, sensitivity: 'base' })
    );
    return sorted.length > 0
      ? { type: 'shift', shiftId: sorted[0].id }
      : { type: 'eraser' };
  }, [activeBrush, shifts]);

  const handleExitPaintMode = useCallback(() => {
    setMode((prev) => (prev === AppMode.PAINT ? AppMode.VIEW : prev));
  }, []);

  const handleMinimizePaintBar = useCallback(() => {
    setShowPaintBar(false);
    setMode((prev) => (prev === AppMode.PAINT ? AppMode.VIEW : prev));
  }, []);

  const handleTogglePaintBar = useCallback(() => {
    if (showPaintBar) {
      setShowPaintBar(false);
      setMode((prev) => (prev === AppMode.PAINT ? AppMode.VIEW : prev));
      return;
    }
    setActiveBrush(getDefaultBrush());
    setShowShiftEditor(false);
    setSelections([]);
    setScheduleViewMode('grid');
    setShowPaintBar(true);
    setMode(AppMode.PAINT);
  }, [showPaintBar, getDefaultBrush]);

  const handleTogglePaintMode = useCallback(() => {
    if (mode === AppMode.PAINT) {
      setMode(AppMode.VIEW);
      return;
    }
    setActiveBrush(getDefaultBrush());
    setShowShiftEditor(false);
    setSelections([]);
    setScheduleViewMode('grid');
    setShowPaintBar(true);
    setMode(AppMode.PAINT);
  }, [mode, getDefaultBrush]);

  const handleSelectBrush = useCallback((brush: PaintBrush) => {
    setActiveBrush(brush);
    setShowShiftEditor(false);
    setSelections([]);
    setScheduleViewMode('grid');
    setShowPaintBar(true);
    setMode(AppMode.PAINT);
  }, []);

  const handleBatchPaintCommit = useCallback(
    (changes: PaintCellChange[], brush: PaintBrush) => {
      if (changes.length === 0) return;

      const countLabel =
        changes.length === 1 ? '1 célula' : `${changes.length} células`;
      let details: string;
      if (brush.type === 'eraser') {
        details = `Limpou ${countLabel} (Borracha)`;
      } else {
        const shift = shiftsRef.current.find((s) => s.id === brush.shiftId);
        details = `Pintou ${shift?.code || 'turno'} em ${countLabel}`;
      }

      enqueueSyncOp({
        id: crypto.randomUUID(),
        createdAt: Date.now(),
        type: 'BATCH_PAINT_CELLS',
        cells: changes,
        history: createHistoryPayload(
          brush.type === 'eraser' ? 'DELETE' : 'UPDATE',
          details
        ),
      });
    },
    [enqueueSyncOp, createHistoryPayload]
  );

  const handleCellClick = (dateStr: string, employeeId: string) => {
    if (mode === AppMode.PAINT) return;
    if (mode === AppMode.VIEW || mode === AppMode.EDIT) {
      setSelections([{ dateStr, employeeId }]);
      setMode(AppMode.EDIT);
      setShowShiftEditor(true);
    } else if (mode === AppMode.SWAP) {
      const isAlreadySelected = selections.some(s => s.dateStr === dateStr && s.employeeId === employeeId);
      
      if (isAlreadySelected) {
        setSelections(prev => prev.filter(s => !(s.dateStr === dateStr && s.employeeId === employeeId)));
      } else {
        if (selections.length < 2) {
          setSelections(prev => [...prev, { dateStr, employeeId }]);
        } else {
          setSelections(prev => [prev[0], { dateStr, employeeId }]);
        }
      }
    }
  };

  const handleAddShift = (shiftId: string, note?: string) => {
    if (selections.length !== 1) return;
    const { dateStr, employeeId } = selections[0];

    const newEntry: ScheduleEntry = {
      id: crypto.randomUUID(),
      dateStr,
      employeeId,
      shiftTypeId: shiftId,
      ...(note ? { note } : {}),
    };

    const shift = shifts.find(s => s.id === shiftId);
    const emp = employees.find(e => e.id === employeeId);

    enqueueSyncOp({
      id: crypto.randomUUID(),
      createdAt: Date.now(),
      type: 'ADD_SCHEDULE_ENTRIES',
      entries: [newEntry],
      history: createHistoryPayload(
        'CREATE',
        `Atribuiu ${shift?.code} a ${emp?.name} em ${dateStr}${note ? ` (${note})` : ''}`
      ),
    });
  };

  const handleUpdateEntry = (entryId: string, shiftTypeId: string, note?: string) => {
    if (selections.length !== 1) return;
    const { dateStr, employeeId } = selections[0];

    const shift = shifts.find((s) => s.id === shiftTypeId);
    const emp = employees.find((e) => e.id === employeeId);
    const cleanNote = note?.trim();

    enqueueSyncOp({
      id: crypto.randomUUID(),
      createdAt: Date.now(),
      type: 'UPDATE_SCHEDULE_ENTRY',
      entryId,
      dateStr,
      employeeId,
      shiftTypeId,
      ...(cleanNote ? { note: cleanNote } : {}),
      history: createHistoryPayload(
        'UPDATE',
        `Editou serviço de ${emp?.name} em ${dateStr}: ${shift?.code || shiftTypeId}${cleanNote ? ` (${cleanNote})` : ' (sem nota)'}`
      ),
    });
  };

  const handleAddDiligencia = (name: string) => {
    const clean = name.trim();
    if (!clean) return;
    enqueueSyncOp({
      id: crypto.randomUUID(),
      createdAt: Date.now(),
      type: 'ADD_DILIGENCIA',
      name: clean,
      history: createHistoryPayload('CREATE', `Adicionou tipo de diligência "${clean}"`),
    });
  };

  const handleRenameDiligencia = (oldName: string, newName: string) => {
    const cleanNew = newName.trim();
    if (!cleanNew || cleanNew === oldName) return;
    enqueueSyncOp({
      id: crypto.randomUUID(),
      createdAt: Date.now(),
      type: 'RENAME_DILIGENCIA',
      oldName,
      newName: cleanNew,
      history: createHistoryPayload('UPDATE', `Renomeou diligência "${oldName}" para "${cleanNew}"`),
    });
  };

  const handleDeleteDiligencia = (name: string) => {
    enqueueSyncOp({
      id: crypto.randomUUID(),
      createdAt: Date.now(),
      type: 'DELETE_DILIGENCIA',
      name,
      history: createHistoryPayload('DELETE', `Removeu tipo de diligência "${name}"`),
    });
  };

  const handleRemoveEntry = (entryId: string, dateStr?: string, employeeId?: string) => {
    let targetDate = dateStr;
    let targetEmpId = employeeId;

    if (!targetDate || !targetEmpId) {
      if (selections.length !== 1) return;
      targetDate = selections[0].dateStr;
      targetEmpId = selections[0].employeeId;
    }

    const emp = employees.find(e => e.id === targetEmpId);
    enqueueSyncOp({
      id: crypto.randomUUID(),
      createdAt: Date.now(),
      type: 'REMOVE_SCHEDULE_ENTRY',
      entryId,
      dateStr: targetDate,
      employeeId: targetEmpId,
      history: createHistoryPayload(
        'DELETE',
        `Removeu turno de ${emp?.name} em ${targetDate}`
      ),
    });
  };

  const handleCopyDay = (dateStr: string) => {
    const dayEntries: ScheduleEntry[] = [];
    Object.values(schedule).flat().forEach(e => {
        if (e.dateStr === dateStr) dayEntries.push(e);
    });
    setClipboardDay({ dateStr, entries: dayEntries });
  };

  const handlePasteDay = (targetDateStr: string) => {
    if (!clipboardDay) return;
    if (!confirm(`Substituir a escala de ${targetDateStr} pela de ${clipboardDay.dateStr}?`)) return;

    const newEntries: ScheduleEntry[] = clipboardDay.entries.map(entry => ({
      ...entry,
      id: crypto.randomUUID(),
      dateStr: targetDateStr,
    }));

    enqueueSyncOp({
      id: crypto.randomUUID(),
      createdAt: Date.now(),
      type: 'REPLACE_DAY_ENTRIES',
      dateStr: targetDateStr,
      entries: newEntries,
      history: createHistoryPayload(
        'UPDATE',
        `Colou escala de ${clipboardDay.dateStr} em ${targetDateStr}`
      ),
    });
  };

  const executeSwap = (petitionerIndex: number) => {
    if (selections.length !== 2) return;
    
    const petitionerSel = selections[petitionerIndex];
    const acceptorSel = selections[petitionerIndex === 0 ? 1 : 0];

    const keyP = `${petitionerSel.dateStr}_${petitionerSel.employeeId}`;
    const empP = employees.find(e => e.id === petitionerSel.employeeId);
    const empA = employees.find(e => e.id === acceptorSel.employeeId);

    // CHECK FOR PERMUTA (Same Day)
    if (petitionerSel.dateStr === acceptorSel.dateStr) {
      enqueueSyncOp({
        id: crypto.randomUUID(),
        createdAt: Date.now(),
        type: 'SWAP_SAME_DAY',
        dateStr: petitionerSel.dateStr,
        petitionerEmployeeId: petitionerSel.employeeId,
        acceptorEmployeeId: acceptorSel.employeeId,
        history: createHistoryPayload(
          'SWAP',
          `Permuta entre ${empP?.name} e ${empA?.name} em ${petitionerSel.dateStr}`
        ),
      });
      setSelections([]);
      setMode(AppMode.VIEW);
      return;
    }

    const entriesP = schedule[keyP] || [];
    const realEntriesP = entriesP.filter(e => e.shiftTypeId !== 'folga_troca');
    if (realEntriesP.length === 0) {
      alert("O peticionário não tem turno para trocar!");
      return;
    }

    const generatedIds = realEntriesP.map(() => crypto.randomUUID());

    enqueueSyncOp({
      id: crypto.randomUUID(),
      createdAt: Date.now(),
      type: 'SWAP_CROSS_DAY',
      petitionerDateStr: petitionerSel.dateStr,
      petitionerEmployeeId: petitionerSel.employeeId,
      acceptorDateStr: acceptorSel.dateStr,
      acceptorEmployeeId: acceptorSel.employeeId,
      generatedIds,
      history: createHistoryPayload(
        'SWAP',
        `Troca entre ${empP?.name} (${petitionerSel.dateStr}) e ${empA?.name} (${acceptorSel.dateStr})`
      ),
    });

    setSelections([]);
    setMode(AppMode.VIEW);
  };

  const handleGenerateSchedule = async (selectedEmpIds: string[], startDate: string, endDate: string, pattern: string) => {
    setIsGenerating(true);
    try {
      const start = new Date(startDate);
      const end = new Date(endDate);
      const diffTime = Math.abs(end.getTime() - start.getTime());
      const daysCount = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;

      if (daysCount <= 0) throw new Error("Invalid date range");

      const generated = generatePatternSchedule(
        selectedEmpIds, 
        startDate, 
        daysCount, 
        activeEmployees, 
        shifts, 
        pattern
      );

      enqueueSyncOp({
        id: crypto.randomUUID(),
        createdAt: Date.now(),
        type: 'UPSERT_CELL_ENTRIES',
        entries: generated,
        history: createHistoryPayload(
          'GENERATE',
          `Gerou escala de ${startDate} a ${endDate} com padrão ${pattern}`
        ),
      });

      setShowGeneratorModal(false);
      
      if (viewMode === 'custom') {
        setCustomStartDate(startDate);
        setCustomEndDate(endDate);
      } else {
        const startMonth = new Date(startDate);
        if (startMonth.getMonth() !== currentDate.getMonth() || startMonth.getFullYear() !== currentDate.getFullYear()) {
           setCurrentDate(startMonth);
        }
      }
    } catch (e: any) {
      console.error(e);
      alert(`Erro ao gerar escala: ${e.message}`);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleExport = (format: 'excel' | 'pdf') => {
    const days = viewMode === 'month' ? getDaysInMonth(currentDate) : getDaysInRange(customStartDate, customEndDate);
    const fileName = `escala_${viewMode === 'month' ? currentDate.toISOString().slice(0, 7) : 'custom'}`;
    const title = viewMode === 'month' 
        ? `Escala - ${currentDate.toLocaleString('pt-PT', { month: 'long', year: 'numeric' })}`
        : `Escala - ${new Date(customStartDate).toLocaleDateString('pt-PT')} a ${new Date(customEndDate).toLocaleDateString('pt-PT')}`;

    const empsToExport = displayedEmployees.length > 0 ? displayedEmployees : activeEmployees;
    if (format === 'excel') {
        exportToExcel(days, empsToExport, shifts, schedule, fileName);
    } else {
        exportToPDF(days, empsToExport, shifts, schedule, fileName, title);
    }
  };

  const clearSchedule = () => {
    const password = prompt("Para limpar a escala, introduza a palavra-passe:");
    if (password === "hev869xu") {
        if(confirm("Tem a certeza que deseja limpar toda a escala? Esta ação é irreversível e afetará todos os utilizadores.")) {
          enqueueSyncOp({
            id: crypto.randomUUID(),
            createdAt: Date.now(),
            type: 'CLEAR_SCHEDULE',
            history: createHistoryPayload('CLEAR', 'Limpou toda a escala'),
          });
        }
    } else if (password !== null) {
        alert("Palavra-passe incorreta.");
    }
  };

  const handleSaveEmployee = (updatedEmp: Employee) => {
    const oldEmp = employees.find(e => e.id === updatedEmp.id);
    let history: HistoryLog | undefined;
    if (oldEmp && oldEmp.isActive !== false && updatedEmp.isActive === false) {
      history = createHistoryPayload('UPDATE', `Desativou funcionário ${updatedEmp.name} (saiu da empresa)`);
    } else if (oldEmp && oldEmp.isActive === false && updatedEmp.isActive !== false) {
      history = createHistoryPayload('UPDATE', `Reativou funcionário ${updatedEmp.name}`);
    } else if (!oldEmp) {
      history = createHistoryPayload('CREATE', `Adicionou funcionário ${updatedEmp.name}`);
    } else {
      history = createHistoryPayload('UPDATE', `Atualizou dados do funcionário ${updatedEmp.name}`);
    }

    enqueueSyncOp({
      id: crypto.randomUUID(),
      createdAt: Date.now(),
      type: 'UPSERT_EMPLOYEE',
      employee: updatedEmp,
      history,
    });
  };

  const handleDeleteEmployee = (id: string) => {
    const target = employees.find(e => e.id === id);
    if(confirm('Tem a certeza que deseja remover este funcionário?')) {
      enqueueSyncOp({
        id: crypto.randomUUID(),
        createdAt: Date.now(),
        type: 'DELETE_EMPLOYEE',
        employeeId: id,
        history: createHistoryPayload('DELETE', `Removeu funcionário ${target?.name || id}`),
      });
    }
  };

  const handleReorderEmployee = (fromIndex: number, toIndex: number) => {
    const movedEmp = employees[fromIndex];
    const targetEmp = employees[toIndex];
    if (!movedEmp || !targetEmp || movedEmp.id === targetEmp.id) return;

    enqueueSyncOp({
      id: crypto.randomUUID(),
      createdAt: Date.now(),
      type: 'REORDER_EMPLOYEE',
      movedEmployeeId: movedEmp.id,
      targetEmployeeId: targetEmp.id,
      position: fromIndex < toIndex ? 'after' : 'before',
    });
  };

  const handleSaveShift = (updatedShift: ShiftType) => {
    enqueueSyncOp({
      id: crypto.randomUUID(),
      createdAt: Date.now(),
      type: 'UPSERT_SHIFT',
      shift: updatedShift,
    });
  };

  const handleDeleteShift = (id: string) => {
    if(confirm('Tem a certeza que deseja eliminar este tipo de turno?')) {
      enqueueSyncOp({
        id: crypto.randomUUID(),
        createdAt: Date.now(),
        type: 'DELETE_SHIFT',
        shiftId: id,
      });
    }
  };

  if (authLoading) {
    return (
        <div className="flex h-screen items-center justify-center bg-slate-50">
            <Loader2 className="animate-spin text-indigo-600" size={48} />
        </div>
    );
  }

  if (!user) {
    return <Login />;
  }

  if (isLoading) {
    return (
        <div className="flex h-screen items-center justify-center bg-slate-50 flex-col gap-4">
            <Loader2 className="animate-spin text-indigo-600" size={48} />
            <p className="text-slate-500 font-medium animate-pulse">A carregar escala da nuvem...</p>
        </div>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-slate-50 text-slate-800 font-sans">
      
      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-3 py-2 sm:px-6 sm:py-3 flex flex-col md:flex-row items-center justify-between shadow-xs flex-shrink-0 z-40 gap-2 sm:gap-4">
        
        {/* Top bar on mobile / Left area on desktop */}
        <div className="w-full md:w-auto flex items-center justify-between gap-3 min-w-fit">
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="bg-indigo-600 p-1.5 sm:p-2 rounded-lg text-white">
              <CalendarIcon size={20} className="sm:w-6 sm:h-6" />
            </div>
            <div>
              <div className="flex items-center gap-1.5 sm:gap-2">
                <h1 className="text-base sm:text-xl font-bold text-slate-900 tracking-tight leading-none">
                  Escala de Serviço
                </h1>
                <button
                  type="button"
                  onClick={() => openHistoryModal('versions')}
                  className="text-[10px] sm:text-xs font-semibold px-1.5 py-0.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 border border-indigo-200/60 rounded-md leading-none transition-colors cursor-pointer flex items-center gap-1"
                  title="Ver versões, atualizações e histórico"
                >
                  <span>v{APP_VERSION}</span>
                </button>
                {birthdayEmployees.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowBirthdayModal(true)}
                    className="text-[10px] font-bold px-1.5 py-0.5 bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 rounded-md leading-none transition-colors cursor-pointer flex items-center gap-1"
                    title={`Aniversário hoje: ${birthdayEmployees.map((e) => e.name).join(', ')}`}
                  >
                    <Cake size={11} />
                    <span className="hidden sm:inline">{birthdayEmployees.length}</span>
                  </button>
                )}
              </div>
              <div className="flex items-center gap-1.5 mt-0.5">
                  <p className="text-[10px] text-slate-500 font-medium hidden xs:inline">Gestão de Serviço</p>
                  {/* Cloud / Real-time Sync Indicator */}
                  <div
                    className="flex items-center gap-1 bg-slate-100 px-1.5 py-0.5 rounded-full"
                    title={
                      isSaving
                        ? 'A sincronizar alterações com a nuvem...'
                        : pendingOps.length > 0
                        ? `${pendingOps.length} alteração(ões) guardada(s) localmente a aguardar ligação`
                        : cloudStatus === 'connected'
                        ? 'Sincronização instantânea em tempo real ativa'
                        : 'Sem ligação — alterações guardadas localmente'
                    }
                  >
                    {isSaving ? (
                      <RefreshCw size={10} className="animate-spin text-indigo-500" />
                    ) : pendingOps.length > 0 ? (
                      <CloudOff size={10} className="text-amber-500" />
                    ) : cloudStatus === 'connected' ? (
                      <Cloud size={10} className="text-emerald-500" />
                    ) : (
                      <CloudOff size={10} className="text-slate-400" />
                    )}
                    <span className="text-[9px] font-bold text-slate-600">
                      {isSaving
                        ? 'A sincronizar...'
                        : pendingOps.length > 0
                        ? `Pendente (${pendingOps.length})`
                        : cloudStatus === 'connected'
                        ? 'Online'
                        : 'Offline'}
                    </span>
                  </div>
              </div>
            </div>
          </div>

          {/* Mobile top action buttons (Gerar + Menu) */}
          <div className="flex items-center gap-1.5 md:hidden">
            <button 
              onClick={() => setShowGeneratorModal(true)}
              disabled={isGenerating}
              className="flex items-center gap-1 bg-gradient-to-r from-emerald-500 to-teal-600 text-white px-2.5 py-1.5 rounded-lg text-xs font-semibold shadow-xs active:scale-95 transition-all disabled:opacity-70"
            >
              {isGenerating ? <RefreshCw className="animate-spin" size={13} /> : <Wand2 size={13} />}
              <span>Gerar</span>
            </button>
            <button
              onClick={() => setShowMobileMenu(!showMobileMenu)}
              className="p-1.5 text-slate-600 hover:text-indigo-600 hover:bg-slate-100 rounded-lg transition border border-slate-200 active:scale-95"
              title="Menu de Opções"
            >
              {showMobileMenu ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>

        {/* Central Controls (Date Navigation) */}
        <div className="w-full md:w-auto flex items-center justify-center">
            <DateNavigation 
              currentDate={currentDate} 
              onDateChange={setCurrentDate} 
              viewMode={viewMode}
              onViewModeChange={setViewMode}
              customStartDate={customStartDate}
              customEndDate={customEndDate}
              onCustomRangeChange={(s, e) => {
                setCustomStartDate(s);
                setCustomEndDate(e);
              }}
            />
        </div>

        {/* Desktop Right Controls */}
        <div className="hidden md:flex items-center gap-3">
           
           <div className="flex bg-slate-50 rounded-lg p-0.5 border border-slate-200">
             <button 
               onClick={() => setShowEmployeeManager(true)}
               className="flex items-center gap-2 text-slate-600 hover:text-indigo-600 hover:bg-slate-100 px-3 py-2 rounded-md transition text-sm font-medium"
               title="Gerir Equipa"
             >
               <Users size={16} />
               <span className="hidden xl:inline">Equipa</span>
             </button>
             <div className="w-px bg-slate-200 my-1"></div>
             <button 
               onClick={() => setShowShiftManager(true)}
               className="flex items-center gap-2 text-slate-600 hover:text-indigo-600 hover:bg-slate-100 px-3 py-2 rounded-md transition text-sm font-medium"
               title="Gerir Tipos de Turno"
             >
               <Clock size={16} />
               <span className="hidden xl:inline">Turnos</span>
             </button>
             <div className="w-px bg-slate-200 my-1"></div>
             <button 
               onClick={() => handleOpenDailyReport(toISODate(currentDate))}
               className="flex items-center gap-2 text-slate-600 hover:text-indigo-600 hover:bg-slate-100 px-3 py-2 rounded-md transition text-sm font-medium"
               title="Consultar Escala de Serviço Diária (Folha Aprovada)"
             >
               <FileText size={16} />
               <span className="hidden xl:inline">Folha Diária</span>
             </button>
           </div>

           <div className="h-6 w-px bg-slate-200"></div>

           <div className="bg-slate-100 rounded-lg p-1 flex border border-slate-200">
             <button 
                onClick={() => { setMode(AppMode.VIEW); setSelections([]); setShowShiftEditor(false); }}
                className={`px-3 py-1.5 text-xs font-bold rounded-md transition-all ${mode !== AppMode.SWAP ? 'bg-white shadow-xs text-indigo-600' : 'text-slate-500 hover:text-slate-700'}`}
             >
               Editar
             </button>
             <button 
                onClick={() => { setMode(AppMode.SWAP); setSelections([]); setShowShiftEditor(false); setShowPaintBar(false); }}
                className={`px-3 py-1.5 text-xs font-bold rounded-md transition-all flex items-center gap-1 ${mode === AppMode.SWAP ? 'bg-indigo-600 shadow-xs text-white' : 'text-slate-500 hover:text-slate-700'}`}
             >
               <ArrowLeftRight size={14} />
               Trocas
             </button>
           </div>

          <div className="h-6 w-px bg-slate-200 mx-1"></div>
          
          <div className="flex bg-slate-50 rounded-lg p-0.5 border border-slate-200">
             <button 
               onClick={() => handleExport('excel')}
               className="p-2 text-emerald-600 hover:bg-emerald-50 rounded-md transition"
               title="Exportar Excel"
             >
               <FileSpreadsheet size={20} />
             </button>
             <div className="w-px bg-slate-200 my-1"></div>
             <button 
               onClick={() => handleExport('pdf')}
               className="p-2 text-red-600 hover:bg-red-50 rounded-md transition"
               title="Exportar PDF"
             >
               <FileText size={20} />
             </button>
          </div>

          <div className="h-6 w-px bg-slate-200 mx-1"></div>
          
          <button 
            onClick={logout}
            className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition"
            title="Sair"
          >
            <LogOut size={20} />
          </button>

          <button 
            onClick={clearSchedule}
            className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition"
            title="Limpar Escala (Cuidado!)"
          >
            <Eraser size={20} />
          </button>
          
          <button
            onClick={async () => {
                if (confirm("Deseja recuperar a versão local dos dados? Isto irá substituir o que está na nuvem pela cópia guardada neste dispositivo.")) {
                    try {
                        const savedEmp = localStorage.getItem(STORAGE_KEY_EMPLOYEES);
                        const savedShifts = localStorage.getItem(STORAGE_KEY_SHIFTS);
                        const savedSch = localStorage.getItem(STORAGE_KEY_SCHEDULE);
                        
                        const nextEmp = savedEmp ? JSON.parse(savedEmp) : employees;
                        const nextShifts = savedShifts ? mergeDefaultShifts(JSON.parse(savedShifts)) : shifts;
                        const nextSch = savedSch ? JSON.parse(savedSch) : schedule;

                        setCloudEmployees(nextEmp);
                        setCloudShifts(nextShifts);
                        setChunkCloudSchedule(nextSch);
                        setLegacyCloudSchedule({});
                        pendingOpsRef.current = [];
                        persistPendingOps([]);
                        setPendingOps([]);

                        if (isCloudConfigured()) {
                          await saveDataToCloud(nextEmp, nextSch, nextShifts, null);
                        }
                        
                        alert("Dados locais recuperados e sincronizados com sucesso!");
                    } catch (e) {
                        alert("Erro ao recuperar dados locais.");
                        console.error(e);
                    }
                }
            }}
            className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition"
            title="Recuperar Cópia Local"
          >
            <RotateCcw size={20} />
          </button>

          <button 
            onClick={() => setShowGeneratorModal(true)}
            disabled={isGenerating}
            className="flex items-center gap-2 bg-gradient-to-r from-emerald-500 to-teal-600 text-white px-4 py-2 rounded-lg text-sm font-semibold shadow-lg shadow-emerald-900/10 hover:shadow-emerald-900/20 hover:scale-[1.02] transition-all disabled:opacity-70 disabled:cursor-not-allowed"
          >
             {isGenerating ? <RefreshCw className="animate-spin" size={16} /> : <Wand2 size={16} />}
             <span className="hidden sm:inline">Gerar Escala</span>
          </button>
        </div>
      </header>

      {/* Mobile Drawer / Actions Menu */}
      {showMobileMenu && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs z-50 md:hidden flex flex-col justify-end">
          <div className="bg-white rounded-t-2xl p-4 space-y-3 max-h-[85vh] overflow-y-auto animate-in slide-in-from-bottom duration-200">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <span className="font-bold text-slate-800 text-sm">Opções e Ferramentas</span>
              <button 
                onClick={() => setShowMobileMenu(false)}
                className="p-1 hover:bg-slate-100 rounded-full text-slate-400"
              >
                <X size={18} />
              </button>
            </div>

            {/* Mode Toggle in Mobile Drawer */}
            <div className="bg-slate-100 rounded-lg p-1 flex border border-slate-200">
              <button 
                 onClick={() => { setMode(AppMode.VIEW); setSelections([]); setShowShiftEditor(false); setShowMobileMenu(false); }}
                 className={`flex-1 py-2 text-xs font-bold rounded-md transition-all ${mode !== AppMode.SWAP ? 'bg-white shadow-xs text-indigo-600' : 'text-slate-500'}`}
              >
                Modo Editar
              </button>
              <button 
                 onClick={() => { setMode(AppMode.SWAP); setSelections([]); setShowShiftEditor(false); setShowPaintBar(false); setShowMobileMenu(false); }}
                 className={`flex-1 py-2 text-xs font-bold rounded-md transition-all flex items-center justify-center gap-1 ${mode === AppMode.SWAP ? 'bg-indigo-600 shadow-xs text-white' : 'text-slate-500'}`}
              >
                <ArrowLeftRight size={14} />
                Modo Trocas
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button 
                onClick={() => { handleOpenDailyReport(toISODate(currentDate)); setShowMobileMenu(false); }}
                className="col-span-2 flex items-center gap-2 p-3 rounded-xl border border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100/70 text-indigo-900 font-bold text-xs text-left shadow-xs"
              >
                <FileText size={16} className="text-indigo-600 shrink-0" />
                <div className="flex flex-col">
                  <span>Escala Diária (Folha Aprovada)</span>
                  <span className="text-[10px] text-indigo-600/80 font-normal">Consulta oficial com formato de impressão</span>
                </div>
              </button>
              <button 
                onClick={() => { setShowEmployeeManager(true); setShowMobileMenu(false); }}
                className="flex items-center gap-2 p-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-xs text-left"
              >
                <Users size={16} className="text-indigo-600" />
                <span>Gerir Equipa</span>
              </button>
              <button 
                onClick={() => { setShowShiftManager(true); setShowMobileMenu(false); }}
                className="flex items-center gap-2 p-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-xs text-left"
              >
                <Clock size={16} className="text-indigo-600" />
                <span>Gerir Turnos</span>
              </button>
              <button 
                onClick={() => { handleExport('excel'); setShowMobileMenu(false); }}
                className="flex items-center gap-2 p-3 rounded-xl border border-slate-200 hover:bg-emerald-50 text-slate-700 font-semibold text-xs text-left"
              >
                <FileSpreadsheet size={16} className="text-emerald-600" />
                <span>Exportar Excel</span>
              </button>
              <button 
                onClick={() => { handleExport('pdf'); setShowMobileMenu(false); }}
                className="flex items-center gap-2 p-3 rounded-xl border border-slate-200 hover:bg-red-50 text-slate-700 font-semibold text-xs text-left"
              >
                <FileText size={16} className="text-red-600" />
                <span>Exportar PDF</span>
              </button>
              <button 
                onClick={() => { logout(); setShowMobileMenu(false); }}
                className="col-span-2 flex items-center justify-center gap-2 p-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-xs"
              >
                <LogOut size={16} className="text-slate-500" />
                <span>Terminar Sessão</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 overflow-hidden p-1.5 sm:p-4 relative flex flex-col">
        {cloudStatus === 'offline' && !isSaving && (
             <div className="bg-amber-50 border border-amber-200 text-amber-800 text-xs px-3 py-1.5 mb-1.5 rounded-lg flex items-center gap-2">
                <Info size={14} className="shrink-0" />
                <span className="text-[11px] sm:text-xs">
                  Modo offline: Alterações guardadas apenas neste dispositivo.
                </span>
             </div>
        )}

        {/* Mobile clipboard banner if a day was copied */}
        {clipboardDay && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs px-3 py-1.5 mb-2 rounded-lg flex items-center justify-between shadow-xs">
            <span className="font-medium text-[11px] sm:text-xs">
              Escala de <b>{clipboardDay.dateStr}</b> copiada ({clipboardDay.entries.length} serviços). Toque em "Colar" no dia pretendido.
            </span>
            <button
              onClick={() => setClipboardDay(null)}
              className="text-emerald-700 hover:text-emerald-900 font-bold text-xs ml-2 px-1.5 py-0.5 rounded hover:bg-emerald-100"
            >
              Cancelar
            </button>
          </div>
        )}

        {/* Toolbar: Info + Employee Filter + View Switcher */}
        <div className="mb-2 px-1 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
          <div className="font-semibold text-slate-700 truncate">
            {viewMode === 'month' ? (
                <>Visualizando: {currentDate.toLocaleString('pt-PT', { month: 'long', year: 'numeric' })}</>
            ) : (
                <>Período: {new Date(customStartDate).toLocaleDateString('pt-PT')} a {new Date(customEndDate).toLocaleDateString('pt-PT')}</>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 ml-auto">
            {/* Compact Toggle for Paint Mode Palette (Minimized by default) */}
            {scheduleViewMode === 'grid' && (
              <button
                type="button"
                onClick={handleTogglePaintBar}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-1.5 transition-all cursor-pointer ${
                  showPaintBar || mode === AppMode.PAINT
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-300 hover:text-indigo-600 hover:bg-indigo-50/40'
                }`}
                title={
                  showPaintBar
                    ? 'Minimizar paleta do Modo Pintar'
                    : 'Abrir paleta do Modo Pintar (atribuição rápida)'
                }
              >
                <Paintbrush size={13} />
                <span className="hidden xs:inline">Pintar</span>
              </button>
            )}

            {/* Employee Filter (Multi-Select) */}
            <EmployeeFilterMultiSelect
              employees={activeEmployees}
              selectedIds={selectedEmployeeIds}
              onChange={setSelectedEmployeeIds}
            />

            {/* View Mode Switcher (Grid vs Agenda) */}
            <div className="flex bg-slate-100 p-0.5 rounded-lg border border-slate-200">
              <button
                onClick={() => setScheduleViewMode('grid')}
                className={`px-2 py-1 rounded text-xs font-bold flex items-center gap-1 transition-all ${
                  scheduleViewMode === 'grid' ? 'bg-white text-indigo-600 shadow-xs' : 'text-slate-500 hover:text-slate-700'
                }`}
                title="Vista Grelha (Tabela)"
              >
                <LayoutGrid size={13} />
                <span className="hidden xs:inline">Grelha</span>
              </button>
              <button
                onClick={() => {
                  if (mode === AppMode.PAINT) setMode(AppMode.VIEW);
                  setShowPaintBar(false);
                  setScheduleViewMode('agenda');
                }}
                className={`px-2 py-1 rounded text-xs font-bold flex items-center gap-1 transition-all ${
                  scheduleViewMode === 'agenda' ? 'bg-white text-indigo-600 shadow-xs' : 'text-slate-500 hover:text-slate-700'
                }`}
                title="Vista Agenda (Lista Móvel)"
              >
                <List size={13} />
                <span className="hidden xs:inline">Agenda</span>
              </button>
            </div>
          </div>
        </div>

        {/* Paint Mode Palette Bar (Grid View — shown only when user expands it) */}
        {scheduleViewMode === 'grid' && showPaintBar && (
          <PaintToolbar
            shifts={shifts}
            isPaintMode={mode === AppMode.PAINT}
            activeBrush={activeBrush}
            conflictMode={conflictMode}
            onTogglePaintMode={handleTogglePaintMode}
            onExitPaintMode={handleExitPaintMode}
            onSelectBrush={handleSelectBrush}
            onChangeConflictMode={setConflictMode}
            onMinimize={handleMinimizePaintBar}
          />
        )}

        {/* Schedule Display (Grid or Mobile Agenda) */}
        <div className="flex-1 overflow-hidden">
          {scheduleViewMode === 'grid' ? (
            <ScheduleGrid 
              days={displayedDays}
              employees={displayedEmployees}
              shifts={shifts}
              schedule={schedule}
              selections={selections}
              mode={mode}
              onCellClick={handleCellClick}
              onCopyDay={handleCopyDay}
              onPasteDay={handlePasteDay}
              clipboardDay={clipboardDay?.dateStr}
              onOpenDailyReport={handleOpenDailyReport}
              activeBrush={activeBrush}
              conflictMode={conflictMode}
              onBatchPaintCommit={handleBatchPaintCommit}
            />
          ) : (
            <ScheduleAgendaView
              days={displayedDays}
              employees={displayedEmployees}
              shifts={shifts}
              schedule={schedule}
              selections={selections}
              mode={mode}
              selectedEmployeeIds={selectedEmployeeIds}
              onCellClick={handleCellClick}
              onCopyDay={handleCopyDay}
              onPasteDay={handlePasteDay}
              clipboardDay={clipboardDay?.dateStr}
              onOpenDailyReport={handleOpenDailyReport}
            />
          )}
        </div>

        {/* Floating Controls */}
        
        {mode === AppMode.SWAP && selections.length === 2 && (
          <SwapControls 
            selectionA={selections[0]}
            selectionB={selections[1]}
            employees={activeEmployees}
            onExecute={executeSwap}
            onCancel={() => setSelections([])}
          />
        )}
        
        {showShiftEditor && selections.length === 1 && (
          <>
            <div className="fixed inset-0 bg-black/20 backdrop-blur-[1px] z-40" onClick={() => setShowShiftEditor(false)}></div>
            <ShiftEditor 
              shifts={shifts}
              currentEntries={activeEntries}
              diligencias={diligencias}
              onAddShift={handleAddShift}
              onUpdateEntry={handleUpdateEntry}
              onRemoveEntry={handleRemoveEntry}
              onAddDiligencia={handleAddDiligencia}
              onRenameDiligencia={handleRenameDiligencia}
              onDeleteDiligencia={handleDeleteDiligencia}
              onClose={() => setShowShiftEditor(false)}
            />
          </>
        )}

        {showEmployeeManager && (
          <EmployeeManager 
            employees={employees}
            onSave={handleSaveEmployee}
            onDelete={handleDeleteEmployee}
            onReorder={handleReorderEmployee}
            onClose={() => setShowEmployeeManager(false)}
          />
        )}

        {showShiftManager && (
            <ShiftManager 
                shifts={shifts}
                diligencias={diligencias}
                onSave={handleSaveShift}
                onDelete={handleDeleteShift}
                onAddDiligencia={handleAddDiligencia}
                onRenameDiligencia={handleRenameDiligencia}
                onDeleteDiligencia={handleDeleteDiligencia}
                onClose={() => setShowShiftManager(false)}
            />
        )}

        {showGeneratorModal && (
            <GeneratorModal 
                employees={activeEmployees}
                onGenerate={handleGenerateSchedule}
                onClose={() => setShowGeneratorModal(false)}
                isGenerating={isGenerating}
            />
        )}

        {showHistoryModal && (
            <HistoryModal
              initialTab={historyModalTab}
              onClose={() => setShowHistoryModal(false)}
            />
        )}

        {showBirthdayModal && birthdayEmployees.length > 0 && (
            <BirthdayModal
              birthdayEmployees={birthdayEmployees}
              onClose={handleDismissBirthdayModal}
            />
        )}

        {showDailyModal && (
            <DailyScheduleModal
                isOpen={showDailyModal}
                onClose={() => setShowDailyModal(false)}
                initialDate={selectedDailyDate}
                employees={activeEmployees}
                shifts={shifts}
                schedule={schedule}
            />
        )}

        {mode === AppMode.SWAP && selections.length < 2 && (
          <div className="absolute top-10 left-1/2 -translate-x-1/2 bg-blue-600 text-white px-4 py-2 rounded-full shadow-xl z-30 text-sm font-medium flex items-center gap-2 animate-bounce-slow pointer-events-none">
            <Info size={16} />
            Selecione {2 - selections.length} célula(s) para efetuar a troca
          </div>
        )}
      </main>
    </div>
  );
};

export default App;