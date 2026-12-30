import { html, useState, Head, Btn, Icon, FormSheet, Sheet, Empty, Check, plural, go, safeUrl } from '../ui.js';
import { store, kind, get, commit, save, create, remove, portals, call, notify } from '../store.js';
import { fromText } from '../shared/recipe.js';
import { parseIngredient, norm } from '../shared/items.js';
import { addItem } from '../shared/voice.js';
import { today, addDays, startOfWeek, label, short, DAYS, weekday } from '../shared/dates.js';

const FIELDS = [{ k: 'title', label: 'Name', need: true }, { k: 'servings', label: 'Serves' }, { k: 'minutes', label: 'Minutes', type: 'number' }, { k: 'tagText', label: 'Tags', placeholder: 'Weeknight, Freezes well' }, { k: 'ingText', label: 'Ingredients, one per line', type: 'area', rows: 8 }, { k: 'stepText', label: 'Steps, one per line', type: 'area', rows: 8 }, { k: 'url', label: 'Link', type: 'url' }, { k: 'note', label: 'Notes', type: 'area', rows: 2 }];
const lines = t => (t || '').split('\n').map(s => s.trim()).filter(Boolean);
const toForm = r => ({ ...r, minutes: r.minutes || '', tagText: (r.tags || []).join(', '), ingText: (r.ingredients || []).join('\n'), stepText: (r.steps || []).join('\n') });
const fromForm = v => ({ title: v.title.trim(), servings: v.servings || '', minutes: +v.minutes || 0, tags: (v.tagText || '').split(',').map(s => s.trim()).filter(Boolean), ingredients: lines(v.ingText), steps: lines(v.stepText), url: v.url || '', note: v.note || '' });

