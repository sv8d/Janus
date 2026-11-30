export type ContentType = 'text' | 'code' | 'link' | 'image' | 'file' | 'rich' | 'unknown';

export interface Entry {
  id: string;
  contentType: ContentType;
  content: string;
  preview: string;
  contentHash: string;
  title: string | null;
  sourceApp: string | null;
  isPinned: boolean;
  isFavorite: boolean;
  collectionId: string | null;
  language: string | null;
  charCount: number;
  byteSize: number;
  createdAt: number;
  updatedAt: number;
}

export interface Collection {
  id: string;
  name: string;
  icon: string;
  color: string | null;
  position: number;
  createdAt: number;
}

export interface Settings {
  launchAtStartup: boolean;
  minimizeToTray: boolean;
  mainShortcut: string;
  pauseShortcut: string;
  theme: 'dark' | 'light' | 'system';
  monitoringEnabled: boolean;
  retentionDays: number;
  maxEntries: number;
  duplicateHandling: 'skip' | 'reorder';
  captureImages: boolean;
  maxImageSizeMb: number;
  sensitiveFiltering: boolean;
  excludedApps: string[];
  developerMode: boolean;
  lineWrap: boolean;
}

export interface StorageStats {
  totalEntries: number;
  pinnedEntries: number;
  favoriteEntries: number;
  databaseBytes: number;
  imageFiles: number;
  imageBytes: number;
}

export interface EntryQuery {
  search?: string | null;
  filter?: string | null;
  collectionId?: string | null;
  favoritesOnly?: boolean | null;
  limit?: number | null;
  offset?: number | null;
}

export interface NewSnippet {
  title?: string | null;
  content: string;
  contentType?: string | null;
  collectionId?: string | null;
  language?: string | null;
}

export interface EntryPatch {
  title?: string | null;
  content?: string;
  contentType?: string;
  language?: string | null;
  collectionId?: string | null;
  isPinned?: boolean;
  isFavorite?: boolean;
}

export type FilterId = 'all' | 'text' | 'code' | 'links' | 'images' | 'files' | 'favorites';

export type ViewId =
  | { kind: 'overview' }
  | { kind: 'snippets' }
  | { kind: 'history' }
  | { kind: 'favorites' }
  | { kind: 'collections' }
  | { kind: 'collection'; id: string }
  | { kind: 'settings' };
