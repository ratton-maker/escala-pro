import { initializeApp } from "firebase/app";
import {
  initializeFirestore,
  getFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  memoryLocalCache,
  doc,
  getDoc,
  getDocFromCache,
  setDoc,
  collection,
  getDocs,
  getDocsFromCache,
  writeBatch,
  query,
  onSnapshot,
  runTransaction,
  Unsubscribe,
} from "firebase/firestore";
import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  User,
} from "firebase/auth";
import { firebaseConfig } from "../firebaseConfig";
import {
  Employee,
  ScheduleEntry,
  ScheduleState,
  ShiftType,
  HistoryLog,
  SyncOperation,
} from "../types";
import {
  applyDiligenciaOp,
  applyEmployeeOp,
  applyScheduleOpToMap,
  applyShiftOp,
  getAffectedMonths,
  isDiligenciaOp,
  isEmployeeOp,
  isScheduleOp,
  isShiftOp,
  mapToMonthEntries,
  stripUndefined,
} from "./syncReducer";

// Initialize Firebase with offline persistence & long-polling stability
let db: any = null;
let auth: any = null;

try {
  if (!firebaseConfig.apiKey || firebaseConfig.apiKey.includes("SUA_API_KEY")) {
    console.warn("Firebase Config not set. Using LocalStorage fallback.");
  } else {
    const app = initializeApp(firebaseConfig);
    try {
      db = initializeFirestore(app, {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
        experimentalForceLongPolling: true,
        ignoreUndefinedProperties: true,
      });
    } catch (persistErr) {
      console.warn(
        "IndexedDB persistence unavailable, falling back to memory cache:",
        persistErr
      );
      db = initializeFirestore(app, {
        localCache: memoryLocalCache(),
        experimentalForceLongPolling: true,
        ignoreUndefinedProperties: true,
      });
    }
    auth = getAuth(app);
  }
} catch (e) {
  console.warn("Firebase initialization notice:", e);
  try {
    const app = initializeApp(firebaseConfig);
    db = getFirestore(app);
    auth = getAuth(app);
  } catch (fallbackErr) {
    console.warn("Local fallback enabled:", fallbackErr);
  }
}

const DOC_ID = "main-schedule";
const SCHEDULE_COLLECTION = "schedules";
const HISTORY_COLLECTION = "history";

