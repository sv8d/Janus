import { useState } from 'react';
import { ArrowUpRight, Book, Briefcase, Code2, Folder, Pencil, Plus, Star, Trash2, User, type LucideIcon } from 'lucide-react';
import { ConfirmDialog, IconButton, Modal } from '@/components/ui';
import { useAppStore } from '@/stores/app';
import type { Collection } from '@/types';

const ICON_MAP: Record<string, LucideIcon> = {
  folder: Folder,
  code: Code2,
  briefcase: Briefcase,
  user: User,
  book: Book,
  star: Star,
};

const ICONS = [
  { id: 'folder', label: 'Folder' },
  { id: 'code', label: 'Code' },
  { id: 'briefcase', label: 'Work' },
  { id: 'user', label: 'Person' },
  { id: 'book', label: 'Book' },
  { id: 'star', label: 'Star' },
];

export function CollectionsView() {
  const { collections, entries, setView, createCollection, renameCollection, deleteCollection } = useAppStore();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('folder');
  const [editing, setEditing] = useState<Collection | null>(null);
  const [editName, setEditName] = useState('');
  const [editIcon, setEditIcon] = useState('folder');
  const [pendingDelete, setPendingDelete] = useState<Collection | null>(null);

  const countFor = (id: string) => entries.filter((entry) => entry.collectionId === id).length;

  const openCreate = () => {
    setName('');
    setIcon('folder');
    setCreating(true);
  };

  const saveCreate = async () => {
    if (!name.trim()) return;
    await createCollection(name.trim(), icon);
    setCreating(false);
  };

  const openEdit = (collection: Collection) => {
    setEditName(collection.name);
    setEditIcon(collection.icon);
    setEditing(collection);
  };

  const saveEdit = async () => {
    if (!editing || !editName.trim()) return;
    await renameCollection(editing.id, editName.trim(), editIcon);
    setEditing(null);
  };

  return (
    <>
      <header className="stage-head">
        <div>
          <h1 className="stage-title">Collections</h1>
          <div className="stage-sub">{collections.length} collections for grouping snippets by project or context</div>
        </div>
        <div className="stage-actions">
          <button className="button primary" onClick={openCreate}><Plus size={16} /> New collection</button>
        </div>
      </header>

      <div className="collections-view">
        <div className="collection-create">
          <input
            className="field-input"
            style={{ flex: 1, width: 'auto' }}
            placeholder="New collection name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => { if (event.key === 'Enter') void saveCreate(); }}
          />
          <button className="button primary" disabled={!name.trim()} onClick={() => void saveCreate()}><Plus size={16} /> Add</button>
        </div>

        {collections.length === 0 ? (
          <div className="empty-state">
            <Folder size={26} />
            <strong>No collections yet</strong>
            <p>Create one to group pinned snippets. Unassigned items still work perfectly well.</p>
          </div>
        ) : (
          <div className="collection-list">
            {collections.map((collection) => (
              <div
                key={collection.id}
                className="collection-item"
                onClick={() => setView({ kind: 'collection', id: collection.id })}
                role="button"
                tabIndex={0}
                onKeyDown={(event) => { if (event.key === 'Enter') setView({ kind: 'collection', id: collection.id }); }}
              >
                <div className="collection-item__icon" style={{ color: collection.color ?? 'var(--mark)' }}>
                  {(() => { const Icon = ICON_MAP[collection.icon] ?? Folder; return <Icon size={17} />; })()}
                </div>
                <div className="collection-item__name">{collection.name}</div>
                <div className="collection-item__count">{countFor(collection.id)} assigned</div>
                <div className="collection-item__tools" onClick={(event) => event.stopPropagation()}>
                  <IconButton label="Open collection" onClick={() => setView({ kind: 'collection', id: collection.id })}><ArrowUpRight size={15} /></IconButton>
                  <IconButton label="Rename collection" onClick={() => openEdit(collection)}><Pencil size={15} /></IconButton>
                  <IconButton label="Delete collection" tone="danger" onClick={() => setPendingDelete(collection)}><Trash2 size={15} /></IconButton>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {creating && (
        <Modal
          title="New collection"
          onClose={() => setCreating(false)}
          footer={<>
            <button className="button" onClick={() => setCreating(false)}>Cancel</button>
            <button className="button primary" disabled={!name.trim()} onClick={() => void saveCreate()}>Create</button>
          </>}
        >
          <div className="form-field">
            <label htmlFor="collection-name">Name</label>
            <input id="collection-name" autoFocus value={name} onChange={(event) => setName(event.target.value)} />
          </div>
          <div className="form-field">
            <label htmlFor="collection-icon">Visual marker</label>
            <select id="collection-icon" value={icon} onChange={(event) => setIcon(event.target.value)}>
              {ICONS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
            </select>
          </div>
        </Modal>
      )}

      {editing && (
        <Modal
          title="Rename collection"
          onClose={() => setEditing(null)}
          footer={<>
            <button className="button" onClick={() => setEditing(null)}>Cancel</button>
            <button className="button primary" disabled={!editName.trim()} onClick={() => void saveEdit()}>Save</button>
          </>}
        >
          <div className="form-field">
            <label htmlFor="edit-collection-name">Name</label>
            <input id="edit-collection-name" autoFocus value={editName} onChange={(event) => setEditName(event.target.value)} />
          </div>
          <div className="form-field">
            <label htmlFor="edit-collection-icon">Visual marker</label>
            <select id="edit-collection-icon" value={editIcon} onChange={(event) => setEditIcon(event.target.value)}>
              {ICONS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
            </select>
          </div>
        </Modal>
      )}

      {pendingDelete && (
        <ConfirmDialog
          title="Delete collection?"
          message="Entries in this collection become unassigned. Nothing is deleted from history."
          confirmLabel="Delete collection"
          onClose={() => setPendingDelete(null)}
          onConfirm={() => { const target = pendingDelete; setPendingDelete(null); void deleteCollection(target.id); }}
        />
      )}
    </>
  );
}
