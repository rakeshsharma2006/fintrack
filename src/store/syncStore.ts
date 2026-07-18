import { create } from "zustand";

type SyncStatus = "idle" | "syncing" | "error";

interface SyncState {
  syncStatus: SyncStatus;
  lastSyncedAt: number | null;
  setSyncStatus: (status: SyncStatus) => void;
  setLastSyncedAt: (timestamp: number) => void;
}

export const useSyncStore = create<SyncState>((set) => ({
  syncStatus: "idle",
  lastSyncedAt: null,
  setSyncStatus: (status) => set({ syncStatus: status }),
  setLastSyncedAt: (timestamp) => set({ lastSyncedAt: timestamp }),
}));
