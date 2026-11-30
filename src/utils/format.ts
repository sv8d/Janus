import type { Entry } from '@/types';

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** index;
  return `${value >= 10 || index === 0 ? Math.round(value) : value.toFixed(1)} ${units[index]}`;
}

export function formatTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
}

export function formatDate(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

export type DateGroup = 'Today' | 'Yesterday' | 'Earlier';

export function dateGroup(timestamp: number): DateGroup {
  const today = startOfDay(new Date());
  const day = startOfDay(new Date(timestamp));
  if (day === today) return 'Today';
  if (day === today - 86_400_000) return 'Yesterday';
  return 'Earlier';
}

export function groupEntries(entries: Entry[]): Array<{ label: DateGroup; entries: Entry[] }> {
  const groups: Array<{ label: DateGroup; entries: Entry[] }> = [
    { label: 'Today', entries: [] },
    { label: 'Yesterday', entries: [] },
    { label: 'Earlier', entries: [] },
  ];
  for (const entry of entries) {
    groups.find((group) => group.label === dateGroup(entry.createdAt))?.entries.push(entry);
  }
  return groups.filter((group) => group.entries.length > 0);
}
