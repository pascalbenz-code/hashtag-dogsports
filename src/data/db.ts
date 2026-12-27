import { mergeImport, type Backup } from "./backup";
import Dexie, { type EntityTable } from "dexie";
import {
  validateDogProfile,
  validateHandlerProfile,
  type DogProfile,
  type HandlerProfile,
} from "../domain/profiles";
import type { CompetitionResult } from "../domain/types";
import {
  syncRecordKey,
  type QueuedSyncChange,
  type RemoteSyncRecord,
  type SyncEntity,
  type SyncOperation,
} from "../domain/cloudSync";

export interface SyncMetaEntry {
  key: string;
  value: string;
}

export const SYNC_META_KEYS = {
  boundUserId: "bound-user-id",
  lastSyncedAt: "last-synced-at",
} as const;

export class THSDatabase extends Dexie {
  results!: EntityTable<CompetitionResult, "id">;
  handlers!: EntityTable<HandlerProfile, "id">;
  dogs!: EntityTable<DogProfile, "id">;
  syncQueue!: EntityTable<QueuedSyncChange, "id">;
  syncMeta!: EntityTable<SyncMetaEntry, "key">;

  constructor(name = "dogsport") {
    super(name);
    this.version(4).stores({
      results: "id,date,className,createdAt,updatedAt",
      ifhSessions: null,
    });
    this.version(5)
      .stores({
        results:
          "id,date,className,handlerId,dogId,createdAt,updatedAt",
        handlers: "id,name,birthDate,updatedAt",
        dogs: "id,callName,birthDate,updatedAt",
      })
      .upgrade(async (transaction) => {
        const results = await transaction
          .table<CompetitionResult, string>("results")
          .toArray();
        const now = new Date().toISOString();
        const handlers = new Map<string, HandlerProfile>();
        const dogs = new Map<string, DogProfile>();

        for (const result of results) {
          const handlerName = result.handler.trim();
          if (!result.handlerId && handlerName) {
            const key = handlerName.toLocaleLowerCase("de-DE");
            let profile = handlers.get(key);
            if (!profile) {
              profile = {
                id: crypto.randomUUID(),
                name: handlerName,
                birthDate: "",
                gender: "",
                club: "",
                membershipNumber: "",
                createdAt: now,
                updatedAt: now,
              };
              handlers.set(key, profile);
            }
            result.handlerId = profile.id;
          }

          const dogName = result.dog.trim();
          if (!result.dogId && dogName) {
            const key = dogName.toLocaleLowerCase("de-DE");
            let profile = dogs.get(key);
            if (!profile) {
              profile = {
                id: crypto.randomUUID(),
                callName: dogName,
                kennelName: "",
                breed: "",
                birthDate: "",
                gender: "",
                performanceRecordId: "",
                chipNumber: "",
                studbookNumber: "",
                createdAt: now,
                updatedAt: now,
              };
              dogs.set(key, profile);
            }
            result.dogId = profile.id;
          }
        }

        if (handlers.size)
          await transaction.table("handlers").bulkPut([...handlers.values()]);
        if (dogs.size)
          await transaction.table("dogs").bulkPut([...dogs.values()]);
        if (results.length)
          await transaction.table("results").bulkPut(results);
      });
    this.version(6).stores({
      results: "id,date,className,handlerId,dogId,createdAt,updatedAt",
      handlers: "id,name,birthDate,updatedAt",
      dogs: "id,callName,birthDate,updatedAt",
      syncQueue: "id,entity,recordId,operation,updatedAt,userId",
      syncMeta: "key",
    });
  }
}

export const db = new THSDatabase();

async function queueSyncChange(
  database: THSDatabase,
  entity: SyncEntity,
  recordId: string,
  operation: SyncOperation,
  updatedAt: string,
  payload?: unknown,
) {
  const binding = await database.syncMeta.get(SYNC_META_KEYS.boundUserId);
  await database.syncQueue.put({
    id: syncRecordKey(entity, recordId),
    entity,
    recordId,
    operation,
    payload,
    updatedAt,
    userId: binding?.value,
  });
}

