import { useEffect, useState } from 'react';
import { open, save } from '@tauri-apps/plugin-dialog';
import { Plus, X } from 'lucide-react';
import { ConfirmDialog, FieldRow, ToggleRow } from '@/components/ui';
import { useAppStore } from '@/stores/app';
import { api } from '@/services/tauri';
import { formatBytes } from '@/utils/format';
import type { Settings } from '@/types';

type Section = 'general' | 'clipboard' | 'privacy' | 'storage';
const SECTIONS: Array<{ id: Section; label: string }> = [
  { id: 'general', label: 'General' },
  { id: 'clipboard', label: 'Clipboard' },
  { id: 'privacy', label: 'Privacy' },
  { id: 'storage', label: 'Storage' },
];

interface Props {
  onDirtyChange?: (dirty: boolean) => void;
}

export function SettingsPage({ onDirtyChange }: Props) {
  const { settings, stats, saveSettings, refreshStats, refreshEntries, clearHistory } = useAppStore();
  const [section, setSection] = useState<Section>('general');
  const [draft, setDraft] = useState<Settings | null>(settings);
  const [newApp, setNewApp] = useState('');
  const [busy, setBusy] = useState(false);
  const [pendingAction, setPendingAction] = useState<'clear' | 'delete' | null>(null);

  useEffect(() => {
    onDirtyChange?.(draft !== null);
    return () => onDirtyChange?.(false);
  }, [draft, onDirtyChange]);

  if (!settings) return <div className="settings-section"><p>Loading settings…</p></div>;
  const current = draft ?? settings;

  const change = <K extends keyof Settings>(key: K, value: Settings[K]) => {
    setDraft({ ...current, [key]: value });
  };

  const persist = async () => {
    setBusy(true);
    await saveSettings(current);
    setDraft(null);
    setBusy(false);
  };

  const dirty = draft !== null;

  return (
    <div className="settings-page">
      <div className="settings-panel">
      <header className="settings-head">
        <div>
          <h1 className="settings-title">Settings</h1>
          <div className="stage-sub">Stored locally in your user profile</div>
        </div>
        <div className="stage-actions">
          <button className="button" disabled={!dirty} onClick={() => setDraft(null)}>Discard</button>
          <button className="button primary" disabled={!dirty || busy} onClick={() => void persist()}>Save changes</button>
        </div>
      </header>
      <div className="settings-tabs" role="tablist" aria-label="Settings sections">
        {SECTIONS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`settings-tab${section === item.id ? ' active' : ''}`}
            role="tab"
            aria-selected={section === item.id}
            onClick={() => setSection(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="settings-section">
        {section === 'general' && (
          <>
            <h3>General</h3>
            <p className="section-desc">Startup, window behaviour and keyboard shortcuts.</p>
            <div className="settings-group">
              <h4>Startup & window</h4>
              <ToggleRow label="Launch at startup" hint="Register JANUS with Windows login." checked={current.launchAtStartup} onChange={(v) => change('launchAtStartup', v)} />
              <ToggleRow label="Minimize to tray" hint="Closing the main window keeps monitoring active." checked={current.minimizeToTray} onChange={(v) => change('minimizeToTray', v)} />
              <FieldRow label="Theme">
                <select className="field-input" value={current.theme} onChange={(e) => change('theme', e.target.value as Settings['theme'])}>
                  <option value="dark">Dark</option>
                  <option value="light">Light</option>
                  <option value="system">System</option>
                </select>
              </FieldRow>
            </div>
            <div className="settings-group">
              <h4>Keyboard shortcuts</h4>
              <FieldRow label="Quick clipboard">
                <input className="field-input" value={current.mainShortcut} onChange={(e) => change('mainShortcut', e.target.value)} spellCheck={false} />
              </FieldRow>
              <FieldRow label="Pause / resume">
                <input className="field-input" value={current.pauseShortcut} onChange={(e) => change('pauseShortcut', e.target.value)} spellCheck={false} />
              </FieldRow>
              <p className="hint" >
                Format: Ctrl+Shift+V. Invalid or conflicting shortcuts are ignored by Windows; check the log if one does not work.
              </p>
            </div>
          </>
        )}

        {section === 'clipboard' && (
          <>
            <h3>Clipboard</h3>
            <p className="section-desc">What JANUS captures and how long it keeps it.</p>
            <div className="settings-group">
              <h4>Capture</h4>
              <ToggleRow label="Enable monitoring" hint="Pause capture without quitting the app." checked={current.monitoringEnabled} onChange={(v) => change('monitoringEnabled', v)} />
              <ToggleRow label="Capture images" hint="Save screenshots copied to the clipboard." checked={current.captureImages} onChange={(v) => change('captureImages', v)} />
              <FieldRow label="Maximum image size (MB)">
                <input className="field-input" type="number" min={1} max={100} value={current.maxImageSizeMb} onChange={(e) => change('maxImageSizeMb', Number(e.target.value))} />
              </FieldRow>
              <FieldRow label="Duplicate handling">
                <select className="field-input" value={current.duplicateHandling} onChange={(e) => change('duplicateHandling', e.target.value as Settings['duplicateHandling'])}>
                  <option value="skip">Skip identical copies</option>
                  <option value="reorder">Move to top</option>
                </select>
              </FieldRow>
            </div>
            <div className="settings-group">
              <h4>Retention</h4>
              <FieldRow label="Keep history for (days, 0 = forever)">
                <input className="field-input" type="number" min={0} max={3650} value={current.retentionDays} onChange={(e) => change('retentionDays', Number(e.target.value))} />
              </FieldRow>
              <FieldRow label="Maximum entries (0 = unlimited)">
                <input className="field-input" type="number" min={0} max={100000} value={current.maxEntries} onChange={(e) => change('maxEntries', Number(e.target.value))} />
              </FieldRow>
              <p className="hint" >Pinned and favorited entries are never removed by retention.</p>
            </div>
            <div className="settings-group">
              <h4>Developer mode</h4>
              <ToggleRow label="Developer mode" hint="Code detection, language labels and syntax highlighting." checked={current.developerMode} onChange={(v) => change('developerMode', v)} />
              <ToggleRow label="Wrap long code lines" checked={current.lineWrap} onChange={(v) => change('lineWrap', v)} />
            </div>
          </>
        )}

        {section === 'privacy' && (
          <>
            <h3>Privacy</h3>
            <p className="section-desc">JANUS stores everything locally. There is no account, sync, telemetry or network dependency.</p>
            <div className="settings-group">
              <h4>Filtering</h4>
              <ToggleRow label="Sensitive-content filtering" hint="Heuristically skip passwords, tokens and private keys. Not perfect." checked={current.sensitiveFiltering} onChange={(v) => change('sensitiveFiltering', v)} />
            </div>
            <div className="settings-group">
              <h4>Excluded applications</h4>
              <p className="hint" >
                Skip clipboard changes while these executables are in the foreground. Matching is approximate.
              </p>
              <div className="excluded-list">
                {current.excludedApps.map((app) => (
                  <span key={app} className="excluded-chip">
                    {app}
                    <button onClick={() => change('excludedApps', current.excludedApps.filter((item) => item !== app))} aria-label={`Remove ${app}`}>
                      <X size={16} />
                    </button>
                  </span>
                ))}
              </div>
              <div className="inline-form">
                <input className="field-input" placeholder="e.g. passwordmanager.exe" value={newApp} onChange={(e) => setNewApp(e.target.value)} />
                <button
                  className="button"
                  disabled={!newApp.trim()}
                  onClick={() => {
                    const value = newApp.trim();
                    if (!current.excludedApps.includes(value)) change('excludedApps', [...current.excludedApps, value]);
                    setNewApp('');
                  }}
                >
                  <Plus size={16} /> Add
                </button>
              </div>
            </div>
            <div className="settings-group">
              <h4>Delete data</h4>
              <p className="hint" >Clearing history keeps pinned and favorited entries.</p>
              <div className="settings-actions">
                <button className="button danger" onClick={() => setPendingAction('clear')}>Clear ordinary history</button>
              </div>
            </div>
            <div className="privacy-note">
              Clipboard content may contain sensitive information. JANUS stores it unencrypted in a local SQLite database at
              <code> %APPDATA%\com.janus.clipboard</code>. Use the controls above to exclude applications, filter secrets, or delete everything.
            </div>
          </>
        )}

        {section === 'storage' && (
          <>
            <h3>Storage</h3>
            <p className="section-desc">All data lives on this machine. Nothing is uploaded.</p>
            <div className="settings-group">
              <h4>Usage</h4>
              <dl className="meta-grid">
                <dt>Database</dt><dd>{formatBytes(stats?.databaseBytes ?? 0)}</dd>
                <dt>Images</dt><dd>{stats?.imageFiles ?? 0} files, {formatBytes(stats?.imageBytes ?? 0)}</dd>
                <dt>Entries</dt><dd>{stats?.totalEntries ?? 0} total, {stats?.pinnedEntries ?? 0} pinned, {stats?.favoriteEntries ?? 0} favorites</dd>
              </dl>
            </div>
            <div className="settings-group">
              <h4>Backup</h4>
              <div className="settings-actions">
                <button
                  className="button"
                  onClick={async () => {
                    const path = await save({ defaultPath: 'janus-history.json', filters: [{ name: 'JSON', extensions: ['json'] }] });
                    if (!path) return;
                    const count = await api.exportHistory(path);
                    useAppStore.getState().showToast(`Exported ${count} entries`, 'success');
                  }}
                >
                  Export history
                </button>
                <button
                  className="button"
                  onClick={async () => {
                    const path = await open({ filters: [{ name: 'JSON', extensions: ['json'] }] });
                    if (!path) return;
                    const count = await api.importHistory(path);
                    await refreshEntries();
                    await refreshStats();
                    useAppStore.getState().showToast(`Imported ${count} new entries`, 'success');
                  }}
                >
                  Import backup
                </button>
                <button
                  className="button danger"
                  onClick={() => setPendingAction('delete')}
                >
                  Delete everything
                </button>
              </div>
            </div>
          </>
        )}
      </div>
      {pendingAction && (
        <ConfirmDialog
          title={pendingAction === 'delete' ? 'Delete all JANUS data?' : 'Clear history?'}
          message={pendingAction === 'delete'
            ? 'This permanently deletes every entry and captured image on this machine. It cannot be undone.'
            : 'This permanently removes ordinary history. Pinned and favorited entries are kept.'}
          confirmLabel={pendingAction === 'delete' ? 'Delete everything' : 'Clear history'}
          onClose={() => setPendingAction(null)}
          onConfirm={() => {
            const action = pendingAction;
            setPendingAction(null);
            if (action === 'delete') {
              void api.clearAllData().then(async (count) => {
                await refreshEntries();
                await refreshStats();
                useAppStore.getState().showToast(`Deleted all ${count} entries`, 'success');
              });
            } else {
              void clearHistory();
            }
          }}
        />
      )}
      </div>
    </div>
  );
}
