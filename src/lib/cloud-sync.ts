// Keeps the browser copy of each collection in step with the signed-in user's Cloud rows.
// Tools keep reading localStorage synchronously; it is only a per-user cache, Cloud is the source of truth.
import { supabase } from "@/integrations/supabase/client";
import { collections, prepareMigration, type Collection } from "./local-migration";

export const PREFIX = "criarte-vendas-v1-";
export const OWNER_KEY = "criarte-vendas-owner";
export const BACKUP_KEY = "criarte-vendas-local-backup";
export const BACKUP_STATUS_KEY = "criarte-vendas-local-backup-status";

export type SyncStatus = "idle" | "saving" | "error";
let currentUser: string | null = null;
let originalSetItem: ((this: Storage, key: string, value: string) => void) | null = null;
const timers = new Map<Collection, ReturnType<typeof setTimeout>>();
const pending = new Map<Collection, string>();
const listeners = new Set<(s: SyncStatus) => void>();
function emit(s: SyncStatus) {
  listeners.forEach((l) => l(s));
}
export function onSyncStatus(l: (s: SyncStatus) => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export function collectionOf(key: string): Collection | null {
  if (!key.startsWith(PREFIX)) return null;
  const c = key.slice(PREFIX.length) as Collection;
  return collections.includes(c) ? c : null;
}
function rawSet(key: string, value: string) {
  (originalSetItem ?? Storage.prototype.setItem).call(localStorage, key, value);
}

async function push(c: Collection) {
  const value = pending.get(c);
  pending.delete(c);
  timers.delete(c);
  if (value === undefined || !currentUser) return;
  emit("saving");
  const { error } = await supabase
    .from("user_collections")
    .upsert({ user_id: currentUser, collection: c, data: JSON.parse(value) });
  emit(error ? "error" : pending.size ? "saving" : "idle");
}
function queue(c: Collection, value: string) {
  pending.set(c, value);
  const t = timers.get(c);
  if (t) clearTimeout(t);
  timers.set(
    c,
    setTimeout(() => void push(c), 400),
  );
  emit("saving");
}
export async function flush() {
  await Promise.all(
    [...pending.keys()].map((c) => {
      const t = timers.get(c);
      if (t) clearTimeout(t);
      return push(c);
    }),
  );
}

function installWriteThrough() {
  if (originalSetItem) return;
  originalSetItem = Storage.prototype.setItem;
  const orig = originalSetItem;
  Storage.prototype.setItem = function (key: string, value: string) {
    orig.call(this, key, value);
    if (this !== window.localStorage || !currentUser) return;
    const c = collectionOf(key);
    if (c) queue(c, value);
  };
}
function localKeys() {
  return Object.keys(localStorage).filter((k) => collectionOf(k));
}
function removeLocal() {
  localKeys().forEach((k) => localStorage.removeItem(k));
  localStorage.removeItem(OWNER_KEY);
}

/** Data saved before accounts existed is set aside (never deleted, never uploaded without consent). */
function setAsideUnownedData() {
  if (localStorage.getItem(OWNER_KEY)) return;
  const keys = localKeys();
  if (!keys.length || localStorage.getItem(BACKUP_KEY)) return;
  const backup: Record<string, string> = {};
  for (const k of keys) backup[k] = localStorage.getItem(k) ?? "";
  rawSet(BACKUP_KEY, JSON.stringify(backup));
}

export async function hydrate(userId: string) {
  installWriteThrough();
  currentUser = null;
  setAsideUnownedData();
  const { data, error } = await supabase
    .from("user_collections")
    .select("collection,data")
    .eq("user_id", userId);
  if (error) throw error;
  const { data: identity, error: identityError } = await supabase.auth.getUser();
  if (identityError || identity.user?.id !== userId)
    throw Error("Sessão alterada durante a sincronização.");
  removeLocal();
  for (const row of data ?? [])
    if (collections.includes(row.collection as Collection))
      rawSet(PREFIX + row.collection, JSON.stringify(row.data));
  rawSet(OWNER_KEY, userId);
  currentUser = userId;
}

export async function signOutAndClear() {
  await flush();
  currentUser = null;
  removeLocal();
}

export function pendingBackup(): Record<string, string> | null {
  if (localStorage.getItem(BACKUP_STATUS_KEY)) return null;
  const raw = localStorage.getItem(BACKUP_KEY);
  if (!raw) return null;
  try {
    const b = JSON.parse(raw);
    return b && typeof b === "object" ? b : null;
  } catch {
    return null;
  }
}
export function dismissBackup() {
  rawSet(BACKUP_STATUS_KEY, "dismissed");
}

/** Imports set-aside data into the account; collections already in the account are kept as they are. */
export async function importBackup(userId: string) {
  const { data: identity, error: identityError } = await supabase.auth.getUser();
  if (identityError || identity.user?.id !== userId) throw Error("Sessão inválida.");
  const backup = pendingBackup();
  if (!backup) return { imported: 0, existing: 0 };
  const records = prepareMigration({ getItem: (k) => backup[k] ?? null });
  const byCollection = new Set(records.map((r) => r.collection));
  const { data: existingRows, error } = await supabase
    .from("user_collections")
    .select("collection")
    .eq("user_id", userId);
  if (error) throw error;
  const existing = new Set((existingRows ?? []).map((r) => r.collection));
  const rows = [...byCollection]
    .filter((c) => !existing.has(c))
    .map((c) => ({
      user_id: userId,
      collection: c,
      data: JSON.parse(backup[PREFIX + c] ?? "null"),
    }));
  if (rows.length) {
    const { error: e } = await supabase
      .from("user_collections")
      .upsert(rows, { onConflict: "user_id,collection", ignoreDuplicates: true });
    if (e) throw e;
  }
  rawSet(BACKUP_STATUS_KEY, "imported");
  await hydrate(userId);
  return { imported: rows.length, existing: byCollection.size - rows.length };
}
