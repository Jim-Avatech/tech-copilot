import { loadJobs } from "../model/storage";
import { prepareDatabase } from "./book";
import type { Database } from "./types";
import { emptyDatabase } from "./book";

const DB_NAME = "techcopilot";
const DB_VERSION = 2;

const STORES = ["accounts", "contacts", "properties", "equipment", "equipmentEvents", "jobs", "appointments", "events"] as const;

type StoreName = (typeof STORES)[number];

let cached: IDBDatabase | null = null;

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export function openDatabase(): Promise<IDBDatabase> {
  if (cached) return Promise.resolve(cached);
  return new Promise((resolve, reject) => {
    const opened = indexedDB.open(DB_NAME, DB_VERSION);
    opened.onupgradeneeded = () => {
      const db = opened.result;
      const make = (name: StoreName, indexes: { name: string; key: string }[]) => {
        if (db.objectStoreNames.contains(name)) return;
        const store = db.createObjectStore(name, { keyPath: "id" });
        for (const index of indexes) store.createIndex(index.name, index.key, { unique: false });
      };
      make("accounts", [{ name: "name", key: "name" }]);
      make("contacts", [
        { name: "accountId", key: "accountId" },
        { name: "name", key: "name" },
      ]);
      make("properties", [{ name: "accountId", key: "accountId" }]);
      make("equipment", [{ name: "propertyId", key: "propertyId" }]);
      make("equipmentEvents", [{ name: "equipmentId", key: "equipmentId" }]);
      make("jobs", [
        { name: "accountId", key: "accountId" },
        { name: "propertyId", key: "propertyId" },
        { name: "status", key: "status" },
      ]);
      make("appointments", [
        { name: "jobId", key: "jobId" },
        { name: "date", key: "date" },
        { name: "status", key: "status" },
      ]);
      make("events", [
        { name: "at", key: "at" },
        { name: "actorType", key: "actorType" },
        { name: "type", key: "type" },
        { name: "entityType", key: "entityType" },
        { name: "accountId", key: "accountId" },
        { name: "jobId", key: "jobId" },
        { name: "correlationId", key: "correlationId" },
      ]);
      if (!db.objectStoreNames.contains("meta")) db.createObjectStore("meta", { keyPath: "id" });
    };
    opened.onsuccess = () => {
      cached = opened.result;
      resolve(opened.result);
    };
    opened.onerror = () => reject(opened.error);
  });
}

async function readStore<T>(db: IDBDatabase, name: StoreName): Promise<T[]> {
  const tx = db.transaction(name, "readonly");
  const rows = await request(tx.objectStore(name).getAll() as IDBRequest<T[]>);
  await transactionDone(tx);
  return rows;
}

export async function readDatabase(db: IDBDatabase): Promise<Database> {
  const [accounts, contacts, properties, equipment, equipmentEvents, jobs, appointments, events] = await Promise.all([
    readStore<Database["accounts"][number]>(db, "accounts"),
    readStore<Database["contacts"][number]>(db, "contacts"),
    readStore<Database["properties"][number]>(db, "properties"),
    readStore<Database["equipment"][number]>(db, "equipment"),
    readStore<Database["equipmentEvents"][number]>(db, "equipmentEvents"),
    readStore<Database["jobs"][number]>(db, "jobs"),
    readStore<Database["appointments"][number]>(db, "appointments"),
    db.objectStoreNames.contains("events") ? readStore<Database["events"][number]>(db, "events") : Promise.resolve([]),
  ]);
  const metaTx = db.transaction("meta", "readonly");
  const metaRow = await request(metaTx.objectStore("meta").get("meta") as IDBRequest<Database["meta"] & { id: string } | undefined>);
  await transactionDone(metaTx);
  const empty = emptyDatabase();
  return {
    accounts,
    contacts,
    properties,
    equipment,
    equipmentEvents,
    jobs,
    appointments,
    events: events ?? [],
    meta: metaRow
      ? { schemaVersion: 3, seeded: Boolean(metaRow.seeded), migratedV1: Boolean(metaRow.migratedV1) }
      : empty.meta,
  };
}

export async function writeDatabase(db: IDBDatabase, data: Database): Promise<void> {
  const tx = db.transaction([...STORES, "meta"], "readwrite");
  for (const name of STORES) {
    const store = tx.objectStore(name);
    store.clear();
    for (const row of data[name] ?? []) store.put(row);
  }
  tx.objectStore("meta").put({ id: "meta", ...data.meta });
  await transactionDone(tx);
}

/** Load IndexedDB, fold in any v1 copilot jobs, and seed the demo book once. */
export async function loadDatabase(now = new Date()): Promise<Database> {
  const idb = await openDatabase();
  const existing = await readDatabase(idb);
  const legacy = existing.meta.migratedV1 ? [] : loadJobs();
  const next = prepareDatabase(existing, legacy, now);
  await writeDatabase(idb, next);
  return next;
}

export async function persistDatabase(data: Database): Promise<void> {
  const idb = await openDatabase();
  await writeDatabase(idb, data);
}
