import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { listen } from '@tauri-apps/api/event';
import { CornerDownLeft, Pin, Search, Star, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '@/components/ui';
import { JanusMark } from '@/components/JanusMark';
import { api } from '@/services/tauri';
import { useAppStore } from '@/stores/app';
import type { Entry } from '@/types';
import { formatTime } from '@/utils/format';
import { TypeIcon } from '@/features/clipboard/EntryRow';

export function QuickApp() {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [selected, setSelected] = useState(0);
  const [pendingDelete, setPendingDelete] = useState<Entry | null>(null);
  const [openKey, setOpenKey] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async (search: string) => {
    try {
      const result = await api.listEntries({
        search: search || null,
        filter: null,
        collectionId: null,
        favoritesOnly: null,
        limit: 100,
        offset: 0,
      });
      setEntries(result);
      setSelected(0);
    } catch {
      // The quick interface stays usable even if a refresh fails.
    }
  }, []);

  useEffect(() => {
    void load('');
    inputRef.current?.focus();
    let cancelled = false;
    let unlisten: (() => void) | undefined;
    void listen<Entry>('clipboard://changed', (event) => {
      if (cancelled) return;
      setEntries((current) => [event.payload, ...current.filter((item) => item.id !== event.payload.id)].slice(0, 100));
    }).then((fn) => {
      if (cancelled) fn();
      else unlisten = fn;
    });
    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, [load]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(debounced), 110);
    return () => window.clearTimeout(timer);
  }, [debounced, load]);

  // Replay the entrance animation each time the hidden window regains focus.
  useEffect(() => {
    const onFocus = () => {
      setOpenKey((value) => value + 1);
      setQuery('');
      setDebounced('');
      setSelected(0);
      void load('');
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [load]);

  useEffect(() => {
    inputRef.current?.focus();
  }, [openKey]);

  const filtered = useMemo(() => entries, [entries]);
  const active = filtered[Math.min(selected, Math.max(filtered.length - 1, 0))] ?? null;

  const close = useCallback(() => {
    void api.closeQuickWindow();
  }, []);

  const choose = useCallback(
    async (entry: Entry | null, paste = false) => {
      if (!entry) return;
      try {
        await api.copyEntry(entry.id);
        if (paste) await api.simulatePasteIntoPreviousWindow();
        else await api.restorePreviousWindow();
      } finally {
        close();
      }
    },
    [close],
  );

  const deleteEntry = useCallback(async (entry: Entry) => {
    try {
      await api.deleteEntries([entry.id]);
      await load(debounced);
      useAppStore.getState().showToast('Entry deleted', 'success', {
        label: 'Undo',
        run: () => {
          void api.restoreEntry(entry)
            .then(async () => {
              await load(debounced);
              useAppStore.getState().showToast('Entry restored', 'success');
            })
            .catch((error) => useAppStore.getState().showToast(String(error), 'error'));
        },
      });
    } catch (error) {
      useAppStore.getState().showToast(String(error), 'error');
    }
  }, [debounced, load]);

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      setSelected((value) => Math.min(value + 1, filtered.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setSelected((value) => Math.max(value - 1, 0));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      void choose(active, event.ctrlKey);
    } else if (event.key === 'Delete' && active) {
      event.preventDefault();
      setPendingDelete(active);
    } else if (event.altKey && active && event.key.toLowerCase() === 'f') {
      event.preventDefault();
      void api.updateEntry(active.id, { isFavorite: !active.isFavorite }).then(() => load(debounced));
    } else if (event.altKey && active && event.key.toLowerCase() === 'p') {
      event.preventDefault();
      void api.updateEntry(active.id, { isPinned: !active.isPinned }).then(() => load(debounced));
    }
  };

  return (
    <div className="quick-root" onMouseDown={(event) => { if (event.target === event.currentTarget) close(); }}>
      <div className="quick-panel" key={openKey}>
        <div className="quick-header">
          <span className="brand-mark"><JanusMark size={20} /></span>
          <span className="title">JANUS</span>
          <span className="hint">{filtered.length} results</span>
        </div>
        <div className="quick-search-row">
          <Search size={16} className="quick-search-icon" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setDebounced(event.target.value);
            }}
            onKeyDown={onKeyDown}
            aria-label="Search clipboard"
            aria-controls="quick-results"
            aria-activedescendant={active ? `quick-entry-${active.id}` : undefined}
            placeholder="Search clipboard"
            spellCheck={false}
            autoComplete="off"
          />
          <kbd>esc</kbd>
        </div>
        <div className="quick-list" id="quick-results" role="listbox" aria-label="Quick clipboard results">
          {filtered.length === 0 ? (
            <div className="empty-state">
              <strong>{debounced ? 'No matches' : 'No history yet'}</strong>
              <p>{debounced ? 'Try a different search term.' : 'Copy something in Windows, then open this again.'}</p>
            </div>
          ) : (
            filtered.map((entry, index) => (
              <div
                key={entry.id}
                id={`quick-entry-${entry.id}`}
                role="option"
                aria-selected={index === selected}
                className={`quick-row${index === selected ? ' active' : ''}`}
                onMouseEnter={() => setSelected(index)}
                onClick={() => void choose(entry)}
              >
                <div className="type-badge"><TypeIcon type={entry.contentType} /></div>
                <div className="entry-body">
                  <div className={`preview${entry.contentType === 'code' ? ' mono' : ''}`}>
                    {entry.title || entry.preview || 'Empty entry'}
                  </div>
                  <div className="meta">
                    <span>{formatTime(entry.createdAt)}</span>
                    {entry.sourceApp && <span>{entry.sourceApp}</span>}
                  </div>
                </div>
                <div className="quick-row-actions">
                  {entry.isFavorite && <Star size={16} fill="currentColor" />}
                  {entry.isPinned && <Pin size={16} />}
                  <button
                    className="icon-button"
                    aria-label="Delete entry"
                    onClick={(event) => {
                      event.stopPropagation();
                      setPendingDelete(entry);
                    }}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
        <div className="quick-footer">
          <span><kbd>↑</kbd><kbd>↓</kbd> navigate</span>
          <span><CornerDownLeft size={16} /> Copy and close</span>
          <span><kbd>ctrl</kbd>+<CornerDownLeft size={16} /> Paste directly</span>
          <span><Star size={16} /> <kbd>alt</kbd>+<kbd>f</kbd> favorite</span>
          <span><Pin size={16} /> <kbd>alt</kbd>+<kbd>p</kbd> pin</span>
          <span><Trash2 size={16} /> <kbd>del</kbd></span>
        </div>
      </div>
      {pendingDelete && (
        <ConfirmDialog
          title="Delete this entry?"
          message="You can undo this from the notification that follows."
          confirmLabel="Delete"
          onClose={() => setPendingDelete(null)}
          onConfirm={() => {
            const entry = pendingDelete;
            setPendingDelete(null);
            void deleteEntry(entry);
          }}
        />
      )}
    </div>
  );
}
