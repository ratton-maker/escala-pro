import {
  DiligenciaSyncOperation,
  Employee,
  EmployeeSyncOperation,
  ScheduleEntry,
  ScheduleState,
  ScheduleSyncOperation,
  ShiftSyncOperation,
  ShiftType,
  SyncOperation,
} from '../types';

/**
 * Recursively removes keys with `undefined` values so Firestore never rejects payloads.
 */
export function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const cleaned: Record<string, any> = {};
    Object.entries(value as Record<string, any>).forEach(([k, v]) => {
      if (v !== undefined) {
        cleaned[k] = stripUndefined(v);
      }
    });
    return cleaned as T;
  }
  return value;
}

export function isScheduleOp(op: SyncOperation): op is ScheduleSyncOperation {
  return (
    op.type === 'ADD_SCHEDULE_ENTRIES' ||
    op.type === 'UPDATE_SCHEDULE_ENTRY' ||
    op.type === 'REMOVE_SCHEDULE_ENTRY' ||
    op.type === 'REPLACE_DAY_ENTRIES' ||
    op.type === 'UPSERT_CELL_ENTRIES' ||
    op.type === 'BATCH_PAINT_CELLS' ||
    op.type === 'SWAP_SAME_DAY' ||
    op.type === 'SWAP_CROSS_DAY' ||
    op.type === 'CLEAR_SCHEDULE'
  );
}

export function isEmployeeOp(op: SyncOperation): op is EmployeeSyncOperation {
  return (
    op.type === 'UPSERT_EMPLOYEE' ||
    op.type === 'DELETE_EMPLOYEE' ||
    op.type === 'REORDER_EMPLOYEE'
  );
}

export function isShiftOp(op: SyncOperation): op is ShiftSyncOperation {
  return op.type === 'UPSERT_SHIFT' || op.type === 'DELETE_SHIFT';
}

export function isDiligenciaOp(op: SyncOperation): op is DiligenciaSyncOperation {
  return (
    op.type === 'ADD_DILIGENCIA' ||
    op.type === 'RENAME_DILIGENCIA' ||
    op.type === 'DELETE_DILIGENCIA'
  );
}

/**
 * Returns sorted list of YYYY-MM month document IDs affected by a schedule operation,
 * or 'ALL' if all existing schedule months are affected (e.g. CLEAR_SCHEDULE).
 */
export function getAffectedMonths(op: ScheduleSyncOperation): string[] | 'ALL' {
  const months = new Set<string>();
  switch (op.type) {
    case 'ADD_SCHEDULE_ENTRIES':
    case 'UPSERT_CELL_ENTRIES':
      op.entries.forEach((e) => {
        if (e.dateStr && e.dateStr.length >= 7) {
          months.add(e.dateStr.substring(0, 7));
        }
      });
      return Array.from(months).sort();
    case 'BATCH_PAINT_CELLS':
      op.cells.forEach((c) => {
        if (c.dateStr && c.dateStr.length >= 7) {
          months.add(c.dateStr.substring(0, 7));
        }
      });
      return Array.from(months).sort();
    case 'UPDATE_SCHEDULE_ENTRY':
    case 'REMOVE_SCHEDULE_ENTRY':
      if (op.dateStr && op.dateStr.length >= 7) {
        months.add(op.dateStr.substring(0, 7));
      }
      return Array.from(months).sort();
    case 'REPLACE_DAY_ENTRIES':
      if (op.dateStr && op.dateStr.length >= 7) {
        months.add(op.dateStr.substring(0, 7));
      }
      return Array.from(months).sort();
    case 'SWAP_SAME_DAY':
      if (op.dateStr && op.dateStr.length >= 7) {
        months.add(op.dateStr.substring(0, 7));
      }
      return Array.from(months).sort();
    case 'SWAP_CROSS_DAY':
      if (op.petitionerDateStr && op.petitionerDateStr.length >= 7) {
        months.add(op.petitionerDateStr.substring(0, 7));
      }
      if (op.acceptorDateStr && op.acceptorDateStr.length >= 7) {
        months.add(op.acceptorDateStr.substring(0, 7));
      }
      return Array.from(months).sort();
    case 'CLEAR_SCHEDULE':
      return 'ALL';
  }
}