type ResultWrite =
  | { mode: "create" }
  | { mode: "edit"; id: string; updatedAt: string };

export async function saveResult(
  result: CompetitionResult,
  database: THSDatabase = db,
  write?: ResultWrite,
) {
  const id = result.id || crypto.randomUUID();
  await database.transaction(
    "rw",
    database.results,
    database.syncQueue,
    database.syncMeta,
    async () => {
      const current = write ? await database.results.get(id) : undefined;
      if (write?.mode === "create") {
        const queued = await database.syncQueue.get(syncRecordKey("results", id));
        if (current || queued)
          throw new Error("Diese Ergebnis-ID wurde bereits verwendet. Öffne den Eintrag aus der Ergebnisliste.");
      }
      if (write?.mode === "edit" &&
        (id !== write.id || !current || current.updatedAt !== write.updatedAt))
        throw new Error("Das gespeicherte Ergebnis wurde inzwischen geändert oder gelöscht. Deine Änderungen bleiben im Entwurf.");
      const now = new Date(Math.max(Date.now(), (Date.parse(current?.updatedAt ?? "") || 0) + 1)).toISOString();
      const next = {
        ...result,
        id,
        createdAt: current?.createdAt || result.createdAt || now,
        updatedAt: now,
      };
      await database.results.put(next);
      await queueSyncChange(
        database,
        "results",
        next.id,
        "upsert",
        now,
        next,
      );
    },
  );
  return id;
}

// Keep an undo snapshot only in the signed-in UI. A restore is a new write
// with the same ID, never a rollback of the user's other queued changes.
async function removeRecord(entity: SyncEntity, id: string, database: THSDatabase) {
  const table = database.table<CompetitionResult | DogProfile | HandlerProfile, string>(entity);
  const stores = [database.results, database.handlers, database.dogs, database.syncQueue, database.syncMeta];
  const { record, owner, deletedAt, handlerId, dogId } = await database.transaction("rw", stores, async () => {
    const record = await table.get(id);
    if (!record) throw new Error("Der Eintrag ist nicht mehr vorhanden.");
    if (entity === "handlers" && await database.results.where("handlerId").equals(id).count())
      throw new Error("Der Hundeführer wird bereits in Ergebnissen verwendet und kann nicht gelöscht werden.");
    if (entity === "dogs" && await database.results.where("dogId").equals(id).count())
      throw new Error("Der Hund wird bereits in Ergebnissen verwendet und kann nicht gelöscht werden.");
    const owner = (await database.syncMeta.get(SYNC_META_KEYS.boundUserId))?.value;
    // A legacy draft may never have had a matching profile.
    const handlerId = "handlerId" in record && record.handlerId && await database.handlers.get(record.handlerId)
      ? record.handlerId : null;
    const dogId = "dogId" in record && record.dogId && await database.dogs.get(record.dogId)
      ? record.dogId : null;
    const deletedAt = new Date(Math.max(Date.now(), (Date.parse(record.updatedAt) || 0) + 1)).toISOString();
    await table.delete(id);
    await queueSyncChange(database, entity, id, "delete", deletedAt);
    return { record, owner, deletedAt, handlerId, dogId };
  });

  return async () => {
    await database.transaction("rw", stores, async () => {
      const currentOwner = (await database.syncMeta.get(SYNC_META_KEYS.boundUserId))?.value;
      const change = await database.syncQueue.get(syncRecordKey(entity, id));
      if (currentOwner !== owner || (change && change.updatedAt !== deletedAt) || await table.get(id))
        throw new Error("Konto oder Eintrag hat sich geändert. Es wurde nichts überschrieben.");
      if ((handlerId && !(await database.handlers.get(handlerId))) ||
          (dogId && !(await database.dogs.get(dogId)))) throw new Error("Stelle zuerst die zugehörigen Profile wieder her.");
      const updatedAt = new Date(Math.max(Date.now(), Date.parse(deletedAt) + 1)).toISOString();
      const restored = { ...record, updatedAt };
      await table.add(restored);
      await queueSyncChange(database, entity, id, "upsert", updatedAt, restored);
    });
  };
}

