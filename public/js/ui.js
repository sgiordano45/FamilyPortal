import { html, useState, useEffect, useRef } from './vendor-preact.js';
import ICONS from './icons.js';
import { store, subscribe, members, get } from './store.js';
export { html, useState, useEffect, useRef };

// f() runs once on mount to catch data that landed before this subscribed.
export function useStore() { const [, set] = useState(0); useEffect(() => { const f = () => set(n => n + 1), off = subscribe(f); f(); return off; }, []); return store; }
export const Icon = ({ n, size = 22 }) => html`<svg class="icon" width=${size} height=${size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" dangerouslySetInnerHTML=${{ __html: ICONS[n] || ICONS.list }}></svg>`;
export const go = id => { location.hash = id; };
export const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

export const Btn = ({ icon, children, kind = '', label, ...p }) => html`<button type="button" class=${'btn ' + kind + (children ? '' : ' only')} aria-label=${label} title=${label} ...${p}>${icon && html`<${Icon} n=${icon} size=${20}/>`}${children}</button>`;
export const Check = ({ on, label, onChange, color = '' }) => html`<button type="button" role="checkbox" aria-checked=${!!on} aria-label=${label} class="check" data-c=${color} onClick=${e => { e.stopPropagation(); onChange(!on); }}><span>${on && html`<${Icon} n="check" size=${18}/>`}</span></button>`;
export const Who = ({ id }) => { const m = id && get(id); return m ? html`<span class="who" data-c=${m.color} title=${m.name}>${m.name}</span>` : null; };

export function Head({ p, title, sub, children }) {
  return html`<header class="head" data-c=${p?.color || 'yellow'}><div class="wrap"><div class="head-t"><h1>${title || p.name}</h1>${sub && html`<p>${sub}</p>`}</div>${children && html`<div class="head-a">${children}</div>`}</div></header>`;
}
/** Bottom sheet on phones, centered dialog on wider screens. */
export function Sheet({ title, onClose, children, foot }) {
  const ref = useRef();
  useEffect(() => { const d = ref.current; d.showModal(); return () => d.open && d.close(); }, []);
  return html`<dialog ref=${ref} class="sheet" aria-label=${title} onCancel=${e => { e.preventDefault(); onClose(); }} onClick=${e => e.target === ref.current && onClose()}>
    <div class="sheet-in"><div class="sheet-h"><h2>${title}</h2><${Btn} icon="x" label="Close" onClick=${onClose}/></div><div class="sheet-b">${children}</div>${foot && html`<div class="sheet-f">${foot}</div>`}</div></dialog>`;
}
/** fields: [{k, label, type, options, hint}] edits a copy and hands it back on Save. */
export function FormSheet({ title, fields, value = {}, onSave, onClose, onDelete, saveText = 'Save', extra }) {
  const [v, set] = useState(value);
  const [err, setErr] = useState('');
  const put = (k, x) => set(o => ({ ...o, [k]: x }));
  const submit = e => { e.preventDefault(); const miss = fields.find(f => f.need && !String(v[f.k] ?? '').trim()); if (miss) return setErr(`${miss.label} can't be empty.`); if (onSave(v) !== false) onClose(); };
  return html`<${Sheet} title=${title} onClose=${onClose}><form onSubmit=${submit}>
    ${fields.map(f => html`<${Field} key=${f.k} f=${f} v=${v[f.k]} set=${x => put(f.k, x)}/>`)}
    ${err && html`<p class="err" role="alert">${err}</p>`}
    <div class="sheet-f"><${Btn} kind="main" type="submit">${saveText}<//>${extra && extra(v, onClose)}${onDelete && html`<${Btn} kind="danger" icon="trash-2" onClick=${() => { onDelete(); onClose(); }}>Delete<//>`}</div>
  </form><//>`;
}
export function Field({ f, v, set }) {
  const id = (f.type === 'toggle' ? 's-' : 'f-') + f.k;
  if (f.type === 'toggle') return html`<label class="toggle" for=${id}><span>${f.label}${f.hint && html`<small>${f.hint}</small>`}</span><input id=${id} type="checkbox" role="switch" checked=${!!v} onChange=${e => set(e.target.checked)}/></label>`;
  if (f.type === 'pick') return html`<fieldset class="pick"><legend>${f.label}</legend><div>${f.options.map(([val, text, c]) => html`<button type="button" aria-pressed=${(v ?? '') === val} data-c=${c || ''} onClick=${() => set(val)}>${text}</button>`)}</div></fieldset>`;
  if (f.type === 'every') return html`<div class="field"><label for=${id}>${f.label}</label><div class="row2"><input id=${id} type="number" inputmode="numeric" min="1" max="99" value=${v?.every ?? 1} onInput=${e => set({ ...v, every: Math.max(1, Math.min(99, +e.target.value || 1)) })}/><select aria-label="Unit" value=${v?.unit || 'month'} onChange=${e => set({ ...v, unit: e.target.value })}>${['day', 'week', 'month', 'year'].map(u => html`<option value=${u}>${u}s</option>`)}</select></div></div>`;
  const common = { id, value: v ?? '', onInput: e => set(e.target.value), placeholder: f.placeholder || '' };
  return html`<div class="field"><label for=${id}>${f.label}</label>${f.type === 'area' ? html`<textarea rows=${f.rows || 3} ...${common}></textarea>` : f.type === 'select' ? html`<select id=${id} value=${v ?? ''} onChange=${e => set(e.target.value)}>${f.options.map(([a, b]) => html`<option value=${a}>${b}</option>`)}</select>` : html`<input type=${f.type || 'text'} autocomplete="off" ...${common}/>`}${f.hint && html`<small>${f.hint}</small>`}</div>`;
}
export const whoField = (label = 'Who') => ({ k: 'who', label, type: 'pick', options: [['', 'Anyone'], ...members().map(m => [m.id, m.name, m.color])] });

export function AddBar({ placeholder, onAdd, button = 'Add' }) {
  const [t, set] = useState('');
  const submit = e => { e.preventDefault(); if (!t.trim()) return; if (onAdd(t.trim()) !== false) set(''); };
  return html`<form class="add" onSubmit=${submit}><input id="add-box" aria-label=${placeholder} placeholder=${placeholder} value=${t} enterkeyhint="done" autocomplete="off" onInput=${e => set(e.target.value)}/><${Btn} kind="main" type="submit" icon="plus">${button}<//></form>`;
}
export const Empty = ({ children, title }) => html`<div class="empty"><strong>${title}</strong><p>${children}</p></div>`;
export async function copy(text) { try { await navigator.clipboard.writeText(text); return true; } catch { return false; } }
export const safeUrl = u => /^https?:\/\//i.test(u || '') ? u : null;