/**
 * Pure, idempotent reducer for a single ScheduleSyncOperation on a ScheduleState map.
 * Used identically for optimistic client rendering AND inside Firestore transactions.
 */
export function applyScheduleOpToMap(
  schedule: ScheduleState,
  op: ScheduleSyncOperation
): ScheduleState {
  switch (op.type) {
    case 'ADD_SCHEDULE_ENTRIES': {
      const next: ScheduleState = { ...schedule };
      op.entries.forEach((rawEntry) => {
        const entry = stripUndefined(rawEntry);
        const key = `${entry.dateStr}_${entry.employeeId}`;
        const existing = next[key] ? [...next[key]] : [];
        if (!existing.some((e) => e.id === entry.id)) {
          existing.push(entry);
          next[key] = existing;
        }
      });
      return next;
    }

    case 'UPDATE_SCHEDULE_ENTRY': {
      const next: ScheduleState = { ...schedule };
      const key = `${op.dateStr}_${op.employeeId}`;
      if (next[key]) {
        const cleanNote = op.note?.trim();
        next[key] = next[key].map((entry) => {
          if (entry.id !== op.entryId) return entry;
          const updated: ScheduleEntry = {
            ...entry,
            shiftTypeId: op.shiftTypeId,
          };
          if (cleanNote) {
            updated.note = cleanNote;
          } else {
            delete updated.note;
          }
          return stripUndefined(updated);
        });
      }
      return next;
    }

    case 'REMOVE_SCHEDULE_ENTRY': {
      const next: ScheduleState = { ...schedule };
      const key = `${op.dateStr}_${op.employeeId}`;
      if (next[key]) {
        const updated = next[key].filter((e) => e.id !== op.entryId);
        if (updated.length === 0) {
          delete next[key];
        } else {
          next[key] = updated;
        }
      }
      return next;
    }

    case 'REPLACE_DAY_ENTRIES': {
      const next: ScheduleState = { ...schedule };
      // Clear all cells belonging to target dateStr
      Object.keys(next).forEach((key) => {
        if (key.startsWith(`${op.dateStr}_`)) {
          delete next[key];
        }
      });
      // Insert new entries idempotently
      op.entries.forEach((rawEntry) => {
        const entry = stripUndefined(rawEntry);
        const key = `${entry.dateStr}_${entry.employeeId}`;
        const existing = next[key] ? [...next[key]] : [];
        if (!existing.some((e) => e.id === entry.id)) {
          existing.push(entry);
          next[key] = existing;
        }
      });
      return next;
    }

    case 'UPSERT_CELL_ENTRIES': {
      const next: ScheduleState = { ...schedule };
      const grouped: Record<string, ScheduleEntry[]> = {};
      op.entries.forEach((rawEntry) => {
        const entry = stripUndefined(rawEntry);
        const key = `${entry.dateStr}_${entry.employeeId}`;
        if (!grouped[key]) grouped[key] = [];
        if (!grouped[key].some((e) => e.id === entry.id)) {
          grouped[key].push(entry);
        }
      });
      Object.entries(grouped).forEach(([key, entries]) => {
        next[key] = entries;
      });
      return next;
    }

    case 'BATCH_PAINT_CELLS': {
      const next: ScheduleState = { ...schedule };
      op.cells.forEach((cell) => {
        const key = `${cell.dateStr}_${cell.employeeId}`;
        if (!cell.entries || cell.entries.length === 0) {
          delete next[key];
        } else {
          next[key] = cell.entries.map((entry) => stripUndefined(entry));
        }
      });
      return next;
    }

    case 'SWAP_SAME_DAY': {
      const keyP = `${op.dateStr}_${op.petitionerEmployeeId}`;
      const keyA = `${op.dateStr}_${op.acceptorEmployeeId}`;
      const entriesP = schedule[keyP] || [];
      const entriesA = schedule[keyA] || [];

      // Idempotency guard: if this op was already applied, do nothing
      const alreadyApplied =
        entriesP.some((e) => e.lastOpId === op.id) ||
        entriesA.some((e) => e.lastOpId === op.id);
      if (alreadyApplied) {
        return schedule;
      }

      const next: ScheduleState = { ...schedule };
      const newEntriesP = entriesA.map((e) =>
        stripUndefined({
          ...e,
          dateStr: op.dateStr,
          employeeId: op.petitionerEmployeeId,
          isExchange: true,
          lastOpId: op.id,
        })
      );
      const newEntriesA = entriesP.map((e) =>
        stripUndefined({
          ...e,
          dateStr: op.dateStr,
          employeeId: op.acceptorEmployeeId,
          isExchange: true,
          lastOpId: op.id,
        })
      );

      if (newEntriesP.length > 0) next[keyP] = newEntriesP;
      else delete next[keyP];

      if (newEntriesA.length > 0) next[keyA] = newEntriesA;
      else delete next[keyA];

      return next;
    }

    case 'SWAP_CROSS_DAY': {
      const keyP = `${op.petitionerDateStr}_${op.petitionerEmployeeId}`;
      const keyA = `${op.acceptorDateStr}_${op.acceptorEmployeeId}`;
      const entriesP = schedule[keyP] || [];
      const entriesA = schedule[keyA] || [];

      // Idempotency guard
      const generatedSet = new Set(op.generatedIds);
      const alreadyApplied =
        entriesP.some((e) => e.lastOpId === op.id) ||
        entriesA.some((e) => e.lastOpId === op.id || generatedSet.has(e.id));
      if (alreadyApplied) {
        return schedule;
      }

      const realEntriesP = entriesP.filter((e) => e.shiftTypeId !== 'folga_troca');
      if (realEntriesP.length === 0) {
        return schedule;
      }

      const next: ScheduleState = { ...schedule };
      const shiftsForA = realEntriesP.map((e, idx) =>
        stripUndefined({
          ...e,
          id: op.generatedIds[idx] || `${op.id}_${idx}`,
          dateStr: op.acceptorDateStr,
          employeeId: op.acceptorEmployeeId,
          note: '',
          isSwap: true,
          lastOpId: op.id,
        })
      );

      next[keyA] = [...entriesA, ...shiftsForA];
      next[keyP] = entriesP.map((e) => {
        if (e.shiftTypeId === 'folga_troca') return e;
        return stripUndefined({
          ...e,
          shiftTypeId: 'folga_troca',
          isSwap: true,
          lastOpId: op.id,
        });
      });

      return next;
    }

    case 'CLEAR_SCHEDULE': {
      return {};
    }
  }
}

