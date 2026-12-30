// Recipe import from a web page's schema.org data, or from pasted text.
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', frac12: '½', frac14: '¼', frac34: '¾', deg: '°', rsquo: '’', lsquo: '‘', ndash: '–', mdash: '—', eacute: 'é' };
const clean = s => String(s ?? '').replace(/<[^>]*>/g, ' ').replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => {
  if (e[0] !== '#') return ENT[e] ?? m;
  const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : +e.slice(1);
  return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
}).replace(/\s+/g, ' ').trim();
const arr = x => x == null ? [] : Array.isArray(x) ? x : [x];
const isRecipe = o => arr(o?.['@type']).some(t => /(^|\/)Recipe$/i.test(t));

function find(o, depth = 0) {
  if (!o || typeof o !== 'object' || depth > 6) return null;
  if (Array.isArray(o)) { for (const x of o) { const r = find(x, depth + 1); if (r) return r; } return null; }
  if (isRecipe(o)) return o;
  return find(o['@graph'], depth + 1) || find(o.mainEntity, depth + 1) || find(o.mainEntityOfPage, depth + 1);
}
const steps = x => arr(x).flatMap(s => typeof s === 'string' ? clean(s.replace(/<\/(p|li)>|<br\s*\/?>/gi, '\u2028')).split('\u2028') : s?.itemListElement ? steps(s.itemListElement) : [clean(s?.text || s?.name)]).map(s => s.trim()).filter(Boolean);
function minutes(iso) {
  const m = String(iso || '').match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/i);
  return m ? (+m[1] || 0) * 1440 + (+m[2] || 0) * 60 + (+m[3] || 0) : 0;
}
export function fromHtml(html, url = '') {
  for (const m of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    let data; try { data = JSON.parse(m[1].replace(/[\u0000-\u001f]+/g, ' ')); } catch { continue; }
    const r = find(data); if (!r) continue;
    const ingredients = arr(r.recipeIngredient || r.ingredients).map(clean).filter(Boolean);
    if (!ingredients.length) continue;
    return { title: clean(r.name) || 'Untitled recipe', servings: clean(arr(r.recipeYield)[0]), minutes: minutes(r.totalTime) || minutes(r.prepTime) + minutes(r.cookTime), ingredients, steps: steps(r.recipeInstructions), url };
  }
  return null;
}
/** Pasted text: first line is the title, then "Ingredients" and "Instructions" headings, or a best guess. */
export function fromText(text) {
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (!lines.length) return null;
  const isIng = l => /^(ingredients?|what you.?ll need)\b.{0,12}$/i.test(l), isStep = l => /^(instructions?|directions?|method|steps?|preparation)\b.{0,12}$/i.test(l);
  const out = { title: isIng(lines[0]) ? 'Untitled recipe' : lines[0].slice(0, 120), servings: '', minutes: 0, ingredients: [], steps: [], url: '' };
  const headed = lines.some(isIng) || lines.some(isStep);
  let mode = '';
  for (const l of isIng(lines[0]) ? lines : lines.slice(1)) {
    if (isIng(l)) { mode = 'i'; continue; }
    if (isStep(l)) { mode = 's'; continue; }
    const sv = l.match(/^(?:serves|servings|yield|makes)[:\s]+(.{1,30})$/i); if (sv) { out.servings = sv[1]; continue; }
    const c = l.replace(/^([-*•▢☐]|\d+[.)])\s*/, '');
    const m = headed ? mode : /^[-*•▢☐]|^[\d½¼¾⅓⅔⅛]/.test(l) && !/^\d+[.)]\s/.test(l) && l.length < 70 ? 'i' : 's';
    if (m === 'i') out.ingredients.push(c); else if (m === 's') out.steps.push(c);
  }
  return out.ingredients.length || out.steps.length ? out : null;
}
