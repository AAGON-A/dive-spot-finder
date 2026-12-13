import { useState } from 'react';

const EMPTY = {
  name: '', area: '', region: '', lat: '', lng: '', coordsApprox: false,
  siteType: 'reef', entry: 'boat', minDepthM: '', maxDepthM: '', level: 'intermediate',
  currents: '', hazards: '', marineLife: '', bestSeason: '', notes: '',
  maxWaveM: '', maxCurrentKn: '', maxWindKn: '',
};

function Field({ label, children, wide }) {
  return (
    <label className={`field ${wide ? 'field--wide' : ''}`}>
      <span className="field__label">{label}</span>
      {children}
    </label>
  );
}

export default function SiteForm({ site, onSave, onCancel, onDelete }) {
  const [form, setForm] = useState(() => {
    const start = { ...EMPTY };
    for (const key of Object.keys(EMPTY)) if (site?.[key] != null) start[key] = site[key];
    return start;
  });
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  const set = (key) => (e) =>
    setForm((f) => ({ ...f, [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const input = (key, props = {}) => <input value={form[key]} onChange={set(key)} {...props} />;
  const text = (key) => <textarea rows={2} value={form[key]} onChange={set(key)} />;

  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await onSave(form);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="site-form" onSubmit={submit}>
      <h2>{site ? `Edit ${site.name}` : 'Add a dive site'}</h2>
      <div className="field-grid">
        <Field label="Name" wide>{input('name', { required: true })}</Field>
        <Field label="Area">{input('area', { placeholder: 'e.g. Islas Contreras' })}</Field>
        <Field label="Region">{input('region', { placeholder: 'e.g. Coiba, Panama' })}</Field>
        <Field label="Latitude">{input('lat', { required: true, type: 'number', step: 'any' })}</Field>
        <Field label="Longitude">{input('lng', { required: true, type: 'number', step: 'any' })}</Field>
        <label className="field field--check">
          <input type="checkbox" checked={form.coordsApprox} onChange={set('coordsApprox')} />
          <span>Coordinates are approximate</span>
        </label>
        <Field label="Type">
          <select value={form.siteType} onChange={set('siteType')}>
            {['reef', 'pinnacle', 'wall', 'wreck', 'ridge', 'rock formations', 'kelp', 'cave', 'sand', 'other'].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </Field>
        <Field label="Entry">
          <select value={form.entry} onChange={set('entry')}>
            <option value="boat">boat</option>
            <option value="shore">shore</option>
          </select>
        </Field>
        <Field label="Level">
          <select value={form.level} onChange={set('level')}>
            <option value="beginner">beginner</option>
            <option value="intermediate">intermediate</option>
            <option value="advanced">advanced</option>
          </select>
        </Field>
        <Field label="Min depth (m)">{input('minDepthM', { type: 'number', step: 'any' })}</Field>
        <Field label="Max depth (m)">{input('maxDepthM', { type: 'number', step: 'any' })}</Field>
        <Field label="Currents" wide>{text('currents')}</Field>
        <Field label="Hazards" wide>{text('hazards')}</Field>
        <Field label="Marine life" wide>{text('marineLife')}</Field>
        <Field label="Best season" wide>{input('bestSeason')}</Field>
        <Field label="Notes" wide>{text('notes')}</Field>
      </div>

      <p className="section-label">Limits: above one is a Challenging dive, 30% above is Skip (blank = default for the level)</p>
      <div className="field-grid">
        <Field label="Max waves (m)">{input('maxWaveM', { type: 'number', step: 'any' })}</Field>
        <Field label="Max current (kn)">{input('maxCurrentKn', { type: 'number', step: 'any' })}</Field>
        <Field label="Max wind (kn)">{input('maxWindKn', { type: 'number', step: 'any' })}</Field>
      </div>

      {error && <p className="error-text">{error}</p>}
      <div className="form-actions">
        <button type="submit" className="btn btn--primary" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
        <button type="button" className="btn" onClick={onCancel}>Cancel</button>
        {onDelete && (
          <button type="button" className="btn btn--danger" onClick={onDelete}>Delete site</button>
        )}
      </div>
    </form>
  );
}
