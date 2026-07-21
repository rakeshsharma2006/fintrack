import { db } from "../lib/db";
import { isSupabaseConfigured, supabase } from "../lib/supabase";
import { useSyncStore } from "../store/syncStore";

const TABLES = ["transactions", "budgets", "wishlist", "recurring"] as const;

let lastSyncTime = 0;

export async function pushChanges() {
  if (!isSupabaseConfigured || !supabase) return;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;

  for (const table of TABLES) {
    const pendingItems = await db[table].where("sync_status").equals("pending").toArray();
    if (pendingItems.length === 0) continue;

    // Supabase upsert doesn't expect sync_status
    const uploadData = pendingItems.map(({ sync_status, ...rest }) => ({
      ...rest,
      user_id: user.id,
      updated_at: new Date(rest.updated_at).toISOString(), // ensure timestamptz
    }));

    const { error } = await supabase.from(table).upsert(uploadData);

    if (!error) {
      await db[table].bulkUpdate(
        pendingItems.map((item) => ({
          key: item.id,
          changes: { sync_status: "synced" },
        }))
      );
    } else {
      console.error(`Error pushing ${table}:`, error);
      throw error;
    }
  }
}

export async function pullChanges() {
  if (!isSupabaseConfigured || !supabase) return;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;

  for (const table of TABLES) {
    const { data: remoteItems, error } = await supabase.from(table).select("*").eq("user_id", user.id);
    if (error || !remoteItems) {
      console.error(`Error pulling ${table}:`, error);
      throw error || new Error("Failed to pull remote items");
    }

    for (const remote of remoteItems) {
      const local = await db[table].get(remote.id);
      const remoteUpdatedAt = new Date(remote.updated_at).getTime();

      // Last-Write-Wins
      if (!local || remoteUpdatedAt > local.updated_at) {
        // Strip user_id before saving locally, restore sync_status
        const { user_id, ...rest } = remote;
        await db[table].put({
          ...rest,
          updated_at: remoteUpdatedAt,
          sync_status: "synced",
        });
      }
    }
  }
}

export async function fullSync(force = false) {
  if (!navigator.onLine || !isSupabaseConfigured || !supabase) return;
  
  // Debounce 30 seconds unless forced
  const now = Date.now();
  if (!force && now - lastSyncTime < 30000) return;

  const { setSyncStatus, setLastSyncedAt } = useSyncStore.getState();
  
  try {
    setSyncStatus("syncing");
    await pushChanges();
    await pullChanges();
    
    lastSyncTime = Date.now();
    setLastSyncedAt(lastSyncTime);
    setSyncStatus("idle");
  } catch (error) {
    console.error("Sync failed:", error);
    setSyncStatus("error");
  }
}
