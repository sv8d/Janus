import { useState } from 'react';
import { Copy, Pencil, Plus, Trash2 } from 'lucide-react';
import { ConfirmDialog, IconButton, Modal } from '@/components/ui';
import { TypeIcon } from '@/features/clipboard/EntryRow';
import { useAppStore } from '@/stores/app';
import { formatDate } from '@/utils/format';
import { languageName } from '@/utils/highlight';
import type { Entry } from '@/types';

const LANGUAGES = ['', 'rust', 'python', 'typescript', 'javascript', 'bash', 'sql', 'json', 'html', 'css'];

export function SnippetsView({ onCreate }: { onCreate: () => void }) {
  const { entries, collections, updateEntry, copyEntry, removeEntry, moveEntries } = useAppStore();
  const snippets = entries.filter((entry) => entry.isPinned);
  const [editing, setEditing] = useState<Entry | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [language, setLanguage] = useState('');
  const [collectionId, setCollectionId] = useState('');
  const [pendingDelete, setPendingDelete] = useState<Entry | null>(null);

  const openEdit = (entry: Entry) => {
    setTitle(entry.title ?? '');
    setContent(entry.content);
    setLanguage(entry.language ?? '');
    setCollectionId(entry.collectionId ?? '');
    setEditing(entry);
  };

  const save = async () => {
    if (!editing) return;
    await updateEntry(editing.id, {
      title: title.trim() || null,
      content,
      language: language || null,
      collectionId: collectionId || null,
    });
    await moveEntries([editing.id], collectionId || null);
    setEditing(null);
  };

  return (
    <>
      <header className="stage-head">
        <div>
          <h1 className="stage-title">Saved snippets</h1>
          <div className="stage-sub">Pinned content survives ordinary history cleanup</div>
        </div>
        <div className="stage-actions">
          <button className="button primary" onClick={onCreate}><Plus size={16} /> New snippet</button>
        </div>
      </header>

      <div className="snippets-view">
        <div className="snippet-list">
          {snippets.length === 0 ? (
            <div className="empty-state">
              <PinIcon />
              <strong>No saved snippets</strong>
              <p>Pin an entry from history or create one to keep it here permanently.</p>
            </div>
          ) : snippets.map((entry) => (
            <div key={entry.id} className="snippet-row">
              <div>
                <div className="snippet-row__title">{entry.title || entry.preview.split('\n')[0] || 'Untitled snippet'}</div>
                <div className="snippet-row__body">{entry.content}</div>
                <div className="snippet-row__meta">
                  <span><TypeIcon type={entry.contentType} size={12} /> {entry.contentType}</span>
                  <span>{languageName(entry.language)}</span>
                  <span>{collections.find((item) => item.id === entry.collectionId)?.name ?? 'Unassigned'}</span>
                  <span>{formatDate(entry.createdAt)}</span>
                </div>
              </div>
              <div className="snippet-row__tools">
                <IconButton label="Copy snippet" onClick={() => void copyEntry(entry)}><Copy size={16} /></IconButton>
                <IconButton label="Edit snippet" onClick={() => openEdit(entry)}><Pencil size={16} /></IconButton>
                <IconButton label="Delete snippet" tone="danger" onClick={() => setPendingDelete(entry)}><Trash2 size={16} /></IconButton>
              </div>
            </div>
          ))}
        </div>
      </div>

      {editing && (
        <Modal
          title="Edit snippet"
          onClose={() => setEditing(null)}
          footer={<>
            <button className="button" onClick={() => setEditing(null)}>Cancel</button>
            <button className="button primary" disabled={!content.trim()} onClick={() => void save()}>Save changes</button>
          </>}
        >
          <div className="snippet-editor">
            <div className="form-field"><label htmlFor="snippet-title-edit">Title</label><input id="snippet-title-edit" value={title} onChange={(event) => setTitle(event.target.value)} /></div>
            <div className="form-field"><label htmlFor="snippet-content-edit">Content</label><textarea id="snippet-content-edit" autoFocus value={content} onChange={(event) => setContent(event.target.value)} /></div>
            <div className="form-field"><label htmlFor="snippet-lang-edit">Language</label>
              <select id="snippet-lang-edit" value={language} onChange={(event) => setLanguage(event.target.value)}>
                {LANGUAGES.map((item) => <option key={item} value={item}>{item || 'Plain text'}</option>)}
              </select>
            </div>
            <div className="form-field"><label htmlFor="snippet-collection-edit">Collection</label>
              <select id="snippet-collection-edit" value={collectionId} onChange={(event) => setCollectionId(event.target.value)}>
                <option value="">Unassigned</option>
                {collections.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </div>
          </div>
        </Modal>
      )}

      {pendingDelete && (
        <ConfirmDialog
          title="Delete snippet?"
          message="This removes the pinned entry. You can undo it from the notification that follows."
          confirmLabel="Delete"
          onClose={() => setPendingDelete(null)}
          onConfirm={() => { const entry = pendingDelete; setPendingDelete(null); void removeEntry(entry); }}
        />
      )}
    </>
  );
}

function PinIcon() {
  return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M9 4h6l-1 6 4 4H6l4-4-1-6Z" /><path d="M12 14v6" /></svg>;
}
