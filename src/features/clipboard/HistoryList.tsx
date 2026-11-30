import { useState, type KeyboardEvent } from 'react';
import { ClipboardList } from 'lucide-react';
import { ConfirmDialog, EmptyState } from '@/components/ui';
import { EntryRow } from './EntryRow';
import { groupEntries } from '@/utils/format';
import type { Entry } from '@/types';

interface Props {
  entries: Entry[];
  selectedId: string | null;
  onSelect: (entry: Entry) => void;
  onCopy: (entry: Entry) => void;
  onPin: (entry: Entry) => void;
  onFavorite: (entry: Entry) => void;
  onDelete: (entry: Entry) => void;
  onCreateSnippet: () => void;
  multiSelect?: boolean;
  selectedIds?: string[];
  onToggleSelected?: (id: string) => void;
}

export function HistoryList({
  entries,
  selectedId,
  onSelect,
  onCopy,
  onPin,
  onFavorite,
  onDelete,
  onCreateSnippet,
  multiSelect = false,
  selectedIds = [],
  onToggleSelected,
}: Props) {
  const [pendingDelete, setPendingDelete] = useState<Entry | null>(null);

  if (entries.length === 0) {
    return (
      <EmptyState
        icon={<ClipboardList size={16} />}
        title="Nothing here yet"
        description="Copy anything in Windows and it will appear here. You can also create a pinned snippet to keep something useful forever."
      />
    );
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (multiSelect) return;
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const index = entries.findIndex((entry) => entry.id === selectedId);
    const nextIndex = event.key === 'ArrowDown'
      ? Math.min(index + 1, entries.length - 1)
      : Math.max(index - 1, 0);
    const next = entries[nextIndex];
    if (!next) return;
    onSelect(next);
    document.getElementById(`entry-${next.id}`)?.focus();
  };

  return (
    <>
    <div className="entry-list" role="listbox" aria-label="Clipboard history" onKeyDown={onKeyDown}>
      {groupEntries(entries).map((group) => (
        <div key={group.label} role="group" aria-label={group.label}>
          <div className="group-label">
            {group.label}
            <span className="group-count">{group.entries.length} captured</span>
          </div>
          {group.entries.map((entry) => (
            <EntryRow
              key={entry.id}
              entry={entry}
              selected={entry.id === selectedId}
              multiSelect={multiSelect}
              checked={selectedIds.includes(entry.id)}
              onToggle={() => onToggleSelected?.(entry.id)}
              onSelect={() => multiSelect ? onToggleSelected?.(entry.id) : onSelect(entry)}
              onCopy={() => onCopy(entry)}
              onPin={() => onPin(entry)}
              onFavorite={() => onFavorite(entry)}
              onDelete={() => setPendingDelete(entry)}
            />
          ))}
        </div>
      ))}
      {entries.length > 0 && (
        <div className="list-footer">
          <div>{entries.length} shown. Older entries are removed by retention.</div>
          <button type="button" className="text-link" onClick={onCreateSnippet}>New snippet</button>
        </div>
      )}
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
          onDelete(entry);
        }}
      />
    )}
    </>
  );
}