const withTimeout = <T>(promise: Promise<T>, ms = 12000): Promise<T> => {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error("Timeout ao contactar servidor da nuvem")),
      ms
    );
    promise
      .then((res) => {
        clearTimeout(timer);
        resolve(res);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
};

// --- AUTHENTICATION ---

export const login = async (email: string, pass: string) => {
  if (!auth) throw new Error("Firebase Auth not initialized");
  return await signInWithEmailAndPassword(auth, email, pass);
};

export const logout = async () => {
  if (!auth) return;
  return await signOut(auth);
};

export const subscribeToAuth = (callback: (user: User | null) => void) => {
  if (!auth) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(auth, callback);
};

// --- REAL-TIME SUBSCRIPTIONS (INSTANT SYNC ACROSS ALL SESSIONS) ---

export interface MainDocSnapshot {
  exists: boolean;
  employees: Employee[] | null;
  shifts: ShiftType[] | null;
  diligencias: string[] | null;
  legacySchedule: ScheduleState;
  activeMonths: string[];
  fromCache: boolean;
  hasPendingWrites: boolean;
}

export interface ScheduleChunksSnapshot {
  schedule: ScheduleState;
  chunkMonths: string[];
  fromCache: boolean;
  hasPendingWrites: boolean;
}

export const subscribeToMainDoc = (
  onData: (snapshot: MainDocSnapshot) => void,
  onError: (err: any) => void
): Unsubscribe => {
  if (!db) return () => {};
  const docRef = doc(db, "company_data", DOC_ID);

  return onSnapshot(
    docRef,
    { includeMetadataChanges: true },
    (docSnap: any) => {
      if (docSnap.exists()) {
        const data = docSnap.data() || {};
        const legacySchedule: ScheduleState =
          data.schedule && typeof data.schedule === "object"
            ? (data.schedule as ScheduleState)
            : {};
        onData({
          exists: true,
          employees: Array.isArray(data.employees)
            ? (data.employees as Employee[])
            : null,
          shifts: Array.isArray(data.shifts)
            ? (data.shifts as ShiftType[])
            : null,
          diligencias: Array.isArray(data.diligencias)
            ? (data.diligencias as string[])
            : null,
          legacySchedule,
          activeMonths: Array.isArray(data.activeMonths)
            ? (data.activeMonths as string[])
            : [],
          fromCache: !!docSnap.metadata?.fromCache,
          hasPendingWrites: !!docSnap.metadata?.hasPendingWrites,
        });
      } else {
        onData({
          exists: false,
          employees: null,
          shifts: null,
          diligencias: null,
          legacySchedule: {},
          activeMonths: [],
          fromCache: !!docSnap.metadata?.fromCache,
          hasPendingWrites: !!docSnap.metadata?.hasPendingWrites,
        });
      }
    },
    (err: any) => {
      onError(err);
    }
  );
};

export const subscribeToScheduleChunks = (
  onData: (snapshot: ScheduleChunksSnapshot) => void,
  onError: (err: any) => void
): Unsubscribe => {
  if (!db) return () => {};
  const q = query(collection(db, "company_data", DOC_ID, SCHEDULE_COLLECTION));

  return onSnapshot(
    q,
    { includeMetadataChanges: true },
    (querySnap: any) => {
      const schedule: ScheduleState = {};
      const chunkMonths: string[] = [];

      querySnap.forEach((chunkDoc: any) => {
        chunkMonths.push(chunkDoc.id);
        const entries = chunkDoc.data()?.entries as ScheduleEntry[] | undefined;
        if (Array.isArray(entries)) {
          entries.forEach((entry) => {
            const key = `${entry.dateStr}_${entry.employeeId}`;
            if (!schedule[key]) schedule[key] = [];
            if (!schedule[key].some((e) => e.id === entry.id)) {
              schedule[key].push(entry);
            }
          });
        }
      });

      onData({
        schedule,
        chunkMonths,
        fromCache: !!querySnap.metadata?.fromCache,
        hasPendingWrites: !!querySnap.metadata?.hasPendingWrites,
      });
    },
    (err: any) => {
      onError(err);
    }
  );
};

// --- TRANSACTIONAL ATOMIC OPERATION EXECUTION (CONFLICT-FREE SIMULTANEOUS WRITES) ---

export const executeSyncOperation = async (
  op: SyncOperation,
  fallbackEmployees: Employee[],
  fallbackShifts: ShiftType[],
  fallbackDiligencias: string[] = []
): Promise<void> => {
  if (!db) {
    throw new Error("Base de dados na nuvem não configurada.");
  }

  const mainRef = doc(db, "company_data", DOC_ID);
  const historyRef = op.history
    ? doc(db, "company_data", DOC_ID, HISTORY_COLLECTION, op.history.id)
    : null;

  // 1. Employee Operations (Transactional merge on main doc employees array)
  if (isEmployeeOp(op)) {
    await withTimeout(
      runTransaction(db, async (transaction) => {
        const mainSnap = await transaction.get(mainRef);
        const data = mainSnap.exists() ? mainSnap.data() || {} : {};
        const currentEmployees: Employee[] = Array.isArray(data.employees)
          ? (data.employees as Employee[])
          : fallbackEmployees;

        const nextEmployees = applyEmployeeOp(currentEmployees, op);

        transaction.set(
          mainRef,
          {
            employees: stripUndefined(nextEmployees),
            lastUpdated: new Date().toISOString(),
          },
          { merge: true }
        );

        if (historyRef && op.history) {
          transaction.set(historyRef, stripUndefined(op.history));
        }
      })
    );
    return;
  }

  // 2. Shift Type Operations (Transactional merge on main doc shifts array)
  if (isShiftOp(op)) {
    await withTimeout(
      runTransaction(db, async (transaction) => {
        const mainSnap = await transaction.get(mainRef);
        const data = mainSnap.exists() ? mainSnap.data() || {} : {};
        const currentShifts: ShiftType[] = Array.isArray(data.shifts)
          ? (data.shifts as ShiftType[])
          : fallbackShifts;

        const nextShifts = applyShiftOp(currentShifts, op);

        transaction.set(
          mainRef,
          {
            shifts: stripUndefined(nextShifts),
            lastUpdated: new Date().toISOString(),
          },
          { merge: true }
        );

        if (historyRef && op.history) {
          transaction.set(historyRef, stripUndefined(op.history));
        }
      })
    );
    return;
  }

  // 2b. Diligência Type Operations (Transactional merge on main doc diligencias array)
  if (isDiligenciaOp(op)) {
    await withTimeout(
      runTransaction(db, async (transaction) => {
        const mainSnap = await transaction.get(mainRef);
        const data = mainSnap.exists() ? mainSnap.data() || {} : {};
        const currentDiligencias: string[] = Array.isArray(data.diligencias)
          ? (data.diligencias as string[])
          : fallbackDiligencias;

        const nextDiligencias = applyDiligenciaOp(currentDiligencias, op);

        transaction.set(
          mainRef,
          {
            diligencias: stripUndefined(nextDiligencias),
            lastUpdated: new Date().toISOString(),
          },
          { merge: true }
        );

        if (historyRef && op.history) {
          transaction.set(historyRef, stripUndefined(op.history));
        }
      })
    );
    return;
  }

  // 3. Schedule Operations
  if (isScheduleOp(op)) {
    if (op.type === "CLEAR_SCHEDULE") {
      // Gather all existing chunk IDs before entering transaction
      const chunksSnap = await withTimeout(
        getDocs(collection(db, "company_data", DOC_ID, SCHEDULE_COLLECTION))
      );
      const allChunkIds = new Set<string>();
      chunksSnap.forEach((d: any) => allChunkIds.add(d.id));

      await withTimeout(
        runTransaction(db, async (transaction) => {
          const mainSnap = await transaction.get(mainRef);
          const data = mainSnap.exists() ? mainSnap.data() || {} : {};
          if (Array.isArray(data.activeMonths)) {
            data.activeMonths.forEach((m: string) => allChunkIds.add(m));
          }

          allChunkIds.forEach((m) => {
            const chunkRef = doc(
              db,
              "company_data",
              DOC_ID,
              SCHEDULE_COLLECTION,
              m
            );
            transaction.set(chunkRef, { entries: [] });
          });

          transaction.set(
            mainRef,
            {
              activeMonths: [],
              schedule: {},
              lastUpdated: new Date().toISOString(),
            },
            { merge: true }
          );

          if (historyRef && op.history) {
            transaction.set(historyRef, stripUndefined(op.history));
          }
        })
      );
      return;
    }

    const affected = getAffectedMonths(op);
    if (affected === "ALL" || affected.length === 0) {
      return;
    }

    await withTimeout(
      runTransaction(db, async (transaction) => {
        // ALL READS FIRST
        const mainSnap = await transaction.get(mainRef);
        const chunkRefs = affected.map((month) =>
          doc(db, "company_data", DOC_ID, SCHEDULE_COLLECTION, month)
        );
        const chunkSnaps = await Promise.all(
          chunkRefs.map((ref) => transaction.get(ref))
        );

        // BUILD COMBINED STATE FOR AFFECTED MONTHS ONLY
        const combinedMap: ScheduleState = {};
        chunkSnaps.forEach((snap: any) => {
          if (snap.exists()) {
            const entries = snap.data()?.entries as ScheduleEntry[] | undefined;
            if (Array.isArray(entries)) {
              entries.forEach((entry) => {
                const key = `${entry.dateStr}_${entry.employeeId}`;
                if (!combinedMap[key]) combinedMap[key] = [];
                if (!combinedMap[key].some((e) => e.id === entry.id)) {
                  combinedMap[key].push(entry);
                }
              });
            }
          }
        });

        // Merge any legacy entries from mainDoc.schedule that belong to affected months
        const mainData = mainSnap.exists() ? mainSnap.data() || {} : {};
        const legacySchedule =
          mainData.schedule && typeof mainData.schedule === "object"
            ? (mainData.schedule as ScheduleState)
            : null;
        let touchedLegacyForAffectedMonths = false;

        if (legacySchedule && Object.keys(legacySchedule).length > 0) {
          Object.entries(legacySchedule).forEach(([key, entries]) => {
            if (!Array.isArray(entries)) return;
            const belongsToAffected = affected.some((m) => key.startsWith(m));
            if (belongsToAffected) {
              touchedLegacyForAffectedMonths = true;
              entries.forEach((entry) => {
                const k = `${entry.dateStr}_${entry.employeeId}`;
                if (!combinedMap[k]) combinedMap[k] = [];
                if (!combinedMap[k].some((e) => e.id === entry.id)) {
                  combinedMap[k].push(entry);
                }
              });
            }
          });
        }

        // APPLY ATOMIC OPERATION TO FRESH SERVER STATE
        const nextMap = applyScheduleOpToMap(combinedMap, op);

        // Update activeMonths metadata cleanly
        const existingActiveMonths = new Set<string>(
          Array.isArray(mainData.activeMonths) ? mainData.activeMonths : []
        );

        // ALL WRITES LAST
        affected.forEach((month, idx) => {
          const nextEntries = mapToMonthEntries(nextMap, month);
          transaction.set(chunkRefs[idx], { entries: nextEntries });
          if (nextEntries.length > 0) {
            existingActiveMonths.add(month);
          } else {
            existingActiveMonths.delete(month);
          }
        });

        const mainUpdate: Record<string, any> = {
          activeMonths: Array.from(existingActiveMonths).sort(),
          lastUpdated: new Date().toISOString(),
        };

        // If we migrated affected months out of legacy mainData.schedule, strip only those months
        if (touchedLegacyForAffectedMonths && legacySchedule) {
          const remainingLegacy: ScheduleState = {};
          Object.entries(legacySchedule).forEach(([k, v]) => {
            if (!affected.some((m) => k.startsWith(m))) {
              remainingLegacy[k] = v;
            }
          });
          mainUpdate.schedule = remainingLegacy;
        }

        transaction.set(mainRef, mainUpdate, { merge: true });

        if (historyRef && op.history) {
          transaction.set(historyRef, stripUndefined(op.history));
        }
      })
    );
  }
};

// --- LEGACY ONE-SHOT LOAD / SAVE (RETAINED FOR COMPATIBILITY / RECOVERY) ---

export const loadDataFromCloud = async (): Promise<{
  employees: Employee[] | null;
  schedule: ScheduleState | null;
  shifts: ShiftType[] | null;
}> => {
  if (!db) return { employees: null, schedule: null, shifts: null };

  try {
    const docRef = doc(db, "company_data", DOC_ID);
    let docSnap: any = null;

    try {
      docSnap = await withTimeout(getDoc(docRef), 6000);
    } catch (networkErr) {
      try {
        docSnap = await getDocFromCache(docRef);
      } catch {
        throw networkErr;
      }
    }

    let employees: Employee[] | null = null;
    let shifts: ShiftType[] | null = null;
    let schedule: ScheduleState = {};

    if (docSnap && docSnap.exists()) {
      const data = docSnap.data();
      employees = data.employees as Employee[];
      shifts = data.shifts as ShiftType[];
      if (data.schedule && Object.keys(data.schedule).length > 0) {
        schedule = data.schedule as ScheduleState;
      }
    }

    const scheduleQuery = query(
      collection(db, "company_data", DOC_ID, SCHEDULE_COLLECTION)
    );
    let scheduleSnaps: any = null;

    try {
      scheduleSnaps = await withTimeout(getDocs(scheduleQuery), 6000);
    } catch {
      try {
        scheduleSnaps = await getDocsFromCache(scheduleQuery);
      } catch {
        scheduleSnaps = null;
      }
    }

    if (scheduleSnaps && !scheduleSnaps.empty) {
      scheduleSnaps.forEach((chunkDoc: any) => {
        const entries = chunkDoc.data().entries as ScheduleEntry[];
        if (entries) {
          entries.forEach((entry) => {
            const key = `${entry.dateStr}_${entry.employeeId}`;
            if (!schedule[key]) schedule[key] = [];
            if (!schedule[key].some((e) => e.id === entry.id)) {
              schedule[key].push(entry);
            }
          });
        }
      });
    }

    return {
      employees,
      schedule: Object.keys(schedule).length > 0 ? schedule : null,
      shifts,
    };
  } catch (error) {
    console.warn("Servidor da nuvem indisponível ou offline:", error);
    throw error;
  }
};

export const saveDataToCloud = async (
  employees: Employee[],
  schedule: ScheduleState,
  shifts: ShiftType[],
  changedMonths?: Set<string> | null
) => {
  if (!db) return;

  try {
    const batch = writeBatch(db);
    const mainRef = doc(db, "company_data", DOC_ID);

    const groups: Record<string, ScheduleEntry[]> = {};
    Object.values(schedule)
      .flat()
      .forEach((entry) => {
        const monthKey = entry.dateStr.substring(0, 7);
        if (!groups[monthKey]) groups[monthKey] = [];
        groups[monthKey].push(stripUndefined(entry));
      });

    const activeMonths = Object.keys(groups);

    batch.set(
      mainRef,
      {
        employees: stripUndefined(employees),
        shifts: stripUndefined(shifts),
        activeMonths,
        lastUpdated: new Date().toISOString(),
        schedule: {},
      },
      { merge: true }
    );

    const monthsToWrite = changedMonths
      ? Array.from(changedMonths)
      : activeMonths;

    monthsToWrite.forEach((month) => {
      const entries = groups[month] || [];
      const chunkRef = doc(db, "company_data", DOC_ID, SCHEDULE_COLLECTION, month);
      batch.set(chunkRef, { entries });
    });

    await batch.commit();
  } catch (error) {
    console.error("Error writing document: ", error);
    throw error;
  }
};

// --- HISTORY ---

export const addHistoryLog = async (
  action: HistoryLog["action"],
  details: string,
  userEmail: string
) => {
  if (!db) return;
  try {
    const log: HistoryLog = {
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      userEmail,
      action,
      details,
    };
    await setDoc(doc(db, "company_data", DOC_ID, HISTORY_COLLECTION, log.id), log);
  } catch (e) {
    console.error("Error adding history log:", e);
  }
};

export const getHistoryLogs = async (limitCount = 50): Promise<HistoryLog[]> => {
  if (!db) return [];
  try {
    const q = query(collection(db, "company_data", DOC_ID, HISTORY_COLLECTION));
    const snapshot = await getDocs(q);
    const logs: HistoryLog[] = [];
    snapshot.forEach((d) => logs.push(d.data() as HistoryLog));

    return logs
      .sort(
        (a, b) =>
          new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      )
      .slice(0, limitCount);
  } catch (e) {
    console.error("Error fetching history logs:", e);
    return [];
  }
};

export const subscribeToHistoryLogs = (
  limitCount: number,
  onData: (logs: HistoryLog[]) => void,
  onError?: (err: any) => void
): Unsubscribe => {
  if (!db) {
    onData([]);
    return () => {};
  }
  const q = query(collection(db, "company_data", DOC_ID, HISTORY_COLLECTION));
  return onSnapshot(
    q,
    (snapshot: any) => {
      const logs: HistoryLog[] = [];
      snapshot.forEach((d: any) => logs.push(d.data() as HistoryLog));
      const sorted = logs
        .sort(
          (a, b) =>
            new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
        )
        .slice(0, limitCount);
      onData(sorted);
    },
    (err: any) => {
      if (onError) onError(err);
    }
  );
};

export const isCloudConfigured = () => {
  return db !== null;
};