import { Search, X } from 'lucide-react';

interface Props {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

export function SearchBar({ value, onChange, placeholder = 'Search' }: Props) {
  return (
    <div className="search-wrap">
      <Search size={16} className="search-icon" />
      <input
        className="search-input"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label={placeholder}
        placeholder={placeholder}
        spellCheck={false}
        autoComplete="off"
      />
      {value && (
        <button type="button" className="icon-button search-clear" onClick={() => onChange('')} aria-label="Clear search">
          <X size={16} />
        </button>
      )}
    </div>
  );
}

export const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'text', label: 'Text' },
  { id: 'code', label: 'Code' },
  { id: 'links', label: 'Links' },
  { id: 'images', label: 'Images' },
  { id: 'files', label: 'Files' },
  { id: 'favorites', label: 'Favorites' },
] as const;

export function FilterBar({ value, onChange }: { value: string; onChange: (next: 'all' | 'text' | 'code' | 'links' | 'images' | 'files' | 'favorites') => void }) {
  return (
    <div className="filters" role="group" aria-label="Filter history">
      {FILTERS.map((filter) => (
        <button
          key={filter.id}
          type="button"
          className={`filter-chip${value === filter.id ? ' active' : ''}`}
          aria-pressed={value === filter.id}
          onClick={() => onChange(filter.id)}
        >
          {filter.label}
        </button>
      ))}
    </div>
  );
}