export function applyScheduleOps(
  baseSchedule: ScheduleState,
  ops: SyncOperation[]
): ScheduleState {
  let state = baseSchedule;
  for (const op of ops) {
    if (isScheduleOp(op)) {
      state = applyScheduleOpToMap(state, op);
    }
  }
  return state;
}

export function applyEmployeeOp(
  employees: Employee[],
  op: EmployeeSyncOperation
): Employee[] {
  switch (op.type) {
    case 'UPSERT_EMPLOYEE': {
      const emp = stripUndefined(op.employee);
      const exists = employees.some((e) => e.id === emp.id);
      if (exists) {
        return employees.map((e) => (e.id === emp.id ? emp : e));
      }
      return [...employees, emp];
    }
    case 'DELETE_EMPLOYEE': {
      return employees.filter((e) => e.id !== op.employeeId);
    }
    case 'REORDER_EMPLOYEE': {
      const currentIdx = employees.findIndex((e) => e.id === op.movedEmployeeId);
      const targetIdx = employees.findIndex((e) => e.id === op.targetEmployeeId);
      if (currentIdx === -1 || targetIdx === -1 || op.movedEmployeeId === op.targetEmployeeId) {
        return employees;
      }
      const copy = [...employees];
      const [moved] = copy.splice(currentIdx, 1);
      const newTargetIdx = copy.findIndex((e) => e.id === op.targetEmployeeId);
      const insertIdx = op.position === 'before' ? newTargetIdx : newTargetIdx + 1;
      copy.splice(insertIdx, 0, moved);
      return copy;
    }
  }
}