export function deleteResult(id: string, database: THSDatabase = db) {
  return removeRecord("results", id, database);
}

export async function saveHandlerProfile(
  profile: HandlerProfile,
  database: THSDatabase = db,
) {
  const errors = validateHandlerProfile(profile);
  if (errors.length) throw new Error(errors.join(". "));
  const now = new Date().toISOString();
  const next = {
    ...profile,
    id: profile.id || crypto.randomUUID(),
    createdAt: profile.createdAt || now,
    updatedAt: now,
  };
  await database.transaction(
    "rw",
    database.handlers,
    database.results,
    database.syncQueue,
    database.syncMeta,
    async () => {
      await database.handlers.put(next);
      await database.results
        .where("handlerId")
        .equals(next.id)
        .modify({
          handler: next.name,
          handlerBirthDate: next.birthDate,
          handlerGender: next.gender,
          updatedAt: now,
        });
      const affectedResults = await database.results
        .where("handlerId")
        .equals(next.id)
        .toArray();
      await queueSyncChange(
        database,
        "handlers",
        next.id,
        "upsert",
        now,
        next,
      );
      for (const result of affectedResults)
        await queueSyncChange(
          database,
          "results",
          result.id,
          "upsert",
          result.updatedAt,
          result,
        );
    },
  );
  return next.id;
}

export async function saveDogProfile(
  profile: DogProfile,
  database: THSDatabase = db,
) {
  const errors = validateDogProfile(profile);
  if (errors.length) throw new Error(errors.join(". "));
  const now = new Date().toISOString();
  const next = {
    ...profile,
    id: profile.id || crypto.randomUUID(),
    createdAt: profile.createdAt || now,
    updatedAt: now,
  };
  await database.transaction(
    "rw",
    database.dogs,
    database.results,
    database.syncQueue,
    database.syncMeta,
    async () => {
      await database.dogs.put(next);
      await database.results
        .where("dogId")
        .equals(next.id)
        .modify({ dog: next.callName, updatedAt: now });
      const affectedResults = await database.results
        .where("dogId")
        .equals(next.id)
        .toArray();
      await queueSyncChange(
        database,
        "dogs",
        next.id,
        "upsert",
        now,
        next,
      );
      for (const result of affectedResults)
        await queueSyncChange(
          database,
          "results",
          result.id,
          "upsert",
          result.updatedAt,
          result,
        );
    },
  );
  return next.id;
}

export function deleteHandlerProfile(id: string, database: THSDatabase = db) {
  return removeRecord("handlers", id, database);
}

export function deleteDogProfile(id: string, database: THSDatabase = db) {
  return removeRecord("dogs", id, database);
}

export async function saveImportedData(
  results: CompetitionResult[],
  handlers: HandlerProfile[],
  dogs: DogProfile[],
  database: THSDatabase = db,
) {
  await database.transaction(
    "rw",
    database.results,
    database.handlers,
    database.dogs,
    database.syncQueue,
    database.syncMeta,
    async () => {
      await database.results.bulkPut(results);
      await database.handlers.bulkPut(handlers);
      await database.dogs.bulkPut(dogs);
      for (const result of results)
        await queueSyncChange(
          database,
          "results",
          result.id,
          "upsert",
          result.updatedAt,
          result,
        );
      for (const handler of handlers)
        await queueSyncChange(
          database,
          "handlers",
          handler.id,
          "upsert",
          handler.updatedAt,
          handler,
        );
      for (const dog of dogs)
        await queueSyncChange(
          database,
          "dogs",
          dog.id,
          "upsert",
          dog.updatedAt,
          dog,
        );
    },
  );
}

