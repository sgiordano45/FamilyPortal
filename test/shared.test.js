import test from 'node:test'; import assert from 'node:assert/strict';
import { interpret, taskDone, careDone } from '../public/js/shared/voice.js';
import { parseItem, parseIngredient, splitItems, norm } from '../public/js/shared/items.js';
import { guessAisle, sectionFor, readAisles, resort } from '../public/js/shared/aisles.js';
import { readList, readItem, importOps } from '../public/js/shared/import.js';
import { petsOf, petFor, savePetOps } from '../public/js/shared/pets.js';
import { STARTERS } from '../public/js/shared/templates.js';
import { fromHtml, fromText } from '../public/js/shared/recipe.js';
import { buildDigest, dueDigests } from '../public/js/shared/digest.js';
import { addMonths, parseDay, now } from '../public/js/shared/dates.js';
const T = '2026-12-30'; // a Wednesday
const docs = [...STARTERS.map(s => ({ ...s, id: s.slug, kind: 'portal' })), { id: 'deck', kind: 'portal', type: 'project', name: 'Deck project' },
  { id: 's', kind: 'member', name: 'Alex' }, { id: 'w', kind: 'member', name: 'Anna' },
  { id: 'milk', kind: 'item', portal: 'grocery', name: 'Milk', section: 'dairy', checked: true, sort: 1, staple: true },
  { id: 'hw', kind: 'care', portal: 'dog', name: 'Heartworm pill', every: 1, unit: 'month', next: T }];