export function applyEmployeeOps(
  baseEmployees: Employee[],
  ops: SyncOperation[]
): Employee[] {
  let state = baseEmployees;
  for (const op of ops) {
    if (isEmployeeOp(op)) {
      state = applyEmployeeOp(state, op);
    }
  }
  return state;
}

export function applyShiftOp(
  shifts: ShiftType[],
  op: ShiftSyncOperation
): ShiftType[] {
  switch (op.type) {
    case 'UPSERT_SHIFT': {
      const shift = stripUndefined(op.shift);
      const exists = shifts.some((s) => s.id === shift.id);
      if (exists) {
        return shifts.map((s) => (s.id === shift.id ? shift : s));
      }
      return [...shifts, shift];
    }
    case 'DELETE_SHIFT': {
      return shifts.filter((s) => s.id !== op.shiftId);
    }
  }
}

export function applyShiftOps(
  baseShifts: ShiftType[],
  ops: SyncOperation[]
): ShiftType[] {
  let state = baseShifts;
  for (const op of ops) {
    if (isShiftOp(op)) {
      state = applyShiftOp(state, op);
    }
  }
  return state;
}

const sortDiligencias = (list: string[]): string[] =>
  [...list].sort((a, b) => a.localeCompare(b, 'pt', { sensitivity: 'base' }));

export function applyDiligenciaOp(
  diligencias: string[],
  op: DiligenciaSyncOperation
): string[] {
  switch (op.type) {
    case 'ADD_DILIGENCIA': {
      const clean = op.name.trim();
      if (!clean) return diligencias;
      if (diligencias.some((d) => d.toLowerCase() === clean.toLowerCase())) {
        return diligencias;
      }
      return sortDiligencias([...diligencias, clean]);
    }
    case 'RENAME_DILIGENCIA': {
      const cleanNew = op.newName.trim();
      if (!cleanNew) return diligencias;
      const filtered = diligencias.filter(
        (d) =>
          d !== op.oldName &&
          d.toLowerCase() !== cleanNew.toLowerCase()
      );
      return sortDiligencias([...filtered, cleanNew]);
    }
    case 'DELETE_DILIGENCIA': {
      return diligencias.filter((d) => d !== op.name);
    }
  }
}

export function applyDiligenciaOps(
  baseDiligencias: string[],
  ops: SyncOperation[]
): string[] {
  let state = baseDiligencias;
  for (const op of ops) {
    if (isDiligenciaOp(op)) {
      state = applyDiligenciaOp(state, op);
    }
  }
  return state;
}

export function monthEntriesToMap(entries: ScheduleEntry[]): ScheduleState {
  const map: ScheduleState = {};
  entries.forEach((entry) => {
    const key = `${entry.dateStr}_${entry.employeeId}`;
    if (!map[key]) map[key] = [];
    if (!map[key].some((e) => e.id === entry.id)) {
      map[key].push(entry);
    }
  });
  return map;
}

export function mapToMonthEntries(
  map: ScheduleState,
  targetMonth: string
): ScheduleEntry[] {
  const entries: ScheduleEntry[] = [];
  Object.values(map)
    .flat()
    .forEach((entry) => {
      if (entry.dateStr && entry.dateStr.startsWith(targetMonth)) {
        entries.push(stripUndefined(entry));
      }
    });
  return entries;
}