/** Combines ingredient lines across recipes, then lets you untick what's already in the kitchen. */
export function ShopSheet({ lines: src, onClose }) {
  const lists = portals().filter(p => p.type === 'list'), [to, setTo] = useState((lists.find(p => p.slug === 'grocery') || lists[0])?.id);
  const [rows] = useState(() => { const m = new Map(); for (const { text, from } of src) { const i = parseIngredient(text), k = norm(i.name); if (!k) continue; const r = m.get(k) || { name: i.name, qtys: [], from: new Set() }; if (i.qty) r.qtys.push(i.qty); if (from) r.from.add(from); m.set(k, r); } return [...m.values()].map(r => ({ ...r, qty: r.qtys.join(' + '), from: [...r.from] })); });
  const [skip, setSkip] = useState(() => new Set(rows.map((r, i) => /^(salt|water|black pepper|kosher salt|pepper|salt and pepper)$/i.test(r.name) ? i : -1).filter(i => i >= 0)));
  const flip = i => { const s = new Set(skip); s.has(i) ? s.delete(i) : s.add(i); setSkip(s); };
  const n = rows.length - skip.size;
  const add = () => { const p = get(to); let docs = store.docs; const ops = rows.filter((_, i) => !skip.has(i)).map(r => { const o = addItem(docs, p, { name: r.name, qty: r.qty, note: r.from.length ? `For ${r.from.join(', ')}` : '' }, store.me?.id); if (!o.again) docs = [...docs, { id: o.id, ...o.patch }]; return { id: o.id, patch: o.patch }; }); commit(ops, `${plural(ops.length, 'ingredient')} added to ${p.name}`); onClose(); };
  return html`<${Sheet} title="Add ingredients" onClose=${onClose} foot=${html`<${Btn} kind="main" disabled=${!n || !to} onClick=${add}>Add ${plural(n, 'item')}<//>`}>${lists.length > 1 && html`<div class="field"><label for="shop-to">List</label><select id="shop-to" value=${to} onChange=${e => setTo(e.target.value)}>${lists.map(p => html`<option value=${p.id}>${p.name}</option>`)}</select></div>`}<p>Untick anything you already have.</p><ul class="plain">${rows.map((r, i) => html`<li class="item"><${Check} on=${!skip.has(i)} label=${r.name} onChange=${() => flip(i)}/><span class="item-t"><b>${r.name}</b>${r.qty && html`<span class="qty">${r.qty}</span>`}${r.from.length > 0 && html`<small>${r.from.join(', ')}</small>`}</span></li>`)}</ul><//>`;
}
function ImportSheet({ onDone, onClose }) {
  const [t, set] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const run = async () => { setErr(''); const s = t.trim(); if (!s) return setErr('Paste a link or the recipe text first.');
    if (/^https?:\/\/\S+$/i.test(s)) { setBusy(true); try { onDone((await call('importRecipe', { url: s })).recipe); } catch (e) { setErr(e.message); setBusy(false); } return; }
    const r = fromText(s); r ? onDone(r) : setErr("I couldn't find ingredients or steps in that text."); };
  return html`<${Sheet} title="Import a recipe" onClose=${onClose} foot=${html`<${Btn} kind="main" disabled=${busy} onClick=${run}>${busy ? 'Reading the page…' : 'Import'}<//><${Btn} onClick=${() => onDone({ title: '' })}>Start from blank<//>`}><div class="field"><label for="imp">Link, or the recipe's text</label><textarea id="imp" rows="8" value=${t} placeholder="https://…" onInput=${e => set(e.target.value)}></textarea><small>Most recipe sites work by link. For cookbooks, emails and photos, paste the text.</small></div>${err && html`<p class="err" role="alert">${err}</p>`}<//>`;
}
export function RecipesView({ p, sub }) {
  const [q, setQ] = useState(''), [tag, setTag] = useState(''), [imp, setImp] = useState(false), [edit, setEdit] = useState(null), [shop, setShop] = useState(null), [plan, setPlan] = useState(null), [ticks, setTicks] = useState({});
  const all = kind('recipe').sort((a, b) => a.title.localeCompare(b.title)), tags = [...new Set(all.flatMap(r => r.tags || []))].sort(), open = sub && get(sub);
  const hit = all.filter(r => (!tag || r.tags?.includes(tag)) && (!q || (r.title + ' ' + r.ingredients?.join(' ')).toLowerCase().includes(q.toLowerCase())));
  const sheets = html`${imp && html`<${ImportSheet} onClose=${() => setImp(false)} onDone=${r => { setImp(false); setEdit(r); }}/>`}
  ${edit && html`<${FormSheet} title=${edit.id ? 'Edit recipe' : 'Check and save'} value=${toForm(edit)} fields=${FIELDS} saveText="Save recipe" onClose=${() => setEdit(null)} onSave=${v => { edit.id ? save(edit.id, fromForm(v)) : go(`p-${p.id}--${create({ kind: 'recipe', portal: p.id, ...fromForm(v) }, 'Recipe saved')}`); }} onDelete=${edit.id && (() => { remove(edit.id, 'Recipe deleted'); go('p-' + p.id); })}/>`}
  ${shop && html`<${ShopSheet} lines=${shop} onClose=${() => setShop(null)}/>`}
  ${plan && html`<${FormSheet} title="Plan it for" value=${{ date: today() }} fields=${[{ k: 'date', label: 'Dinner on', type: 'date', need: true }]} onClose=${() => setPlan(null)} onSave=${v => setMeal(v.date, { title: plan.title, recipe: plan.id }, `Planned for ${label(v.date, today())}`)}/>`}`;
  if (open?.kind === 'recipe') { const u = safeUrl(open.url); return html`<${Head} p=${p} title=${open.title} sub=${[open.servings && `Serves ${open.servings}`, open.minutes > 0 && `${open.minutes} minutes`].filter(Boolean).join(', ')}><${Btn} kind="solid" icon="chevron-left" onClick=${() => go('p-' + p.id)}>All recipes<//><//>
    <main class="wrap"><div class="tools"><${Btn} kind="main" icon="shopping-basket" onClick=${() => setShop(open.ingredients.map(text => ({ text, from: open.title })))}>Add to grocery<//><${Btn} icon="calendar" onClick=${() => setPlan(open)}>Plan it<//><${Btn} icon="pencil" onClick=${() => setEdit(open)}>Edit<//></div>
    <div class="recipe"><section><h2>Ingredients</h2><ul>${open.ingredients?.map((x, i) => html`<li class=${ticks['i' + i] ? 'off' : ''}><button type="button" aria-pressed=${!!ticks['i' + i]} onClick=${() => setTicks({ ...ticks, ['i' + i]: !ticks['i' + i] })}>${x}</button></li>`)}</ul></section><section><h2>Steps</h2><ol>${open.steps?.map((x, i) => html`<li class=${ticks['s' + i] ? 'off' : ''}><button type="button" aria-pressed=${!!ticks['s' + i]} onClick=${() => setTicks({ ...ticks, ['s' + i]: !ticks['s' + i] })}>${x}</button></li>`)}</ol>${open.note && html`<p>${open.note}</p>`}${u && html`<p><a href=${u} target="_blank" rel="noopener">Original recipe</a></p>`}</section></div></main>${sheets}`; }
  return html`<${Head} p=${p} sub=${plural(all.length, 'recipe')}><${Btn} kind="solid" icon="plus" onClick=${() => setImp(true)}>Import<//><//>
  <main class="wrap"><div class="search"><${Icon} n="search"/><input id="rq" type="search" aria-label="Search recipes" placeholder="Search by name or ingredient" value=${q} onInput=${e => setQ(e.target.value)}/></div>
   ${tags.length > 0 && html`<div class="seg" role="group" aria-label="Tags">${['', ...tags].map(t => html`<button type="button" aria-pressed=${tag === t} onClick=${() => setTag(t)}>${t || 'All'}</button>`)}</div>`}
   ${!hit.length && html`<${Empty} title=${all.length ? 'No match' : 'No recipes yet'}>${all.length ? 'Try a different word or tag.' : 'Import one from a link or paste its text.'}<//>`}
   <div class="cards">${hit.map(r => html`<a key=${r.id} class="card" data-c=${p.color} href=${`#p-${p.id}--${r.id}`}><strong>${r.minutes ? `${r.minutes} min` : 'Recipe'}</strong><b>${r.title}</b><small>${[r.servings && `Serves ${r.servings}`, ...(r.tags || [])].filter(Boolean).join(', ')}</small></a>`)}</div></main>${sheets}`;
}
export function setMeal(date, meal, message) {
  const old = kind('meal').find(m => m.date === date && m.slot === 'dinner'), p = portals().find(x => x.type === 'meals');
  if (!meal) return old && remove(old.id, 'Dinner cleared');
  commit([{ id: old?.id || `meal-${date}-dinner`, patch: { kind: 'meal', portal: p?.id || 'meals', date, slot: 'dinner', recipe: null, ...meal } }], message);
}
export function MealsView({ p }) {
  const [w, setW] = useState(startOfWeek(today())), [pick, setPick] = useState(null), [text, setText] = useState(''), [shop, setShop] = useState(null);
  const d = today(), days = Array.from({ length: 7 }, (_, i) => addDays(w, i)), meal = x => kind('meal').find(m => m.date === x && m.slot === 'dinner');
  const planned = days.map(meal).filter(Boolean), src = planned.filter(m => m.date >= d || w > d).flatMap(m => (get(m.recipe)?.ingredients || []).map(t => ({ text: t, from: m.title })));
  const recipes = kind('recipe').filter(r => !text || r.title.toLowerCase().includes(text.toLowerCase())).sort((a, b) => a.title.localeCompare(b.title));
  const choose = m => { setMeal(pick, m, `${m.title} on ${DAYS[weekday(pick)]}`); setPick(null); setText(''); };
  return html`<${Head} p=${p} sub=${`${short(w)} to ${short(days[6])}`}><${Btn} kind="solid" icon="chevron-left" label="Previous week" onClick=${() => setW(addDays(w, -7))}/><${Btn} kind="solid" icon="chevron-right" label="Next week" onClick=${() => setW(addDays(w, 7))}/><//>
  <main class="wrap"><div class="tools"><${Btn} kind="main" icon="shopping-basket" disabled=${!src.length} onClick=${() => setShop(src)}>Shop for this week<//>${w !== startOfWeek(d) && html`<${Btn} onClick=${() => setW(startOfWeek(d))}>This week<//>`}</div>
   <ol class="week">${days.map(x => { const m = meal(x), r = m && get(m.recipe); return html`<li key=${x} class=${(x === d ? 'now' : '') + (x < d ? ' past' : '')} data-c=${p.color}><div class="day"><b>${DAYS[weekday(x)].slice(0, 3)}</b><span>${+x.slice(8)}</span></div><button type="button" class="meal" onClick=${() => { setPick(x); setText(''); }}>${m ? html`<b>${m.title}</b>${r?.minutes > 0 && html`<small>${r.minutes} minutes</small>`}` : html`<span>Plan dinner</span>`}</button>${r && html`<${Btn} icon="book-open" label=${`Open ${m.title}`} onClick=${() => go(`p-${portals().find(q => q.type === 'recipes')?.id}--${r.id}`)}/>`}${m && html`<${Btn} icon="x" label=${`Clear ${m.title}`} onClick=${() => setMeal(x, null)}/>`}</li>`; })}</ol></main>
  ${pick && html`<${Sheet} title=${`Dinner on ${DAYS[weekday(pick)]}`} onClose=${() => setPick(null)}><form onSubmit=${e => { e.preventDefault(); text.trim() && choose({ title: text.trim() }); }}><div class="field"><label for="meal-t">Type anything, or pick a recipe</label><input id="meal-t" value=${text} placeholder="Leftovers, takeout, a recipe" autocomplete="off" onInput=${e => setText(e.target.value)}/></div>${text.trim() && html`<${Btn} kind="main" type="submit">Use "${text.trim()}"<//>`}</form><ul class="plain">${recipes.map(r => html`<li><button type="button" class="line" onClick=${() => choose({ title: r.title, recipe: r.id })}><b>${r.title}</b>${r.minutes > 0 && html`<small>${r.minutes} minutes</small>`}</button></li>`)}</ul><//>`}
  ${shop && html`<${ShopSheet} lines=${shop} onClose=${() => setShop(null)}/>`}`;
}
