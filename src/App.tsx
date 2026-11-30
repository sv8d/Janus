import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, ChevronRight, Folder, History, Home, ListChecks, MoreHorizontal, Pause, Pin, Play, Plus, Settings2, Star, Trash2, X } from 'lucide-react';
import { ConfirmDialog, Modal } from '@/components/ui';
import { JanusMark } from '@/components/JanusMark';
import { DetailsPanel } from '@/features/details/DetailsPanel';
import { HistoryList } from '@/features/clipboard/HistoryList';
import { FilterBar, SearchBar } from '@/features/search/SearchBar';
import { SettingsPage } from '@/features/settings/SettingsPage';
import { CollectionsView } from '@/features/collections/CollectionsView';
import { OverviewView } from '@/features/overview/OverviewView';
import { SnippetsView } from '@/features/snippets/SnippetsView';
import { useAppStore } from '@/stores/app';
import type { Collection, Entry, FilterId, ViewId } from '@/types';
import { formatTime } from '@/utils/format';

export default function App() {
  const store = useAppStore();
  const setSearch = useAppStore((state) => state.setSearch);
  const dismissToast = useAppStore((state) => state.dismissToast);
  const [searchInput, setSearchInput] = useState('');
  const [snippetOpen, setSnippetOpen] = useState(false);
  const [snippetTitle, setSnippetTitle] = useState('');
  const [snippetContent, setSnippetContent] = useState('');
  const [snippetCollection, setSnippetCollection] = useState('');
  const [snippetLanguage, setSnippetLanguage] = useState('');
  const [clearOpen, setClearOpen] = useState(false);
  const [settingsDirty, setSettingsDirty] = useState(false);
  const [pendingView, setPendingView] = useState<ViewId | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [collectionsOpen, setCollectionsOpen] = useState(true);
  const [multiSelect, setMultiSelect] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkCollection, setBulkCollection] = useState('');
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let dispose: (() => void) | undefined;
    void store.initialize().then((cleanup) => { dispose = cleanup; });
    return () => dispose?.();
    // Initialize once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchInput), 130);
    return () => window.clearTimeout(timer);
  }, [searchInput, setSearch]);

  useEffect(() => {
    const theme = store.settings?.theme ?? 'light';
    const resolved = theme === 'system'
      ? (window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark')
      : theme;
    document.documentElement.dataset.theme = resolved;
  }, [store.settings?.theme]);

  useEffect(() => {
    if (!store.toast) return;
    const timer = window.setTimeout(() => dismissToast(), store.toast.action ? 7000 : 3200);
    return () => window.clearTimeout(timer);
  }, [store.toast, dismissToast]);

  const view = store.view;
  const viewTitle = (() => {
    if (view.kind === 'overview') return 'Overview';
    if (view.kind === 'snippets') return 'Saved snippets';
    if (view.kind === 'favorites') return 'Favorites';
    if (view.kind === 'collections') return 'Collections';
    if (view.kind === 'collection') {
      return store.collections.find((item) => item.id === view.id)?.name ?? 'Collection';
    }
    return 'All history';
  })();
  const openSnippet = () => {
    setSnippetTitle('');
    setSnippetContent('');
    setSnippetCollection('');
    setSnippetLanguage('');
    setSnippetOpen(true);
  };

  const saveSnippet = async () => {
    if (!snippetContent.trim()) return;
    const created = await store.createSnippet({
      title: snippetTitle.trim() || null,
      content: snippetContent,
      collectionId: snippetCollection || null,
      language: snippetLanguage || null,
    });
    if (created) setSnippetOpen(false);
  };

  const doNavigate = (next: ViewId) => {
    setSearchInput('');
    store.setSearch('');
    store.setView(next);
  };

  const navigate = (next: ViewId) => {
    if (settingsDirty && store.view.kind === 'settings') {
      setPendingView(next);
      return;
    }
    doNavigate(next);
  };

  const exitMulti = () => {
    setMultiSelect(false);
    setSelectedIds([]);
    setBulkCollection('');
  };

  const toggleMulti = () => {
    if (multiSelect) exitMulti();
    else { setMultiSelect(true); setSelectedIds([]); }
  };

  const toggleSelected = (id: string) => {
    setSelectedIds((current) => current.includes(id)
      ? current.filter((item) => item !== id)
      : [...current, id]);
  };

  const onSettingsDirty = useCallback((dirty: boolean) => setSettingsDirty(dirty), []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const modifier = event.ctrlKey || event.metaKey;
      if (modifier && event.key.toLowerCase() === 'f') {
        event.preventDefault();
        searchRef.current?.querySelector('input')?.focus();
      } else if (modifier && event.key === ',') {
        event.preventDefault();
        navigate({ kind: 'settings' });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navigate]);

  useEffect(() => {
    if (!multiSelect) return;
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a') {
        event.preventDefault();
        setSelectedIds(useAppStore.getState().entries.map((entry) => entry.id));
      } else if (event.key === 'Escape') {
        exitMulti();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [multiSelect]);

  useEffect(() => {
    if (!moreOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!moreRef.current?.contains(event.target as Node)) setMoreOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMoreOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [moreOpen]);

  const onEntryCopy = (entry: Entry) => void store.copyEntry(entry);

  return (
    <div className="app-shell">
      <aside className="rail">
        <div className="rail__brand">
          <div className="rail__mark" title="JANUS"><JanusMark size={28} /></div>
          <div>
            <span className="rail__wordmark">JANUS</span>
            <span className="rail__tagline">clipboard memory</span>
          </div>
        </div>
        <nav className="rail__nav" aria-label="Main navigation">
          <RailItem icon={<Home size={19} />} label="Overview" active={view.kind === 'overview'} onClick={() => navigate({ kind: 'overview' })} />
          <RailItem icon={<History size={19} />} label="Clipboard history" active={view.kind === 'history'} onClick={() => navigate({ kind: 'history' })} />
          <RailItem icon={<Star size={19} />} label="Favorites" active={view.kind === 'favorites'} onClick={() => navigate({ kind: 'favorites' })} />
          <div className="rail__group">
            <div className="rail__group-head">
              <div className="rail__group-main">
                <RailItem
                  icon={<Folder size={19} />}
                  label="Collections"
                  active={view.kind === 'collections' || view.kind === 'collection'}
                  onClick={() => navigate({ kind: 'collections' })}
                />
              </div>
              <button
                type="button"
                className="rail__toggle"
                aria-label={collectionsOpen ? 'Collapse collections' : 'Expand collections'}
                aria-expanded={collectionsOpen}
                onClick={() => setCollectionsOpen((open) => !open)}
              >
                {collectionsOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              </button>
            </div>
            {collectionsOpen && store.collections.slice(0, 6).map((collection: Collection) => (
              <button
                key={collection.id}
                type="button"
                className={`rail__item rail__item--child${view.kind === 'collection' && view.id === collection.id ? ' active' : ''}`}
                aria-label={collection.name}
                onClick={() => navigate({ kind: 'collection', id: collection.id })}
              >
                <span className="rail__dot" style={{ color: collection.color ?? 'var(--paper-3)' }} />
                <span className="rail__name">{collection.name}</span>
              </button>
            ))}
          </div>
          <div className="rail__sep" />
          <RailItem icon={<Pin size={19} />} label="Saved snippets" active={view.kind === 'snippets'} onClick={() => navigate({ kind: 'snippets' })} />
          <RailItem icon={<Plus size={19} />} label="New snippet" onClick={openSnippet} />
          <RailItem icon={<Settings2 size={19} />} label="Settings" active={view.kind === 'settings'} onClick={() => navigate({ kind: 'settings' })} />
        </nav>
        <div className="rail__foot">
          <button
            type="button"
            className="rail__status"
            aria-label={store.isPaused ? 'Resume monitoring' : 'Pause monitoring'}
            title={store.isPaused ? 'Resume monitoring' : 'Pause monitoring'}
            onClick={() => void store.toggleMonitoring()}
          >
            <span className={`status-dot${store.isPaused ? ' paused' : ''}`} />
            <span>
              {store.isPaused ? 'Monitoring paused' : 'Monitoring on'}
              <span className="rail__hint">{store.settings?.pauseShortcut ?? 'Ctrl+Shift+P'}</span>
            </span>
          </button>
        </div>
      </aside>

      <main className="stage">
        <div className="view" key={view.kind === 'collection' ? `collection-${view.id}` : view.kind}>
        {view.kind === 'settings' ? (
          <SettingsPage onDirtyChange={onSettingsDirty} />
        ) : view.kind === 'overview' ? (
          <OverviewView onCreateSnippet={openSnippet} />
        ) : view.kind === 'snippets' ? (
          <SnippetsView onCreate={openSnippet} />
        ) : view.kind === 'collections' ? (
          <CollectionsView />
        ) : (
          <>
            <header className="stage-head">
              <div>
                <h1 className="stage-title">{viewTitle}</h1>
                <div className="stage-sub">
                  {store.entries.length} captured. Latest at {store.entries[0] ? formatTime(store.entries[0].createdAt) : '—'}
                </div>
              </div>
              <div className="stage-actions">
                <div className="menu-wrap" ref={moreRef}>
                  <button className="icon-button" aria-label="More actions" aria-expanded={moreOpen} onClick={() => setMoreOpen((open) => !open)}>
                    <MoreHorizontal size={19} />
                  </button>
                  {moreOpen && (
                    <div className="menu-popover" role="menu">
                      <button type="button" role="menuitem" className="menu-item danger" onClick={() => { setMoreOpen(false); setClearOpen(true); }}>
                        <Trash2 size={16} /> Clear history
                      </button>
                    </div>
                  )}
                </div>
                <button className={`button select-toggle${multiSelect ? ' primary' : ''}`} onClick={toggleMulti}>
                  <ListChecks size={16} /> {multiSelect ? 'Done' : 'Select'}
                </button>
                <button className="button" onClick={() => void store.toggleMonitoring()}>
                  {store.isPaused ? <Play size={16} /> : <Pause size={16} />}
                  {store.isPaused ? 'Resume' : 'Pause'}
                </button>
                <button className="button primary" onClick={openSnippet}>
                  <Plus size={16} /> New snippet
                </button>
              </div>
            </header>

            <div className="content-row">
              <section className="history-pane">
                <div ref={searchRef}>
                  <SearchBar value={searchInput} onChange={setSearchInput} />
                </div>
                <FilterBar value={store.filter} onChange={(next: FilterId) => store.setFilter(next)} />
                {multiSelect && (
                  <div className="bulk-bar" role="toolbar" aria-label="Bulk actions">
                    <span className="bulk-count">{selectedIds.length} selected</span>
                    <button className="button" onClick={() => setSelectedIds(store.entries.map((entry) => entry.id))}>Select all</button>
                    <button
                      className="button"
                      disabled={!selectedIds.length}
                      onClick={() => void store.bulkUpdate(selectedIds, { isFavorite: true }, `${selectedIds.length} favorited`).then(exitMulti)}
                    >
                      <Star size={15} /> Favorite
                    </button>
                    <button
                      className="button"
                      disabled={!selectedIds.length}
                      onClick={() => void store.bulkUpdate(selectedIds, { isPinned: true }, `${selectedIds.length} pinned`).then(exitMulti)}
                    >
                      <Pin size={15} /> Pin
                    </button>
                    <select
                      className="field-input bulk-select"
                      value={bulkCollection}
                      aria-label="Move selected entries to collection"
                      disabled={!selectedIds.length}
                      onChange={(event) => {
                        const value = event.target.value || null;
                        void store.moveEntries(selectedIds, value).then(exitMulti);
                      }}
                    >
                      <option value="">Move to collection…</option>
                      {store.collections.map((collection) => (
                        <option key={collection.id} value={collection.id}>{collection.name}</option>
                      ))}
                    </select>
                    <button className="button danger" disabled={!selectedIds.length} onClick={() => setBulkDeleteOpen(true)}>
                      <Trash2 size={15} /> Delete
                    </button>
                    <button className="button" onClick={exitMulti}>Cancel</button>
                  </div>
                )}
                <HistoryList
                  entries={store.entries}
                  selectedId={store.selectedId}
                  multiSelect={multiSelect}
                  selectedIds={selectedIds}
                  onToggleSelected={toggleSelected}
                  onSelect={(entry) => store.select(entry.id)}
                  onCopy={onEntryCopy}
                  onPin={(entry) => void store.togglePin(entry)}
                  onFavorite={(entry) => void store.toggleFavorite(entry)}
                  onDelete={(entry) => void store.removeEntry(entry)}
                  onCreateSnippet={openSnippet}
                />
              </section>
              <DetailsPanel key={store.selectedId ?? 'none'} />
            </div>
          </>
        )}
        </div>
      </main>

      {snippetOpen && (
        <Modal
          title="New pinned snippet"
          onClose={() => setSnippetOpen(false)}
          footer={
            <>
              <button className="button" onClick={() => setSnippetOpen(false)}>Cancel</button>
              <button className="button primary" disabled={!snippetContent.trim()} onClick={() => void saveSnippet()}>Save snippet</button>
            </>
          }
        >
          <div className="form-field">
            <label htmlFor="snippet-title">Title</label>
            <input id="snippet-title" value={snippetTitle} onChange={(event) => setSnippetTitle(event.target.value)} placeholder="e.g. Show uncommitted changes" />
          </div>
          <div className="form-field">
            <label htmlFor="snippet-content">Content</label>
            <textarea id="snippet-content" autoFocus value={snippetContent} onChange={(event) => setSnippetContent(event.target.value)} placeholder="git status --short" />
          </div>
          <div className="form-field">
            <label htmlFor="snippet-collection">Collection</label>
            <select id="snippet-collection" value={snippetCollection} onChange={(event) => setSnippetCollection(event.target.value)}>
              <option value="">Unassigned</option>
              {store.collections.map((collection) => (
                <option key={collection.id} value={collection.id}>{collection.name}</option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="snippet-language">Language</label>
            <select id="snippet-language" value={snippetLanguage} onChange={(event) => setSnippetLanguage(event.target.value)}>
              <option value="">Plain text</option>
              {['rust', 'python', 'typescript', 'javascript', 'bash', 'sql', 'json', 'html', 'css'].map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
          </div>
        </Modal>
      )}

      {clearOpen && (
        <ConfirmDialog
          title="Clear history?"
          message="This permanently removes ordinary history. Pinned and favorited entries are kept."
          onClose={() => setClearOpen(false)}
          onConfirm={() => { setClearOpen(false); void store.clearHistory(); }}
        />
      )}

      {bulkDeleteOpen && (
        <ConfirmDialog
          title={`Delete ${selectedIds.length} entries?`}
          message="You can undo this from the notification that follows."
          confirmLabel="Delete"
          onClose={() => setBulkDeleteOpen(false)}
          onConfirm={() => {
            const entries = store.entries.filter((entry) => selectedIds.includes(entry.id));
            setBulkDeleteOpen(false);
            void store.removeEntries(entries).then(exitMulti);
          }}
        />
      )}

      {pendingView && (
        <ConfirmDialog
          title="Discard unsaved changes?"
          message="Settings you changed on this page have not been saved yet."
          confirmLabel="Discard changes"
          onClose={() => setPendingView(null)}
          onConfirm={() => {
            const target = pendingView;
            setPendingView(null);
            setSettingsDirty(false);
            doNavigate(target);
          }}
        />
      )}

      {store.toast && (
        <div className={`toast ${store.toast.tone}`} key={store.toast.id} role="status" aria-live="polite">
          <span>{store.toast.message}</span>
          {store.toast.action && (
            <button
              type="button"
              className="toast-action"
              onClick={() => {
                store.toast?.action?.run();
                dismissToast();
              }}
            >
              {store.toast.action.label}
            </button>
          )}
          <button type="button" className="icon-button" aria-label="Dismiss notification" onClick={dismissToast}>
            <X size={14} />
          </button>
        </div>
      )}
    </div>
  );
}

function RailItem({ icon, label, active, onClick }: { icon: ReactNode; label: string; active?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      className={`rail__item${active ? ' active' : ''}`}
      aria-label={label}
      title={label}
      aria-current={active ? 'page' : undefined}
      onClick={onClick}
    >
      {icon}
      <span className="rail__name">{label}</span>
    </button>
  );
}
