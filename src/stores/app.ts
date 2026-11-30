import { create } from 'zustand';
import { listen } from '@tauri-apps/api/event';
import { api } from '@/services/tauri';
import type {
  Collection,
  Entry,
  EntryPatch,
  FilterId,
  NewSnippet,
  Settings,
  StorageStats,
  ViewId,
} from '@/types';

interface Toast {
  id: number;
  message: string;
  tone: 'info' | 'success' | 'error';
  action?: { label: string; run: () => void };
}

interface AppState {
  entries: Entry[];
  collections: Collection[];
  settings: Settings | null;
  stats: StorageStats | null;
  view: ViewId;
  filter: FilterId;
  search: string;
  selectedId: string | null;
  isPaused: boolean;
  loading: boolean;
  toast: Toast | null;

  initialize: () => Promise<() => void>;
  refreshEntries: () => Promise<void>;
  refreshCollections: () => Promise<void>;
  refreshSettings: () => Promise<void>;
  refreshStats: () => Promise<void>;
  setView: (view: ViewId) => void;
  setFilter: (filter: FilterId) => void;
  setSearch: (search: string) => void;
  select: (id: string | null) => void;
  showToast: (message: string, tone?: Toast['tone'], action?: Toast['action']) => void;
  dismissToast: () => void;

  copyEntry: (entry: Entry) => Promise<void>;
  togglePin: (entry: Entry) => Promise<void>;
  toggleFavorite: (entry: Entry) => Promise<void>;
  removeEntry: (entry: Entry) => Promise<void>;
  removeEntries: (entries: Entry[]) => Promise<void>;
  bulkUpdate: (ids: string[], patch: EntryPatch, message: string) => Promise<void>;
  clearHistory: () => Promise<void>;
  createSnippet: (input: NewSnippet) => Promise<Entry | null>;
  updateEntry: (id: string, patch: EntryPatch) => Promise<void>;
  createCollection: (name: string, icon?: string) => Promise<void>;
  renameCollection: (id: string, name: string, icon?: string) => Promise<void>;
  deleteCollection: (id: string) => Promise<void>;
  moveEntries: (ids: string[], collectionId: string | null) => Promise<void>;
  saveSettings: (settings: Settings) => Promise<void>;
  toggleMonitoring: () => Promise<void>;
}

function queryFor(view: ViewId, filter: FilterId, search: string) {
  return {
    search: search.trim() || null,
    filter: filter === 'favorites' ? 'favorites' : filter === 'links' ? 'link' : filter === 'images' ? 'image' : filter === 'files' ? 'file' : filter,
    collectionId: view.kind === 'collection' ? view.id : null,
    favoritesOnly: view.kind === 'favorites' ? true : null,
    limit: 500,
    offset: 0,
  };
}

let toastCounter = 0;

