import { html, useState, useEffect, useRef, Head, Btn, Check, Icon, FormSheet, Sheet, AddBar, Empty, Field, plural } from '../ui.js';
import { store, kind, commit, save, remove, notify, uid } from '../store.js';
import { interpret } from '../shared/voice.js';
import { resort } from '../shared/aisles.js';
import { readList, importOps } from '../shared/import.js';

export const itemOps = (portal, text) => interpret(text, store.docs, { me: store.me, defaultPortal: portal.id });
/** Adds typed text to exactly this list, even when an item's name sounds like another list. */
export function addTo(portal, text) {
  const r = interpret(text.replace(/^add\s+/i, ''), store.docs.filter(d => d.kind !== 'portal' || d.id === portal.id).filter(d => d.kind !== 'care' && d.kind !== 'task'), { me: store.me, defaultPortal: portal.id });
  if (!r.ops.length) { notify(r.speech); return false; }
  commit(r.ops, r.speech);
}
const flag = (k, v) => { try { return v === undefined ? localStorage.getItem(k) === '1' : localStorage.setItem(k, v ? '1' : '0'); } catch { return false; } };

export function ListView({ p }) {
  const [shop, setShop] = useState(() => flag('shop-' + p.id));
  const [edit, setEdit] = useState(null), [aisles, setAisles] = useState(false), [cart, setCart] = useState(false), [more, setMore] = useState(false), [arrange, setArrange] = useState(null);
  const items = kind('item', p.id).sort((a, b) => (a.sort || 0) - (b.sort || 0));
  const left = items.filter(i => !i.checked), done = items.filter(i => i.checked);
  const staples = items.filter(i => i.staple), off = staples.filter(i => i.checked);
  const known = new Set((p.sections || []).map(s => s.id));
  const groups = [...(p.sections || []).map(s => ({ ...s, items: items.filter(i => i.section === s.id) })), { id: '', name: 'Not sorted yet', items: items.filter(i => !known.has(i.section)) }];
  const mode = on => { flag('shop-' + p.id, on); setShop(on); setCart(false); scrollTo(0, 0); };
  useEffect(() => { if (!shop) return; let lock; navigator.wakeLock?.request('screen').then(l => lock = l).catch(() => {}); return () => lock?.release(); }, [shop]);
  const toggle = i => save(i.id, { checked: !i.checked }, i.checked ? null : `${i.name} checked off`);
  const uncheckStaples = () => commit(off.map(i => ({ id: i.id, patch: { checked: false } })), `${plural(off.length, 'staple')} back on the list`);

  if (shop) return html`<div class="shop" data-c=${p.color}>
    <div class="shop-top"><div class="wrap"><div><h1>${left.length ? `${left.length} to get` : 'All done'}</h1><p>${done.length} checked off</p></div><${Btn} kind="solid" onClick=${() => mode(false)}>End trip<//></div><div class="bar" role="img" aria-label=${`${done.length} of ${items.length} checked`}><i style=${{ width: `${items.length ? done.length / items.length * 100 : 0}%` }}></i></div></div>
    <main class="wrap">${groups.map(g => { const open = g.items.filter(i => !i.checked); return open.length > 0 && html`<section key=${g.id} class="aisle"><h2>${g.name}<span>${open.length}</span></h2><ul>${open.map(i => html`<${Row} key=${i.id} i=${i} toggle=${toggle} big/>`)}</ul></section>`; })}
    ${!left.length && html`<${Empty} title="Everything is in the cart">End the trip when you're through the checkout.<//>`}
    ${done.length > 0 && html`<section class="cart"><${Btn} icon=${cart ? 'chevron-up' : 'chevron-down'} onClick=${() => setCart(!cart)}>${cart ? 'Hide' : 'Show'} checked items (${done.length})<//>${cart && html`<ul>${done.map(i => html`<${Row} key=${i.id} i=${i} toggle=${toggle} big/>`)}</ul>`}</section>`}</main></div>`;

  return html`<${Head} p=${p} sub=${left.length ? `${plural(left.length, 'item')} to get` : 'Nothing to get'}><${Btn} kind="solid" icon="shopping-cart" onClick=${() => mode(true)}>Shop<//><//>
  <main class="wrap">
    <${AddBar} placeholder="Add milk, eggs, 2 lb chicken" onAdd=${t => addTo(p, t)}/>
    <div class="tools"><${Btn} kind="staple" icon="star" disabled=${!off.length} onClick=${uncheckStaples}>${off.length ? `Uncheck ${plural(off.length, 'staple')}` : staples.length ? 'All staples are on the list' : 'No staples yet'}<//><${Btn} icon="list" onClick=${() => setAisles(true)}>Aisles<//><${Btn} icon="trash-2" label="Clean up the list" onClick=${() => setMore(true)}/></div>
    ${!items.length && html`<${Empty} title="This list is empty">Type above, separating items with commas. Each one lands in its aisle.<//>`}
    <div class="aisles">${groups.map(g => g.items.length > 0 && html`<section key=${g.id} class="aisle" data-c=${p.color}><h2>${g.name}<span>${g.items.filter(i => !i.checked).length || ''}</span>${g.items.length > 1 && html`<button type="button" class="grip" aria-label=${`Reorder ${g.name}`} title="Reorder" onClick=${() => setArrange(g)}><${Icon} n="grip-vertical"/></button>`}</h2><ul>${g.items.map(i => html`<${Row} key=${i.id} i=${i} toggle=${toggle} open=${() => setEdit(i)}/>`)}</ul></section>`)}</div>
  </main>
  ${edit && html`<${ItemSheet} i=${edit} p=${p} items=${items} onClose=${() => setEdit(null)}/>`}
  ${arrange && html`<${ArrangeSheet} g=${arrange} onClose=${() => setArrange(null)}/>`}
  ${aisles && html`<${AisleSheet} p=${p} items=${items} onClose=${() => setAisles(false)}/>`}
  ${more && html`<${Sheet} title="Clean up" onClose=${() => setMore(false)}><p>Checked items stay so they're easy to bring back. Clear the one-offs when the list gets long. Staples are kept.</p><div class="sheet-f"><${Btn} kind="main" onClick=${() => { const x = done.filter(i => !i.staple); setMore(false); x.length ? commit(x.map(i => ({ id: i.id, del: true })), `${plural(x.length, 'item')} cleared`) : notify('No checked one-offs to clear'); }}>Clear ${plural(done.filter(i => !i.staple).length, 'checked one-off')}<//><${Btn} onClick=${() => { setMore(false); left.length ? commit(left.map(i => ({ id: i.id, patch: { checked: true } })), 'Everything checked off') : notify('Everything is already checked'); }}>Check everything off<//></div><//>`}`;
}
export function Row({ i, toggle, open, big }) {
  return html`<li class=${'item' + (i.checked ? ' off' : '') + (big ? ' big' : '')} onClick=${big ? () => toggle(i) : undefined}><${Check} on=${i.checked} label=${`${i.checked ? 'Uncheck' : 'Check off'} ${i.name}`} onChange=${() => toggle(i)}/><button type="button" class="item-t" onClick=${big ? undefined : open}><b>${i.name}</b>${i.qty && html`<span class="qty">${i.qty}</span>`}${i.note && html`<small>${i.note}</small>`}</button>${open && html`<button type="button" class=${'star' + (i.staple ? ' on' : '')} aria-pressed=${!!i.staple} aria-label=${`Staple: ${i.name}`} title=${i.staple ? 'Staple' : 'Make this a staple'} onClick=${() => save(i.id, { staple: !i.staple })}><${Icon} n="star" size=${20}/></button>`}</li>`;
}
export function ItemSheet({ i, p, items, onClose }) {
  const has = !!p.sections?.length;
  const fields = [{ k: 'name', label: 'Item', need: true }, { k: 'qty', label: 'Amount', placeholder: '2 lb' }, { k: 'note', label: 'Note', placeholder: 'Brand, size, which kind' },
    ...(has ? [{ k: 'section', label: 'Aisle', type: 'select', options: [...(p.sections.some(s => s.id === i.section) ? [] : [['', 'Not sorted yet']]), ...p.sections.map(s => [s.id, s.name])] }, { k: 'staple', label: 'Staple', type: 'toggle', hint: 'Comes back with the staples button' }] : [])];
  const move = d => { const peers = items.filter(x => x.section === i.section), at = peers.findIndex(x => x.id === i.id), o = peers[at + d]; if (!o) return; const order = [...peers]; [order[at], order[at + d]] = [order[at + d], order[at]]; const slots = peers.map(x => x.sort || 0); const base = Math.min(...slots); commit(order.map((x, n) => ({ id: x.id, patch: { sort: base + n / 1000 } }))); notify(`${i.name} moved ${d < 0 ? 'up' : 'down'}`); };
  return html`<${FormSheet} title="Edit item" value=${{ ...i, section: p.sections?.some(s => s.id === i.section) ? i.section : '' }} fields=${fields} onClose=${onClose} onSave=${v => save(i.id, { name: v.name.trim(), qty: v.qty || '', note: v.note || '', section: v.section || '', staple: !!v.staple })} onDelete=${() => remove(i.id, `${i.name} deleted`)} extra=${() => html`<${Btn} icon="chevron-up" label="Move up" onClick=${() => move(-1)}/><${Btn} icon="chevron-down" label="Move down" onClick=${() => move(1)}/>`}/>`;
}
/** Drag items into order. Rows only shift visually until the drop, because moving the held row in the page would end the touch. */
function ArrangeSheet({ g, onClose }) {
  const [list, setList] = useState(g.items), [drag, setDrag] = useState(null), ul = useRef(), d = useRef(null);
  const to = (from, at) => setList(l => { const a = [...l]; a.splice(at, 0, ...a.splice(from, 1)); return a; });
  const update = () => { const c = d.current, dy = c.y - c.y0 + c.box.scrollTop - c.top0, mid = c.rows[c.from].mid + dy; c.to = c.rows.filter((r, k) => k !== c.from && r.mid < mid).length; setDrag({ from: c.from, to: c.to, dy, h: c.rows[c.from].h }); };
  const tick = () => { const c = d.current; if (!c) return; const b = c.box.getBoundingClientRect(), step = c.y < b.top + 56 ? -9 : c.y > b.bottom - 56 ? 9 : 0; if (step) { const was = c.box.scrollTop; c.box.scrollTop += step; if (c.box.scrollTop !== was) update(); } c.raf = requestAnimationFrame(tick); };
  const down = from => e => { if (e.button || d.current) return; e.preventDefault(); e.currentTarget.focus(); e.currentTarget.setPointerCapture(e.pointerId); const box = ul.current.closest('.sheet-b'); d.current = { from, to: from, y: e.clientY, y0: e.clientY, box, top0: box.scrollTop, rows: [...ul.current.children].map(li => ({ mid: li.offsetTop + li.offsetHeight / 2, h: li.offsetHeight })) }; update(); tick(); };
  const move = e => { if (d.current) { d.current.y = e.clientY; update(); } };
  const drop = keep => () => { const c = d.current; if (!c) return; cancelAnimationFrame(c.raf); d.current = null; setDrag(null); if (keep && c.to !== c.from) to(c.from, c.to); };
  useEffect(() => () => d.current && cancelAnimationFrame(d.current.raf), []);
  const key = k => e => { const s = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (!s) return; e.preventDefault(); if (list[k + s]) to(k, k + s); };
  const shift = k => !drag ? 0 : k === drag.from ? drag.dy : k > drag.from && k <= drag.to ? -drag.h : k < drag.from && k >= drag.to ? drag.h : 0;
  const done = () => { const base = Math.min(...g.items.map(i => i.sort || 0)); onClose(); if (list.some((i, n) => i !== g.items[n])) commit(list.map((i, n) => ({ id: i.id, patch: { sort: base + n / 1000 } })), `${g.name} reordered`); };
  return html`<${Sheet} title=${g.name} onClose=${onClose} foot=${html`<${Btn} kind="main" onClick=${done}>Save order<//><${Btn} onClick=${() => setList([...list].sort((a, b) => a.name.localeCompare(b.name)))}>Sort A to Z<//>`}><p>Drag the dots to put items in the order you reach them.</p>
    <ul class=${'arrange' + (drag ? ' busy' : '')} ref=${ul}>${list.map((i, k) => html`<li key=${i.id} class=${(drag?.from === k ? 'held' : '') + (i.checked ? ' off' : '')} style=${{ transform: shift(k) ? `translateY(${shift(k)}px)` : '' }}><b>${i.name}</b><button type="button" class="grip" aria-label=${`Move ${i.name}. Use the up and down arrow keys.`} onPointerDown=${down(k)} onPointerMove=${move} onPointerUp=${drop(true)} onPointerCancel=${drop(false)} onKeyDown=${key(k)}><${Icon} n="grip-vertical"/></button></li>`)}</ul><//>`;
}
function AisleSheet({ p, items, onClose }) {
  const [s, set] = useState(p.sections || []), [text, setText] = useState(null), [add, setAdd] = useState([]), [off, setOff] = useState(true);
  const loose = add.filter(i => !i.at).length;
  const mv = (i, d) => { const a = [...s]; if (!a[i + d]) return; [a[i], a[i + d]] = [a[i + d], a[i]]; set(a); };
  const done = () => { const keep = s.map(x => ({ ...x, name: x.name.trim() })).filter(x => x.name);
    if (add.length) commit(importOps(p, items, { sections: keep, items: add }, { off, by: store.me?.id || '', newId: uid }), `${plural(add.length, 'item')} brought in`);
    else commit([{ id: p.id, patch: { sections: keep } }, ...resort(p, { ...p, sections: keep }, items)], 'Aisles saved'); onClose(); };
  if (text !== null) return html`<${Sheet} title="Paste a list" onClose=${onClose} foot=${html`<${Btn} kind="main" disabled=${!text.trim()} onClick=${() => { const got = readList(text, s, uid); set(got.sections); setAdd(got.items); setText(null); }}>Use this list<//><${Btn} onClick=${() => setText(null)}>Back<//>`}><p>Put one aisle per line, in the order you walk the store. To bring items too, put them under their aisle with a dash in front, the way Cozi shares a list. These aisles replace the current ones, and you can check them before saving.</p><div class="field"><label for="f-aisles">Your list</label><textarea id="f-aisles" rows="12" value=${text} onInput=${e => setText(e.target.value)} placeholder=${'Produce\n- Bananas\nAisle 1 - Juice\n- Apple juice'}></textarea></div><//>`;
  return html`<${Sheet} title="Aisles, in walking order" onClose=${onClose} foot=${html`<${Btn} kind="main" onClick=${done}>${add.length ? 'Save aisles and items' : 'Save aisles'}<//><${Btn} icon="plus" onClick=${() => set([...s, { id: uid(), name: '' }])}>Add aisle<//>`}><p>Put these in the order you walk the store. Items move to the aisle whose name fits best, and ones you placed yourself stay put.</p><div class="tools"><${Btn} icon="copy" onClick=${() => setText('')}>Paste a list<//></div>${add.length > 0 && html`<div class="empty"><strong>${plural(add.length, 'item')} to bring in</strong><p>Items you already have aren't added twice.${loose ? ` ${plural(loose, 'item')} had no aisle, so ${loose === 1 ? 'it goes' : 'they go'} on the list to get.` : ''}</p><${Field} f=${{ k: 'off', label: 'Bring the rest in checked off', type: 'toggle', hint: 'Then uncheck what you need each trip' }} v=${off} set=${setOff}/></div>`}<ul class="edit-list">${s.map((x, i) => html`<li key=${x.id}><input aria-label=${`Aisle ${i + 1}`} value=${x.name} placeholder="Aisle 4, Baking" onInput=${e => set(s.with(i, { ...x, name: e.target.value }))}/><${Btn} icon="chevron-up" label="Move up" disabled=${!i} onClick=${() => mv(i, -1)}/><${Btn} icon="chevron-down" label="Move down" disabled=${i === s.length - 1} onClick=${() => mv(i, 1)}/><${Btn} icon="x" label=${`Remove ${x.name}`} onClick=${() => set(s.filter(y => y !== x))}/></li>`)}</ul><//>`;
}
