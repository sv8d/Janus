import { useState } from 'react';
import { ArrowRight, Pin, Plus, Search, Star } from 'lucide-react';
import { api } from '@/services/tauri';
import { TypeIcon } from '@/features/clipboard/EntryRow';
import { useAppStore } from '@/stores/app';
import { formatBytes, formatTime } from '@/utils/format';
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
      <span className="overview__row-prompt">›</span>
      <TypeIcon type={entry.contentType} size={13} />
      <span className="overview__row-time">{formatTime(entry.createdAt)}</span>
      <span className="overview__row-preview">{entry.title || entry.preview || 'Empty entry'}</span>
      {entry.isFavorite && <Star size={11} className="favorite" fill="currentColor" />}
      {entry.isPinned && <Pin size={11} />}
    </button>
  );

  return (
    <div className="overview overview--hero">
      <section className="overview__hero" aria-label="JANUS overview">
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

        {/* ── Left column ── */}
        <div className="overview__col">
          <div className="overview__section">
            <div className="overview__section-head">
              <span className="overview__section-label">recently_copied</span>
              <button type="button" className="text-link" onClick={() => setView({ kind: 'history' })}>
                see all <ArrowRight size={12} />
              </button>
            </div>
            {recent.length ? recent.map(row) : (
              <p className="overview__empty-line">— no entries yet</p>
            )}
            <div className="overview__search-inline">
              <Search size={13} className="overview__search-icon" />
              <input
                className="overview__search-input"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') runSearch(); }}
                placeholder="search clipboard..."
              />
              <button className="button primary" onClick={runSearch}>Search</button>
            </div>
          </div>
        </div>

        {/* ── Right column — separate cards ── */}
        <div className="overview__col">

          {/* At a glance */}
          <div className="overview__section">
            <div className="overview__section-head">
              <span className="overview__section-label">at_a_glance</span>
            </div>
            <div className="overview__stat-list">
              <div className="overview__stat-row">
                <span className="overview__stat-val">{stats?.totalEntries ?? entries.length}</span>
                <span className="overview__stat-key">captured_entries</span>
              </div>
              <div className="overview__stat-row">
                <span className="overview__stat-val">{stats?.pinnedEntries ?? pinned.length}</span>
                <span className="overview__stat-key">pinned_snippets</span>
              </div>
              <div className="overview__stat-row">
                <span className="overview__stat-val">{stats?.favoriteEntries ?? 0}</span>
                <span className="overview__stat-key">favorites</span>
              </div>
              <div className="overview__stat-row">
                <span className="overview__stat-val">{collections.length}</span>
                <span className="overview__stat-key">collections</span>
              </div>
              {(stats?.databaseBytes ?? 0) > 0 && (
                <div className="overview__stat-row overview__stat-row--muted">
                  <span className="overview__stat-val">{formatBytes(stats?.databaseBytes ?? 0)}</span>
                  <span className="overview__stat-key">index_size</span>
                </div>
              )}
            </div>
          </div>

          {/* Kept close */}
          <div className="overview__section">
            <div className="overview__section-head">
              <span className="overview__section-label">kept_close</span>
              <span className="overview__section-count">{pinned.length}</span>
            </div>
            {pinned.length ? pinned.map(row) : (
              <p className="overview__empty-line">— pin an entry to keep it beyond cleanup</p>
            )}
          </div>

          {/* Collections */}
          <div className="overview__section">
            <div className="overview__section-head">
              <span className="overview__section-label">collections</span>
              <button type="button" className="text-link" onClick={() => setView({ kind: 'collections' })}>
                manage <ArrowRight size={12} />
              </button>
            </div>
            {collections.slice(0, 5).map((collection) => (
              <button key={collection.id} type="button" className="overview__row" onClick={() => setView({ kind: 'collection', id: collection.id })}>
                <span className="overview__row-prompt">›</span>
                <span className="overview__coll-dot" style={{ background: collection.color ?? 'var(--gold)' }} />
                <span className="overview__row-preview">{collection.name}</span>
              </button>
            ))}
          </div>

        </div>
      </div>
    </div>
  );
}
