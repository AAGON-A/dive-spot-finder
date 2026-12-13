import { useCallback, useEffect, useState } from 'react';
import { listSites, createSite, updateSite, deleteSite, ensureAdmin, saveAllForOffline } from './api';
import { formatSavedAt, useInstallPrompt, useOnline } from './offline';
import SiteList from './components/SiteList';
import SiteDetail from './components/SiteDetail';
import SiteForm from './components/SiteForm';
import SiteMap from './components/SiteMap';

export default function App() {
  const [query, setQuery] = useState('');
  const [sites, setSites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  // When the list shown is a saved copy (no signal), the time it was saved.
  const [savedAt, setSavedAt] = useState(null);
  const online = useOnline();
  const install = useInstallPrompt();
  const [selectedId, setSelectedId] = useState(null);
  // 'view' | 'edit' | 'new'
  const [mode, setMode] = useState('view');

  const reload = useCallback(() => {
    setLoading(true);
    return listSites(query)
      .then(({ data, savedAt: saved }) => {
        setSites(data);
        setSavedAt(saved);
        setError(null);
        if (!saved && !query) saveAllForOffline(data);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [query]);

  // Reload when the list changes and when the signal comes back.
  useEffect(() => {
    reload();
    // `online` is listed so a fresh list loads as soon as signal returns.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reload, online]);

  const selected = sites.find((s) => s.id === selectedId) || null;

  async function startEditing(nextMode) {
    if (await ensureAdmin()) setMode(nextMode);
  }

  async function handleSave(form) {
    const saved = mode === 'new' ? await createSite(form) : await updateSite(selected.id, form);
    await reload();
    setSelectedId(saved.id);
    setMode('view');
  }

  async function handleDelete() {
    if (!window.confirm(`Delete ${selected.name}? This cannot be undone.`)) return;
    await deleteSite(selected.id);
    setSelectedId(null);
    setMode('view');
    reload();
  }

  let panel;
  if (mode === 'new') {
    panel = <SiteForm onSave={handleSave} onCancel={() => setMode('view')} />;
  } else if (mode === 'edit' && selected) {
    panel = (
      <SiteForm
        key={selected.id}
        site={selected}
        onSave={handleSave}
        onCancel={() => setMode('view')}
        onDelete={handleDelete}
      />
    );
  } else if (selected) {
    panel = <SiteDetail site={selected} onEdit={() => startEditing('edit')} />;
  } else {
    panel = (
      <div className="detail-panel">
        <div className="detail-panel__empty">
          Pick a dive site to see its info and 7-day outlook.
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      <header className="app__header">
        <div>
          <h1 className="app__title">
            Dive<span>Finder</span>
          </h1>
          <p className="app__tagline">Dive sites, conditions and how tough each day's dive will be.</p>
        </div>
        <div className="app__header-actions">
          {install && <button className="btn" onClick={install}>Install app</button>}
          <button className="btn btn--primary" onClick={() => startEditing('new')}>+ Add site</button>
        </div>
      </header>

      {(!online || savedAt) && (
        <div className="offline-banner" role="status">
          <strong>No signal.</strong>{' '}
          {savedAt
            ? `Showing what was saved on this phone on ${formatSavedAt(savedAt)}. Conditions may have changed since.`
            : 'Showing what was saved on this phone. Conditions may have changed since.'}
        </div>
      )}

      <SiteMap
        sites={sites}
        selectedId={selectedId}
        onSelect={(id) => {
          setSelectedId(id);
          setMode('view');
        }}
      />

      <div className="layout">
        <div>
          <input
            className="search-box"
            type="text"
            placeholder="Search sites, areas, marine life…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {error && <p className="error-text">{error}</p>}
          <SiteList
            sites={sites}
            selectedId={selectedId}
            loading={loading}
            onSelect={(id) => {
              setSelectedId(id);
              setMode('view');
            }}
          />
        </div>
        {panel}
      </div>
    </div>
  );
}