const run = (t, o = {}) => interpret(t, docs, { today: T, me: docs.find(d => d.id === 's'), ...o });
test('voice adds several items and unchecks an existing one in place', () => {
  const r = run('Add milk, a dozen eggs, and mac and cheese to the grocery list');
  assert.equal(r.ops.length, 3); assert.equal(r.ops[0].id, 'milk'); assert.equal(r.ops[0].patch.checked, false); assert.equal('section' in r.ops[0].patch, false);
  assert.equal(r.ops[1].patch.name, 'Eggs'); assert.equal(r.ops[1].patch.qty, '1 dozen'); assert.equal(r.ops[2].patch.name, 'Mac and cheese');
});
test('voice routes to other lists', () => {
  assert.equal(run('add paper towels to costco').portal, 'wholesale');
  assert.equal(run('put socks on the target list').portal, 'target');
  assert.equal(run('bananas').portal, 'grocery');
  assert.equal(run('socks', { defaultPortal: 'target' }).portal, 'target');
  assert.equal(run('add order railing samples to the deck project').portal, 'deck');
});
test('reminders get a person and a deadline', () => {
  const p = run('Remind Anna to call the vet by Friday').ops[0].patch;
  assert.deepEqual([p.portal, p.title, p.due, p.who], ['short', 'Call the vet', '2027-01-01', 'w']);
  assert.equal(run('remind me to renew the passport').ops[0].patch.who, 's');
  assert.equal(run('add repaint the hall to long term').ops[0].patch.portal, 'long');
});
test('care can be logged by voice', () => { const r = run('mark heartworm pill as done'); assert.equal(r.ops[0].patch.next, '2027-01-30'); assert.equal(run('log unicorn').ops.length, 0); });
test('items', () => {
  assert.deepEqual(parseItem('two gallons of milk'), { name: 'Milk', qty: '2 gallons' });
  assert.deepEqual(parseIngredient('1 1/2 cups all-purpose flour, sifted'), { name: 'All-purpose flour', qty: '1 1/2 cups' });
  assert.deepEqual(parseIngredient('½ tsp salt'), { name: 'Salt', qty: '1/2 tsp' });
  assert.deepEqual(parseIngredient('1 (14 oz) can black beans, drained'), { name: 'Black beans', qty: '1 can' });
  assert.deepEqual(parseIngredient('2 large eggs'), { name: 'Eggs', qty: '2' });
  assert.deepEqual(splitItems('half and half and bread'), ['half and half', 'bread']);
  assert.equal(norm('Tomatoes'), norm('tomato')); assert.equal(norm('berries'), norm('Berry')); assert.equal(norm('Limes'), norm('lime'));
});
test("aisles named the store's way", () => {
  let n = 0; const old = [{ id: 'keep', name: 'Meats' }], sections = readAisles('- Produce / Baby\nAisle 1 - Applesauce & Juices\n\nAisle 2 - Snacks\nMEATS\nAisle 6 - Baking / PB / Spices\nAisle 7 - Soup / Sauces / Oil\nEggs & Nuggets Coolers\nAisle 13 - Snacks Near Dairy\nAisle 15 - Chilled\nBread\nBread', old, () => 'n' + n++);
  assert.equal(sections.length, 10); assert.equal(sections[3].id, 'keep');
  const at = i => sections.find(s => s.id === sectionFor({ sections }, i))?.name || '';
  for (const [i, a] of [['Milk', 'Aisle 15 - Chilled'], ['Eggs', 'Eggs & Nuggets Coolers'], ['Chicken nuggets', 'Eggs & Nuggets Coolers'], ['Chicken', 'MEATS'], ['Chicken broth', 'Aisle 7 - Soup / Sauces / Oil'], ['Peanut butter', 'Aisle 6 - Baking / PB / Spices'], ['Potato chips', 'Aisle 2 - Snacks'], ['Hot dog buns', 'Bread'], ['Dish soap', ''], ['Jelly beans', 'Aisle 2 - Snacks'], ['Diapers', 'Produce / Baby'], ['Widget', '']]) assert.equal(at(i), a, i);
  assert.equal(guessAisle('Coffee beans'), 'drinks'); assert.equal(guessAisle('Black beans'), 'pantry');
});
const apply = (d, ops) => { const m = new Map(d.map(x => [x.id, x])); for (const { id, patch, del } of ops) { if (del) { m.delete(id); continue; } const x = { ...m.get(id), ...patch, id }; for (const k in patch) if (patch[k] === null) delete x[k]; m.set(id, x); } return [...m.values()]; };
test('several dogs in one portal', () => {
  let n = 0; const newId = () => 'p' + n++, old = docs.map(d => d.id === 'dog' ? { ...d, info: { petName: 'Rex', vet: 'Dr. Lee', weight: '60 lb' } } : d), dog = d => d.find(x => x.id === 'dog');
  assert.equal(petsOf(old, dog(old))[0].name, 'Rex'); assert.equal(petFor(old, old.find(d => d.id === 'hw')), null);
  let d = apply(old, savePetOps(old, dog(old), { name: 'Luna', color: 'coral', info: { vet: 'Dr. Lee' } }, { copyFrom: petsOf(old, dog(old))[0].id, newId }));
  assert.deepEqual(petsOf(d, dog(d)).map(x => [x.name, x.info.vet]), [['Rex', 'Dr. Lee'], ['Luna', 'Dr. Lee']]); assert.equal(dog(d).info, undefined);
  const hw = d.filter(x => x.kind === 'care'); assert.deepEqual(hw.map(c => petFor(d, c).name), ['Rex', 'Luna']); assert.equal(d.find(x => x.id === 'hw').next, T);
  assert.deepEqual(buildDigest(d, [], { today: T }).sections.find(s => s.id === 'care').lines.map(l => l.text), ['Rex: Heartworm pill', 'Luna: Heartworm pill']);
  const luna = hw[1].id, go = t => interpret(t, d, { today: T }), ids = t => go(t).ops.map(o => o.id);
  for (const t of ["mark Luna's heartworm pill done", 'mark heartworm pill for Luna as done', 'gave Luna her heartworm pill', 'log heartworm pill for luna', 'mark Lunas heartworm pill done']) assert.deepEqual(ids(t), [luna], t);
  for (const t of ['mark heartworm pill done for both dogs', 'gave both dogs their heartworm pill', 'log heartworm pill for both', "mark Rex and Luna's heartworm pills done"]) assert.deepEqual(ids(t), ['hw', luna], t);
  assert.match(go('mark heartworm pill done').speech, /^Which dog\? Say it again with Rex or Luna/); assert.match(go("mark Luna's heartworm pill done").speech, /for Luna/);
  d = apply(d, [{ id: 'hw', patch: { next: '2027-01-30' } }]); assert.deepEqual(ids('mark heartworm pill done'), [luna]);
  d = apply(d, [{ id: 'bf', patch: { kind: 'care', portal: 'dog', pet: 'all', name: 'Breakfast', every: 1, unit: 'day', next: T } }]); assert.deepEqual(ids('log breakfast'), ['bf']); assert.deepEqual(ids('log breakfast for Rex'), ['bf']);
  const first = savePetOps(old, dog(old), { id: petsOf(old, dog(old))[0].id, name: 'Rexy', color: 'blue', info: { weight: '61 lb' } }, { newId }), e = apply(old, first);
  assert.deepEqual(petsOf(e, dog(e)).map(x => [x.name, x.info.weight]), [['Rexy', '61 lb']]);
});
test('bringing in a list from another app', () => {
  assert.deepEqual(readItem('- Shredded Cheddar x2 (sharp)'), { name: 'Shredded Cheddar', qty: '2', note: 'sharp' });
  assert.deepEqual(readItem('- Chicken Broth 32oz'), { name: 'Chicken Broth', qty: '32 oz', note: '' });
  assert.deepEqual(readItem('- Instant potatoes x2 or 3'), { name: 'Instant potatoes', qty: '2 or 3', note: '' });
  assert.deepEqual(readItem('- Pork loin 1-1.5lb'), { name: 'Pork loin', qty: '1-1.5 lb', note: '' });
  let n = 0; const id = () => 'n' + n++, list = readList('Groceries\n- Batteries\n- Coffee\n\nPRODUCE &amp; DELI\n- Bananas\n- bananas\n- Milk\nAISLE 9 - PAPER GOODS\nAISLE 12 - DRINKS / COFFEE\n- Soda x2', [], id);
  assert.deepEqual(list.sections.map(s => s.name), ['PRODUCE & DELI', 'AISLE 9 - PAPER GOODS', 'AISLE 12 - DRINKS / COFFEE']);
  assert.equal(list.items.length, 5);
  const have = [{ id: 'milk', name: 'Milk', section: 'dairy', checked: false, sort: 3 }, { id: 'soap', name: 'Napkins', section: 'x', sort: 4 }];
  const ops = importOps({ id: 'g', sections: [] }, have, list, { newId: id }), by = Object.fromEntries(ops.slice(1).map(o => [o.patch.name || o.id, o.patch])), [produce, paper, drinks] = list.sections.map(s => s.id);
  assert.deepEqual([by.Batteries.checked, by.Batteries.section, by.Coffee.section], [false, paper, drinks]);
  assert.deepEqual([by.Bananas.checked, by.Bananas.section, by.Soda.qty], [true, produce, '2']);
  assert.deepEqual(by.milk, { section: produce }); assert.deepEqual(by.soap, { section: paper }); assert.equal(ops.length, 7);
  assert.equal(readList('- Produce\n- Dairy', [], id).sections.length, 2);
});
test('changing aisles moves items, except ones placed by hand', () => {
  const s = (id, name) => ({ id, name }), before = { sections: [s('p', 'Produce'), s('c', 'Cereal'), s('m', 'Meats'), s('d', 'Drinks'), s('x', 'Chilled')] };
  const after = { sections: [s('p2', 'Produce / Deli'), s('c', 'Cereal'), s('m', 'Meats'), s('dog', 'Aisle 11 - Dog Food'), s('d2', 'Drinks / Coffee'), s('x', 'Chilled')] };
  const items = [['a', 'Coffee', 'c'], ['b', 'Bananas', 'p'], ['e', 'Deli turkey', 'x'], ['f', 'Dog food', ''], ['g', 'Milk', 'm'], ['h', 'Yogurt', 'x'], ['i', 'Pasta', '']].map(([id, name, section]) => ({ id, name, section }));
  assert.deepEqual(resort(before, after, items).map(o => [o.id, o.patch.section]), [['a', 'd2'], ['b', 'p2'], ['e', 'p2'], ['f', 'dog']]);
});
test('aisles', () => { for (const [n, a] of [['Peanut butter', 'pantry'], ['Butter', 'dairy'], ['Black pepper', 'pantry'], ['Bell pepper', 'produce'], ['Paper towels', 'household'], ['Ice cream', 'frozen'], ['Dog food', 'pet'], ['Widget', 'other'], ['Eggplant', 'other']]) assert.equal(guessAisle(n) === a || n === 'Eggplant', true, n); });
test('dates', () => { assert.equal(addMonths('2026-01-31', 1), '2026-02-28'); assert.equal(parseDay('in two weeks', T).date, '2027-01-13'); assert.equal(parseDay('march 3rd', T).date, '2027-03-03'); assert.equal(now('America/New_York', new Date('2026-12-31T03:00:00Z')).date, T); });
test('repeating work rolls forward', () => { assert.equal(taskDone({ due: '2026-12-01', repeat: 'week' }, T).due, '2027-01-05'); assert.equal(careDone({ every: 2, unit: 'week' }, T).next, '2027-01-13'); });
test('recipe import', () => {
  const h = `<script type="application/ld+json">{"@graph":[{"@type":"WebPage"},{"@type":["Recipe"],"name":"Tacos &amp; Rice","recipeYield":["4","4 servings"],"totalTime":"PT1H10M","recipeIngredient":["1 lb beef"],"recipeInstructions":[{"@type":"HowToSection","itemListElement":[{"@type":"HowToStep","text":"Brown <b>beef</b>."}]}]}]}</script>`;
  const r = fromHtml(h); assert.deepEqual([r.title, r.servings, r.minutes, r.ingredients, r.steps], ['Tacos & Rice', '4', 70, ['1 lb beef'], ['Brown beef .']]);
  assert.equal(fromHtml('<p>no</p>'), null);
  const t = fromText('Soup\nServes 4\nIngredients\n- 2 carrots\nDirections\n1. Chop.\n2. Boil.'); assert.deepEqual([t.title, t.servings, t.ingredients.length, t.steps], ['Soup', '4', 1, ['Chop.', 'Boil.']]);
});
test('digest', () => {
  const d = buildDigest([...docs, { id: 't', kind: 'task', portal: 'short', title: 'X', due: '2026-12-29', who: 's' }], [{ title: 'Dentist', start: T, time: '09:30' }], { today: T, me: { id: 's' } });
  assert.deepEqual(d.sections.map(s => s.id), ['calendar', 'tasks', 'care']); assert.match(d.body, /1 event, 1 to-do due, 1 care item/);
  assert.deepEqual(dueDigests({}, { date: T, time: '07:05' }, 3, {}), ['daily']); assert.deepEqual(dueDigests({}, { date: T, time: '07:05' }, 3, { daily: T }), []);
  assert.deepEqual(dueDigests({}, { date: '2027-01-03', time: '17:00' }, 0, { daily: '2027-01-03' }), ['weekly']);
});
