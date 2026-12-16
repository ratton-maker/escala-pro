export interface Employee {
  id: string;
  name: string;
  role: string;
  initials: string;
  category?: string;
  birthDate?: string; // Optional birth date (YYYY-MM-DD)
  activeSince?: string; // Optional start date in ET (YYYY-MM-DD)
  effectiveSince?: string; // Optional effective date (YYYY-MM-DD)
  orgEntryDate?: string; // Optional organization entry date (YYYY-MM-DD)
  isActive?: boolean; // undefined or true = active, false = deactivated (saiu da empresa)
  inactiveDate?: string; // Optional date when employee left (YYYY-MM-DD)
  inactiveReason?: string; // Optional reason for leaving (e.g. 'Saiu da empresa', 'Aposentação')
}

export interface ShiftType {
  id: string;
  code: string; // Short code for display (e.g., "09-17", "FOLGA")
  label: string; // Full name
  color: string; // Background color class or hex
  textColor: string;
  isOffDay: boolean;
}

export interface ScheduleEntry {
  id: string;
  dateStr: string; // YYYY-MM-DD
  employeeId: string;
  shiftTypeId: string;
  note?: string; // For "diligências"
  isLocked?: boolean;
  isSwap?: boolean;
  isExchange?: boolean;
  lastOpId?: string; // Used for idempotent transactional sync on swaps/retries
}

// Helper type for the state
export type ScheduleState = Record<string, ScheduleEntry[]>;

export interface Selection {
  dateStr: string;
  employeeId: string;
}

export interface HistoryLog {
  id: string;
  timestamp: string; // ISO string
  userEmail: string;
  action: 'CREATE' | 'UPDATE' | 'DELETE' | 'SWAP' | 'GENERATE' | 'CLEAR';
  details: string; // Human readable description
}

export enum AppMode {
  VIEW = 'VIEW',
  EDIT = 'EDIT',
  SWAP = 'SWAP', // Mode where user clicks two cells to swap/exchange
  PAINT = 'PAINT' // Mode where user clicks/drags to paint or erase shifts
}

export type PaintBrush =
  | { type: 'shift'; shiftId: string }
  | { type: 'eraser' };

export type PaintConflictMode = 'replace' | 'skip';

export interface PaintCellChange {
  dateStr: string;
  employeeId: string;
  entries: ScheduleEntry[];
}

export type ScheduleSyncOperation =
  | {
      id: string;
      createdAt: number;
      type: 'ADD_SCHEDULE_ENTRIES';
      entries: ScheduleEntry[];
      history?: HistoryLog;
    }
  | {
      id: string;
      createdAt: number;
      type: 'UPDATE_SCHEDULE_ENTRY';
      entryId: string;
      dateStr: string;
      employeeId: string;
      shiftTypeId: string;
      note?: string;
      history?: HistoryLog;
    }
  | {
      id: string;
      createdAt: number;
      type: 'REMOVE_SCHEDULE_ENTRY';
      entryId: string;
      dateStr: string;
      employeeId: string;
      history?: HistoryLog;
    }
  | {
      id: string;
      createdAt: number;
      type: 'REPLACE_DAY_ENTRIES';
      dateStr: string;
      entries: ScheduleEntry[];
      history?: HistoryLog;
    }
  | {
      id: string;
      createdAt: number;
      type: 'UPSERT_CELL_ENTRIES';
      entries: ScheduleEntry[];
      history?: HistoryLog;
    }
  | {
      id: string;
      createdAt: number;
      type: 'BATCH_PAINT_CELLS';
      cells: PaintCellChange[];
      history?: HistoryLog;
    }
  | {
      id: string;
      createdAt: number;
      type: 'SWAP_SAME_DAY';
      dateStr: string;
      petitionerEmployeeId: string;
      acceptorEmployeeId: string;
      history?: HistoryLog;
    }
  | {
      id: string;
      createdAt: number;
      type: 'SWAP_CROSS_DAY';
      petitionerDateStr: string;
      petitionerEmployeeId: string;
      acceptorDateStr: string;
      acceptorEmployeeId: string;
      generatedIds: string[];
      history?: HistoryLog;
    }
  | {
      id: string;
      createdAt: number;
      type: 'CLEAR_SCHEDULE';
      history?: HistoryLog;
    };

export type EmployeeSyncOperation =
  | {
      id: string;
      createdAt: number;
      type: 'UPSERT_EMPLOYEE';
      employee: Employee;
      history?: HistoryLog;
    }
  | {
      id: string;
      createdAt: number;
      type: 'DELETE_EMPLOYEE';
      employeeId: string;
      history?: HistoryLog;
    }
  | {
      id: string;
      createdAt: number;
      type: 'REORDER_EMPLOYEE';
      movedEmployeeId: string;
      targetEmployeeId: string;
      position: 'before' | 'after';
      history?: HistoryLog;
    };

export type ShiftSyncOperation =
  | {
      id: string;
      createdAt: number;
      type: 'UPSERT_SHIFT';
      shift: ShiftType;
      history?: HistoryLog;
    }
  | {
      id: string;
      createdAt: number;
      type: 'DELETE_SHIFT';
      shiftId: string;
      history?: HistoryLog;
    };

export type DiligenciaSyncOperation =
  | {
      id: string;
      createdAt: number;
      type: 'ADD_DILIGENCIA';
      name: string;
      history?: HistoryLog;
    }
  | {
      id: string;
      createdAt: number;
      type: 'RENAME_DILIGENCIA';
      oldName: string;
      newName: string;
      history?: HistoryLog;
    }
  | {
      id: string;
      createdAt: number;
      type: 'DELETE_DILIGENCIA';
      name: string;
      history?: HistoryLog;
    };

export type SyncOperation =
  | ScheduleSyncOperation
  | EmployeeSyncOperation
  | ShiftSyncOperation
  | DiligenciaSyncOperation;