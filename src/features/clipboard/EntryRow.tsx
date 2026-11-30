import { useEffect, useState, type MouseEvent } from 'react';
import { Braces, Check, Code2, Copy, File, FileText, Image as ImageIcon, Link2, Pin, Star, Trash2 } from 'lucide-react';
import { IconButton } from '@/components/ui';
import type { ContentType, Entry } from '@/types';
import { formatTime } from '@/utils/format';

export function TypeIcon({ type, size = 16 }: { type: ContentType; size?: number }) {
  const props = { size };
  switch (type) {
    case 'code': return <Code2 {...props} />;
    case 'link': return <Link2 {...props} />;
    case 'image': return <ImageIcon {...props} />;
    case 'file': return <File {...props} />;
    case 'rich': return <Braces {...props} />;
    default: return <FileText {...props} />;
  }
}

interface Props {
  entry: Entry;
  selected: boolean;
  onSelect: () => void;
  onCopy: () => void;
  onPin: () => void;
  onFavorite: () => void;
  onDelete: () => void;
  multiSelect?: boolean;
  checked?: boolean;
  onToggle?: () => void;
}

const TYPE_TITLE: Record<ContentType, string> = {
  text: 'Text',
  code: 'Code',
  link: 'Link',
  image: 'Image',
  file: 'Files',
  rich: 'Rich text',
  unknown: 'Clipboard item',
};

export function EntryRow({ entry, selected, onSelect, onCopy, onPin, onFavorite, onDelete, multiSelect = false, checked = false, onToggle }: Props) {
  const title = entry.title?.trim() || TYPE_TITLE[entry.contentType];
  const stateLabel = [entry.isFavorite && 'favorited', entry.isPinned && 'pinned'].filter(Boolean).join(', ');
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') close(); };
    window.addEventListener('mousedown', close);
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('mousedown', close); window.removeEventListener('keydown', onKey); };
  }, [menu]);

  const openMenu = (event: MouseEvent<HTMLDivElement>) => {
    event.preventDefault();
    onSelect();
    setMenu({ x: Math.min(event.clientX, window.innerWidth - 190), y: Math.min(event.clientY, window.innerHeight - 170) });
  };
  return (
    <div
      id={`entry-${entry.id}`}
      className={`entry-row${selected ? ' selected' : ''}${multiSelect ? ' multi' : ''}${checked ? ' checked' : ''}`}
      role="option"
      tabIndex={0}
      onClick={onSelect}
      onDoubleClick={multiSelect ? undefined : onCopy}
      onContextMenu={multiSelect ? undefined : openMenu}
      aria-selected={multiSelect ? checked : selected}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          if (multiSelect) onToggle?.();
          else onSelect();
        }
      }}
    >
      {multiSelect ? (
        <button
          type="button"
          className={`row-check${checked ? ' checked' : ''}`}
          aria-label={checked ? 'Deselect entry' : 'Select entry'}
          aria-pressed={checked}
          onClick={(event) => { event.stopPropagation(); onToggle?.(); }}
        >
          {checked && <Check size={13} strokeWidth={2.4} />}
        </button>
      ) : (
        <div className="entry-stamp">
          <span className="entry-tick" aria-hidden="true" />
          <time className="entry-time" dateTime={new Date(entry.createdAt).toISOString()}>{formatTime(entry.createdAt)}</time>
        </div>
      )}
      <div className="type-badge"><TypeIcon type={entry.contentType} /></div>
      <div className="entry-body">
        <div className="entry-title">
          <span>{title}</span>
          {stateLabel && (
            <span className="entry-flags" aria-label={stateLabel} title={stateLabel}>
              {entry.isFavorite && <Star size={12} className="favorite" fill="currentColor" aria-hidden="true" />}
              {entry.isPinned && <Pin size={12} aria-hidden="true" />}
            </span>
          )}
        </div>
        <div className={`entry-preview${entry.contentType === 'code' ? ' mono' : ''}`}>
          {entry.preview || 'Empty entry'}
        </div>
        <div className="entry-tags">
          {entry.sourceApp && <span className="entry-tag">{entry.sourceApp}</span>}
          {entry.language && <span className="entry-tag">{entry.language}</span>}
          {!entry.sourceApp && !entry.language && <span className="entry-tag">{TYPE_TITLE[entry.contentType]}</span>}
        </div>
      </div>
      <div className="entry-actions">
        <IconButton label="Copy" onClick={onCopy}><Copy size={16} /></IconButton>
        <IconButton label={entry.isFavorite ? 'Remove favorite' : 'Favorite'} tone="accent" active={entry.isFavorite} onClick={onFavorite}>
          <Star size={16} fill={entry.isFavorite ? 'currentColor' : 'none'} />
        </IconButton>
        <IconButton label={entry.isPinned ? 'Unpin' : 'Pin'} tone="accent" active={entry.isPinned} onClick={onPin}><Pin size={16} /></IconButton>
        <IconButton label="Delete" tone="danger" onClick={onDelete}><Trash2 size={16} /></IconButton>
      </div>
      {menu && (
        <div className="context-menu" style={{ left: menu.x, top: menu.y }} onMouseDown={(event) => event.stopPropagation()} onClick={() => setMenu(null)}>
          <button type="button" className="menu-item" onClick={onCopy}><Copy size={15} /> Copy</button>
          <button type="button" className="menu-item" onClick={onFavorite}><Star size={15} /> {entry.isFavorite ? 'Remove favorite' : 'Favorite'}</button>
          <button type="button" className="menu-item" onClick={onPin}><Pin size={15} /> {entry.isPinned ? 'Unpin' : 'Pin'}</button>
          <button type="button" className="menu-item danger" onClick={onDelete}><Trash2 size={15} /> Delete</button>
        </div>
      )}
    </div>
  );
}
