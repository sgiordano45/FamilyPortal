// Sample content for the preview. Nothing here is real.
import { STARTERS } from './shared/templates.js';
import { addDays, addMonths, startOfWeek } from './shared/dates.js';
export function starterPortals() { return STARTERS.map((s, i) => ({ ...s, id: s.slug, kind: 'portal', order: i })); }
export function demoData(t) {
  const docs = [...starterPortals(),
    { id: 'm1', kind: 'member', name: 'Alex', color: 'blue', order: 0 }, { id: 'm2', kind: 'member', name: 'Sam', color: 'coral', order: 1 },
    { id: 'settings', kind: 'settings', daily: true, dailyAt: '07:00', weekly: true, weeklyDay: 0, weeklyAt: '17:00', sample: true }];
  let n = 0; const add = (kind, portal, o) => docs.push({ id: `x${++n}`, kind, portal, ...o });
  const item = (portal, section, name, qty = '', o = {}) => add('item', portal, { section, name, qty, checked: false, staple: false, sort: n, by: 'm1', ...o });
  const S = { staple: true }, C = { checked: true };
  item('grocery', 'produce', 'Bananas', '6', S); item('grocery', 'produce', 'Avocados', '3'); item('grocery', 'produce', 'Yellow onions', '1 bag', C); item('grocery', 'produce', 'Cilantro', '1 bunch');
  item('grocery', 'bakery', 'Sandwich bread', '1 loaf', { ...S, ...C }); item('grocery', 'bakery', 'Corn tortillas', '1 pack');
  item('grocery', 'meat', 'Chicken thighs', '2 lb'); item('grocery', 'meat', 'Bacon', '', C);
  item('grocery', 'dairy', 'Milk', '1 gallon', { ...S, ...C }); item('grocery', 'dairy', 'Eggs', '1 dozen', { ...S, ...C }); item('grocery', 'dairy', 'Butter', '', S); item('grocery', 'dairy', 'Greek yogurt', '1 tub', { note: 'Plain, whole milk' });
  item('grocery', 'pantry', 'Black beans', '2 cans'); item('grocery', 'pantry', 'Olive oil', '', C); item('grocery', 'drinks', 'Coffee beans', '1 bag', S); item('grocery', 'frozen', 'Frozen peas', '', C); item('grocery', 'household', 'Dish soap', '', C);
  item('wholesale', 'paper-and-cleaning', 'Paper towels', '1 case', S); item('wholesale', 'food', 'Almonds', '1 bag'); item('wholesale', 'drinks', 'Seltzer', '2 cases');
  item('target', 'home', 'Picture hooks'); item('target', 'clothes', 'Winter gloves', '2');
  add('sub', 'amazon', { name: 'Trash bags', qty: '1 box', every: 2, unit: 'month', next: addDays(t, 2), status: 'active' });
  add('sub', 'amazon', { name: 'Dog treats', qty: '2 bags', every: 1, unit: 'month', next: addDays(t, 9), status: 'active' });
  add('sub', 'amazon', { name: 'Water filters', qty: '3 pack', every: 6, unit: 'month', next: addMonths(t, 3), status: 'active' });
  add('task', 'short', { title: 'Call the plumber about the slow drain', due: addDays(t, -1), who: 'm1', done: false });
  add('task', 'short', { title: 'Return library books', due: t, who: 'm2', done: false });
  add('task', 'short', { title: 'Take the bins out', due: addDays(t, 1), who: 'm1', done: false, repeat: 'week' });
  add('task', 'short', { title: 'Book the dentist for both of us', due: addDays(t, 5), who: 'm2', done: false });
  add('task', 'short', { title: 'Replace the hallway bulb', due: '', who: '', done: false });
  add('task', 'long', { title: 'Repaint the guest room', horizon: 'season', who: 'm1', done: false }); add('task', 'long', { title: 'Sort and back up family photos', horizon: 'year', who: '', done: false }); add('task', 'long', { title: 'Learn to make fresh pasta', horizon: 'someday', who: 'm2', done: false });
  docs.push({ id: 'rex', kind: 'pet', portal: 'dog', name: 'Rex', color: 'blue', order: 0, info: { breed: 'Labrador mix', weight: '62 lb', food: '1.5 cups, twice a day', vet: 'Maple Street Vet, 555-0100' } }, { id: 'luna', kind: 'pet', portal: 'dog', name: 'Luna', color: 'coral', order: 1, info: { breed: 'Beagle', weight: '24 lb', food: '3/4 cup, twice a day', vet: 'Maple Street Vet, 555-0100' } });
  const care = (pet, name, every, unit, next) => add('care', 'dog', { pet, name, every, unit, next });
  care('all', 'Breakfast', 1, 'day', t); care('all', 'Dinner', 1, 'day', t); care('rex', 'Heartworm pill', 1, 'month', addDays(t, 3)); care('luna', 'Heartworm pill', 1, 'month', addDays(t, 3)); care('luna', 'Ear drops', 1, 'day', t); care('rex', 'Nail trim', 3, 'week', addDays(t, 8)); care('luna', 'Vet checkup', 1, 'year', addMonths(t, 4));
  add('recipe', 'recipes', { title: 'Weeknight chicken tacos', servings: '4', minutes: 35, tags: ['Weeknight'], ingredients: ['2 lb chicken thighs', '1 tbsp olive oil', '2 tsp cumin', '1 tsp smoked paprika', '8 corn tortillas', '2 avocados, sliced', '1 bunch cilantro', '2 limes'], steps: ['Toss the chicken with the oil, cumin, paprika and a good pinch of salt.', 'Sear in a hot pan about 6 minutes a side, until cooked through (165°F). Rest, then slice.', 'Warm the tortillas and serve with avocado, cilantro and lime.'] });
  const taco = `x${n}`;
  add('recipe', 'recipes', { title: 'Black bean soup', servings: '6', minutes: 45, tags: ['Freezes well'], ingredients: ['1 tbsp olive oil', '1 yellow onion, diced', '3 cloves garlic, minced', '2 tsp cumin', '3 cans black beans', '4 cups vegetable broth', '1 lime'], steps: ['Cook the onion in the oil until soft, about 8 minutes. Add garlic and cumin for 1 minute.', 'Add beans and broth and simmer 25 minutes.', 'Blend about half, then finish with lime and salt.'] });
  const soup = `x${n}`;
  add('recipe', 'recipes', { title: 'Overnight oats', servings: '2', minutes: 5, tags: ['Breakfast'], ingredients: ['1 cup rolled oats', '1 cup milk', '1/2 cup Greek yogurt', '1 tbsp honey', '1 cup blueberries'], steps: ['Stir everything but the berries together and chill overnight.', 'Top with the berries.'] });
  add('meal', 'meals', { date: t, slot: 'dinner', title: 'Weeknight chicken tacos', recipe: taco }); add('meal', 'meals', { date: addDays(t, 1), slot: 'dinner', title: 'Leftovers' }); add('meal', 'meals', { date: addDays(t, 3), slot: 'dinner', title: 'Black bean soup', recipe: soup });
  docs.push({ id: 'deck', kind: 'portal', slug: '', type: 'project', name: 'New deck', icon: 'hammer', color: 'brown', order: 20, blocks: ['tasks', 'items', 'links', 'notes'], itemsTitle: 'Materials', targetTitle: 'Target finish', target: addMonths(t, 5), notes: '' });
  add('task', 'deck', { title: 'Check whether the town needs a permit', due: addDays(t, 12), who: 'm1', done: false }); add('task', 'deck', { title: 'Get three contractor quotes', due: '', who: 'm2', done: false }); add('task', 'deck', { title: 'Measure the space', due: '', who: 'm1', done: true, doneOn: addDays(t, -4) });
  item('deck', '', 'Decking board samples'); item('deck', '', 'Railing samples');
  const w = startOfWeek(t), ev = (id, title, start, time, cal, color, o = {}) => ({ id, title, start, end: start, time, cal, color, ...o });
  return { docs, events: [ev('e1', 'Haircut', t, '17:30', 'Alex', 'blue'), ev('e2', 'Brunch with neighbors', addDays(t, 2), '11:00', 'Family', 'green'), ev('e3', 'Yoga', addDays(w, 9), '18:30', 'Sam', 'coral'), ev('e4', 'Long weekend', addDays(w, 12), '', 'Family', 'green', { end: addDays(w, 14) }), ev('e5', 'Team offsite', addDays(t, 6), '09:00', 'Alex', 'blue'), ev('e6', 'Dinner reservation', addDays(t, 4), '19:00', 'Family', 'green')] };
}