export const useAppStore = create<AppState>((set, get) => ({
  entries: [],
  collections: [],
  settings: null,
  stats: null,
  view: { kind: 'overview' },
  filter: 'all',
  search: '',
  selectedId: null,
  isPaused: false,
  loading: false,
  toast: null,

  initialize: async () => {
    set({ loading: true });
    await Promise.all([
      get().refreshEntries(),
      get().refreshCollections(),
      get().refreshSettings(),
      get().refreshStats().catch(() => undefined),
    ]);
    const paused = await api.getMonitorStatus().catch(() => false);
    set({ isPaused: paused, loading: false });

    const unlistenEntry = await listen<Entry>('clipboard://changed', (event) => {
      const incoming = event.payload;
      set((state) => ({
        entries:
          state.search || state.filter !== 'all'
            ? state.entries
            : [incoming, ...state.entries.filter((entry) => entry.id !== incoming.id)].slice(0, 500),
      }));
      get().refreshStats().catch(() => undefined);
    });
    const unlistenStatus = await listen<boolean>('monitor://status', (event) => {
      set({ isPaused: event.payload });
    });
    return () => {
      unlistenEntry();
      unlistenStatus();
    };
  },

  refreshEntries: async () => {
    const { view, filter, search } = get();
    try {
      const entries = await api.listEntries(queryFor(view, filter, search));
      set((state) => ({
        entries,
        selectedId: entries.some((entry) => entry.id === state.selectedId)
          ? state.selectedId
          : (entries[0]?.id ?? null),
      }));
    } catch (error) {
      get().showToast(String(error), 'error');
    }
  },

  refreshCollections: async () => {
    try {
      set({ collections: await api.listCollections() });
    } catch (error) {
      get().showToast(String(error), 'error');
    }
  },

  refreshSettings: async () => {
    try {
      set({ settings: await api.getSettings() });
    } catch (error) {
      get().showToast(String(error), 'error');
    }
  },

  refreshStats: async () => {
    try {
      set({ stats: await api.getStorageStats() });
    } catch {
      // Storage stats are non-critical.
    }
  },

  setView: (view) => {
    set({ view });
    void get().refreshEntries();
  },

  setFilter: (filter) => {
    set({ filter });
    void get().refreshEntries();
  },

  setSearch: (search) => {
    set({ search });
    void get().refreshEntries();
  },

  select: (id) => set({ selectedId: id }),

  showToast: (message, tone = 'info', action) => {
    toastCounter += 1;
    set({ toast: { id: toastCounter, message, tone, action } });
  },

  dismissToast: () => set({ toast: null }),

  copyEntry: async (entry) => {
    try {
      await api.copyEntry(entry.id);
      get().showToast('Copied to clipboard', 'success');
    } catch (error) {
      get().showToast(String(error), 'error');
    }
  },

  togglePin: async (entry) => {
    const next = !entry.isPinned;
    try {
      await api.updateEntry(entry.id, { isPinned: next });
      await get().refreshEntries();
      get().showToast(next ? 'Pinned' : 'Unpinned', 'success');
    } catch (error) {
      get().showToast(String(error), 'error');
    }
  },

  toggleFavorite: async (entry) => {
    const next = !entry.isFavorite;
    try {
      await api.updateEntry(entry.id, { isFavorite: next });
      await get().refreshEntries();
      get().showToast(next ? 'Added to favorites' : 'Removed from favorites', 'success');
    } catch (error) {
      get().showToast(String(error), 'error');
    }
  },

  removeEntry: async (entry) => {
    try {
      await api.deleteEntries([entry.id]);
      await get().refreshEntries();
      await get().refreshStats().catch(() => undefined);
      get().showToast('Entry deleted', 'success', {
        label: 'Undo',
        run: () => {
          void api.restoreEntry(entry)
            .then(async () => {
              await get().refreshEntries();
              await get().refreshStats().catch(() => undefined);
              get().showToast('Entry restored', 'success');
            })
            .catch((error) => get().showToast(String(error), 'error'));
        },
      });
    } catch (error) {
      get().showToast(String(error), 'error');
    }
  },

  removeEntries: async (entries) => {
    if (entries.length === 0) return;
    try {
      await api.deleteEntries(entries.map((entry) => entry.id));
      await get().refreshEntries();
      await get().refreshStats().catch(() => undefined);
      get().showToast(`${entries.length} entries deleted`, 'success', {
        label: 'Undo',
        run: () => {
          void Promise.all(entries.map((entry) => api.restoreEntry(entry)))
            .then(async () => {
              await get().refreshEntries();
              await get().refreshStats().catch(() => undefined);
              get().showToast(`${entries.length} entries restored`, 'success');
            })
            .catch((error) => get().showToast(String(error), 'error'));
        },
      });
    } catch (error) {
      get().showToast(String(error), 'error');
    }
  },

  bulkUpdate: async (ids, patch, message) => {
    if (ids.length === 0) return;
    try {
      await Promise.all(ids.map((id) => api.updateEntry(id, patch)));
      await get().refreshEntries();
      get().showToast(message, 'success');
    } catch (error) {
      get().showToast(String(error), 'error');
    }
  },

  clearHistory: async () => {
    try {
      const count = await api.clearHistory();
      await get().refreshEntries();
      await get().refreshStats().catch(() => undefined);
      get().showToast(`Cleared ${count} entries. Pinned items kept.`, 'success');
    } catch (error) {
      get().showToast(String(error), 'error');
    }
  },

  createSnippet: async (input) => {
    try {
      const entry = await api.createSnippet(input);
      await get().refreshEntries();
      get().showToast('Snippet saved', 'success');
      return entry;
    } catch (error) {
      get().showToast(String(error), 'error');
      return null;
    }
  },

  updateEntry: async (id, patch) => {
    try {
      await api.updateEntry(id, patch);
      await get().refreshEntries();
      get().showToast('Saved', 'success');
    } catch (error) {
      get().showToast(String(error), 'error');
    }
  },

  createCollection: async (name, icon) => {
    try {
      await api.createCollection(name, icon ?? 'folder', null);
      await get().refreshCollections();
      get().showToast('Collection created', 'success');
    } catch (error) {
      get().showToast(String(error), 'error');
    }
  },

  renameCollection: async (id, name, icon) => {
    try {
      await api.renameCollection(id, name, icon ?? null);
      await get().refreshCollections();
    } catch (error) {
      get().showToast(String(error), 'error');
    }
  },

  deleteCollection: async (id) => {
    try {
      await api.deleteCollection(id);
      const currentView = get().view;
      if (currentView.kind === 'collection' && currentView.id === id) {
        set({ view: { kind: 'history' } });
      }
      await Promise.all([get().refreshCollections(), get().refreshEntries()]);
      get().showToast('Collection deleted', 'success');
    } catch (error) {
      get().showToast(String(error), 'error');
    }
  },

  moveEntries: async (ids, collectionId) => {
    try {
      await api.moveEntries(ids, collectionId);
      await get().refreshEntries();
      get().showToast('Moved to collection', 'success');
    } catch (error) {
      get().showToast(String(error), 'error');
    }
  },

  saveSettings: async (settings) => {
    try {
      await api.updateSettings(settings);
      await api.reregisterShortcuts();
      set({ settings });
      get().showToast('Settings saved', 'success');
    } catch (error) {
      get().showToast(String(error), 'error');
    }
  },

  toggleMonitoring: async () => {
    try {
      const paused = await api.toggleMonitoring();
      set({ isPaused: paused });
      get().showToast(paused ? 'Clipboard monitoring paused' : 'Clipboard monitoring resumed');
    } catch (error) {
      get().showToast(String(error), 'error');
    }
  },
}));

// Dev-only handle for browser-based visual QA; removed from production builds.
if (import.meta.env.DEV) {
  (window as unknown as { __JANUS_STORE__?: typeof useAppStore }).__JANUS_STORE__ = useAppStore;
}
