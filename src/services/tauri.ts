import { invoke } from '@tauri-apps/api/core';
import type {
  Collection,
  Entry,
  EntryPatch,
  EntryQuery,
  NewSnippet,
  Settings,
  StorageStats,
} from '@/types';

export const api = {
  listEntries: (query: EntryQuery) => invoke<Entry[]>('list_entries', { query }),
  getEntry: (id: string) => invoke<Entry | null>('get_entry', { id }),
  createSnippet: (input: NewSnippet) => invoke<Entry>('create_snippet', { input }),
  updateEntry: (id: string, patch: EntryPatch) => invoke<Entry>('update_entry', { id, patch }),
  deleteEntries: (ids: string[]) => invoke<number>('delete_entries', { ids }),
  restoreEntry: (entry: Entry) => invoke<void>('restore_entry', { entry }),
  clearHistory: () => invoke<number>('clear_history'),
  clearAllData: () => invoke<number>('clear_all_data'),
  copyEntry: (id: string) => invoke<void>('copy_entry', { id }),
  getEntryImage: (id: string) => invoke<string | null>('get_entry_image', { id }),
  copyText: (text: string) => invoke<void>('copy_text', { text }),

  listCollections: () => invoke<Collection[]>('list_collections'),
  createCollection: (name: string, icon?: string | null, color?: string | null) =>
    invoke<Collection>('create_collection', { name, icon, color }),
  renameCollection: (id: string, name: string, icon?: string | null) =>
    invoke<void>('rename_collection', { id, name, icon }),
  deleteCollection: (id: string) => invoke<void>('delete_collection', { id }),
  moveEntries: (ids: string[], collectionId: string | null) =>
    invoke<number>('move_entries', { ids, collectionId }),

  getSettings: () => invoke<Settings>('get_settings'),
  updateSettings: (settings: Settings) => invoke<void>('update_settings', { settings }),
  getStorageStats: () => invoke<StorageStats>('get_storage_stats'),
  exportHistory: (path: string) => invoke<number>('export_history', { path }),
  importHistory: (path: string) => invoke<number>('import_history', { path }),

  getMonitorStatus: () => invoke<boolean>('get_monitor_status'),
  pauseMonitoring: () => invoke<boolean>('pause_monitoring'),
  resumeMonitoring: () => invoke<boolean>('resume_monitoring'),
  toggleMonitoring: () => invoke<boolean>('toggle_monitoring'),
  reregisterShortcuts: () => invoke<void>('reregister_shortcuts'),
  openMainWindow: () => invoke<void>('open_main_window'),
  openQuickWindow: () => invoke<void>('open_quick_window'),
  closeQuickWindow: () => invoke<void>('close_quick_window'),
  restorePreviousWindow: () => invoke<void>('restore_previous_window'),
  simulatePasteIntoPreviousWindow: () => invoke<boolean>('simulate_paste_into_previous_window'),
  quitApp: () => invoke<void>('quit_app'),
  getAppInfo: () => invoke<{ version: string; name: string }>('get_app_info'),
};
