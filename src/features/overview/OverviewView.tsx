import { useState } from 'react';
import { ArrowRight, Pin, Plus, Search, Star } from 'lucide-react';
import { api } from '@/services/tauri';
import { TypeIcon } from '@/features/clipboard/EntryRow';
import { useAppStore } from '@/stores/app';
import { formatTime } from '@/utils/format';
import type { Entry } from '@/types';

export function OverviewView({ onCreateSnippet }: { onCreateSnippet: () => void }) {
  const { entries, collections, stats, isPaused, toggleMonitoring, setView, setSearch, select } = useAppStore();
  const [query, setQuery] = useState('');
  const recent = entries.slice(0, 5);
  const pinned = entries.filter((entry) => entry.isPinned).slice(0, 5);

  const runSearch = () => {
    setSearch(query);
    setView({ kind: 'history' });
  };

  const row = (entry: Entry) => (
    <button key={entry.id} type="button" className="overview__row" onClick={() => { select(entry.id); setView({ kind: 'history' }); }}>
      <TypeIcon type={entry.contentType} size={14} />
      <span className="overview__row-time">{formatTime(entry.createdAt)}</span>
      <span className="overview__row-preview">{entry.title || entry.preview || 'Empty entry'}</span>
      {entry.isFavorite && <Star size={12} className="favorite" fill="currentColor" />}
      {entry.isPinned && <Pin size={12} />}
    </button>
  );

  return (
    <div className="overview overview--hero">
      <section
        className="overview__hero"
        style={{ backgroundImage: `url(/janus-painting.jpg)` }}
        aria-label="JANUS overview"
      >
        <span className="overview__hero-veil" aria-hidden="true" />
        <div className="overview__hero-content">
          <h1 className="overview__greeting">Your clipboard has a memory.</h1>
          <p className="overview__lede">
            Everything you copy stays on this machine. Find it again by searching, or keep the useful things close.
          </p>
          <div className="overview__actions">
            <button className="button primary" onClick={() => setView({ kind: 'history' })}>Browse history</button>
            <button className="button" onClick={() => void api.openQuickWindow()}><Search size={15} /> Quick clipboard</button>
            <button className="button" onClick={() => void toggleMonitoring()}>{isPaused ? 'Resume capture' : 'Pause capture'}</button>
            <button className="button" onClick={onCreateSnippet}><Plus size={15} /> New snippet</button>
          </div>
        </div>
      </section>

      <div className="overview__grid">
        <div className="overview__section">
          <h2>Recently copied</h2>
          {recent.length ? recent.map(row) : <div className="empty-state"><p>Copy something in Windows and it will appear here.</p></div>}
          <button type="button" className="text-link" style={{ marginTop: 16 }} onClick={() => setView({ kind: 'history' })}>
            See all history <ArrowRight size={13} />
          </button>
        </div>

        <div className="overview__section">
          <h2>At a glance</h2>
          <div className="overview__row"><span className="overview__count">{stats?.totalEntries ?? entries.length}</span><span>captured entries</span></div>
          <div className="overview__row"><span className="overview__count">{stats?.pinnedEntries ?? pinned.length}</span><span>pinned snippets</span></div>
          <div className="overview__row"><span className="overview__count">{stats?.favoriteEntries ?? 0}</span><span>favorites</span></div>
          <div className="overview__row"><span className="overview__count">{collections.length}</span><span>collections</span></div>

          <h2 style={{ marginTop: 32 }}>Kept close</h2>
          {pinned.length ? pinned.map(row) : <div className="empty-state"><p>Pin an entry to keep it beyond history cleanup.</p></div>}

          <h2 style={{ marginTop: 32 }}>Collections</h2>
          {collections.slice(0, 5).map((collection) => (
            <button key={collection.id} type="button" className="overview__row" onClick={() => setView({ kind: 'collection', id: collection.id })}>
              <span className="rail__dot" style={{ color: collection.color ?? 'var(--gold)' }} />
              <span className="overview__row-preview">{collection.name}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="overview__section" style={{ marginTop: 40 }}>
        <h2>Search everything</h2>
        <div className="inline-form" style={{ maxWidth: 520 }}>
          <input className="field-input" style={{ width: 'auto', flex: 1 }} value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') runSearch(); }} placeholder="Text, titles, links, source apps" />
          <button className="button primary" onClick={runSearch}>Search</button>
        </div>
      </div>
    </div>
  );
}
