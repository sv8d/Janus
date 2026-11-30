import { useState } from 'react';
import { Copy, Pencil, Pin, Star, Trash2 } from 'lucide-react';
import { ConfirmDialog, IconButton, Modal } from '@/components/ui';
import { X } from 'lucide-react';
import { EntryPreview } from '@/features/clipboard/EntryPreview';
import { useAppStore } from '@/stores/app';
import { formatBytes, formatDate, formatTime } from '@/utils/format';
import { languageName } from '@/utils/highlight';

export function DetailsPanel() {
  const { entries, selectedId, collections, settings, copyEntry, togglePin, toggleFavorite, removeEntry, updateEntry, moveEntries, select } = useAppStore();
  const entry = entries.find((item) => item.id === selectedId) ?? null;
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [deleteOpen, setDeleteOpen] = useState(false);

  if (!entry) {
    return (
      <aside className="details">
        <div className="details-header"><h2>Inspector</h2></div>
        <div className="empty-state">
          <p>Select an entry to see its full content and metadata.</p>
        </div>
      </aside>
    );
  }

  const beginEdit = () => {
    setDraftTitle(entry.title ?? '');
    setDraftContent(entry.content);
    setEditing(true);
  };

  const saveEdit = async () => {
    await updateEntry(entry.id, { title: draftTitle.trim() || null, content: draftContent });
    setEditing(false);
  };

  return (
    <aside className="details open">
      <div className="details-header">
        <h2>Inspector</h2>
        <span className="spacer" />
        <IconButton label="Close inspector" className="inspector-close" onClick={() => select(null)}><X size={16} /></IconButton>
        <IconButton label="Edit entry" onClick={beginEdit}><Pencil size={16} /></IconButton>
        <IconButton label="Copy" onClick={() => void copyEntry(entry)}><Copy size={16} /></IconButton>
        <IconButton label="Delete" tone="danger" onClick={() => setDeleteOpen(true)}><Trash2 size={16} /></IconButton>
      </div>

      <div className="details-body">
        <input
          className="detail-title-input"
          value={entry.title ?? ''}
          placeholder="Untitled entry"
          onChange={(event) => void updateEntry(entry.id, { title: event.target.value || null })}
        />
        <EntryPreview entry={entry} lineWrap={settings?.lineWrap ?? false} developerMode={settings?.developerMode ?? true} />

        <div className="detail-actions">
          <button className="button primary wide" onClick={() => void copyEntry(entry)}>
            <Copy size={16} /> Copy
          </button>
          <button className="button" onClick={() => void toggleFavorite(entry)}>
            <Star size={16} fill={entry.isFavorite ? 'currentColor' : 'none'} />
            {entry.isFavorite ? 'Remove favorite' : 'Favorite'}
          </button>
          <button className="button" onClick={() => void togglePin(entry)}>
            <Pin size={16} /> {entry.isPinned ? 'Unpin' : 'Pin'}
          </button>
          <button className="button" onClick={beginEdit}>
            <Pencil size={16} /> Edit
          </button>
        </div>

        <div className="settings-group">
          <h4>Collection</h4>
          <select
            className="detail-select"
            value={entry.collectionId ?? ''}
            onChange={(event) => void moveEntries([entry.id], event.target.value || null)}
          >
            <option value="">Unassigned</option>
            {collections.map((collection) => (
              <option key={collection.id} value={collection.id}>{collection.name}</option>
            ))}
          </select>
        </div>

        <dl className="meta-grid">
          <dt>Type</dt><dd>{entry.contentType}</dd>
          <dt>Language</dt><dd>{languageName(entry.language)}</dd>
          <dt>Source</dt><dd>{entry.sourceApp ?? 'unknown'}</dd>
          <dt>Created</dt><dd>{formatDate(entry.createdAt)} at {formatTime(entry.createdAt)}</dd>
          <dt>Characters</dt><dd>{entry.charCount.toLocaleString()}</dd>
          <dt>Size</dt><dd>{formatBytes(entry.byteSize)}</dd>
          <dt>ID</dt><dd>{entry.id}</dd>
        </dl>
      </div>

      {editing && (
        <Modal
          title="Edit entry"
          onClose={() => setEditing(false)}
          footer={
            <>
              <button className="button" onClick={() => setEditing(false)}>Cancel</button>
              <button className="button primary" onClick={() => void saveEdit()}>Save changes</button>
            </>
          }
        >
          <div className="form-field">
            <label htmlFor="edit-title">Title</label>
            <input id="edit-title" value={draftTitle} onChange={(event) => setDraftTitle(event.target.value)} />
          </div>
          <div className="form-field">
            <label htmlFor="edit-content">Content</label>
            <textarea id="edit-content" value={draftContent} onChange={(event) => setDraftContent(event.target.value)} />
          </div>
        </Modal>
      )}

      {deleteOpen && (
        <ConfirmDialog
          title="Delete this entry?"
          message="You can undo this from the notification that follows."
          confirmLabel="Delete"
          onClose={() => setDeleteOpen(false)}
          onConfirm={() => { setDeleteOpen(false); void removeEntry(entry); }}
        />
      )}
    </aside>
  );
}