/** Merge against current IndexedDB state under the same write transaction. */
export async function importBackup(
  backup: Backup,
  replace = false,
  database: THSDatabase = db,
) {
  return database.transaction("rw", [database.results, database.handlers, database.dogs,
    database.syncQueue, database.syncMeta], async () => {
    const [results, handlers, dogs] = await Promise.all([
      database.results.toArray(), database.handlers.toArray(), database.dogs.toArray(),
    ]);
    const summaries = [mergeImport(results, backup.results, replace),
      mergeImport(handlers, backup.handlers, replace), mergeImport(dogs, backup.dogs, replace)];
    const accepted = <T extends { id: string }>(incoming: T[], existing: { id: string }[]) => {
      const ids = new Set(existing.map((item) => item.id));
      return incoming.filter((item) => replace || !ids.has(item.id));
    };
    await saveImportedData(accepted(backup.results, results), accepted(backup.handlers, handlers),
      accepted(backup.dogs, dogs), database);
    return summaries.reduce((total, item) => ({ added: total.added + item.added,
      replaced: total.replaced + item.replaced, skipped: total.skipped + item.skipped }),
      { added: 0, replaced: 0, skipped: 0 });
  });
}

export async function bindDatabaseToUser(
  userId: string,
  database: THSDatabase = db,
) {
  await database.transaction(
    "rw",
    database.syncMeta,
    database.syncQueue,
    async () => {
      const current = await database.syncMeta.get(SYNC_META_KEYS.boundUserId);
      if (current && current.value !== userId)
        throw new Error(
          "Diese lokale Installation ist bereits mit einem anderen #Dogsports-Konto verbunden. Melde dich mit dem ursprünglichen Konto an, damit keine Daten vermischt werden.",
        );
      await database.syncMeta.put({
        key: SYNC_META_KEYS.boundUserId,
        value: userId,
      });
      await database.syncQueue.toCollection().modify({ userId });
    },
  );
}

export async function getLocalSyncRecords(database: THSDatabase = db) {
  const [results, handlers, dogs] = await Promise.all([
    database.results.toArray(),
    database.handlers.toArray(),
    database.dogs.toArray(),
  ]);
  return [
    ...results.map((payload) => ({
      entity: "results" as const,
      recordId: payload.id,
      payload,
      updatedAt: payload.updatedAt,
    })),
    ...handlers.map((payload) => ({
      entity: "handlers" as const,
      recordId: payload.id,
      payload,
      updatedAt: payload.updatedAt,
    })),
    ...dogs.map((payload) => ({
      entity: "dogs" as const,
      recordId: payload.id,
      payload,
      updatedAt: payload.updatedAt,
    })),
  ];
}

export async function applyRemoteRecords(
  records: RemoteSyncRecord[],
  database: THSDatabase = db,
) {
  await database.transaction(
    "rw",
    database.results,
    database.handlers,
    database.dogs,
    database.syncQueue,
    async () => {
      for (const record of records) {
        const queued = await database.syncQueue.get(
          syncRecordKey(record.entity_type, record.record_id),
        );
        if (
          queued &&
          Date.parse(queued.updatedAt) >= Date.parse(record.client_updated_at)
        )
          continue;
        if (record.entity_type === "results") {
          if (record.deleted_at) await database.results.delete(record.record_id);
          else await database.results.put(record.payload as CompetitionResult);
        } else if (record.entity_type === "handlers") {
          if (record.deleted_at) await database.handlers.delete(record.record_id);
          else await database.handlers.put(record.payload as HandlerProfile);
        } else if (record.deleted_at) {
          await database.dogs.delete(record.record_id);
        } else {
          await database.dogs.put(record.payload as DogProfile);
        }
      }
    },
  );
}

export async function removeQueueChangesIfUnchanged(
  changes: QueuedSyncChange[],
  database: THSDatabase = db,
) {
  await database.transaction("rw", database.syncQueue, async () => {
    for (const change of changes) {
      const current = await database.syncQueue.get(change.id);
      if (
        current?.updatedAt === change.updatedAt &&
        current.operation === change.operation &&
        JSON.stringify(current.payload) === JSON.stringify(change.payload)
      )
        await database.syncQueue.delete(change.id);
    }
  });
}
