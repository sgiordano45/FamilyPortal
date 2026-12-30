import { GROCERY_AISLES } from './aisles.js';
const sec = (...names) => names.map(n => ({ id: n.toLowerCase().replace(/[^a-z]+/g, '-'), name: n }));
// The ten portals the app starts with. `slug` is how voice finds them, whatever they get renamed to.
export const STARTERS = [
  { slug: 'grocery', type: 'list', name: 'Grocery', icon: 'shopping-basket', color: 'green', sections: GROCERY_AISLES },
  { slug: 'wholesale', type: 'list', name: 'Wholesale', icon: 'package', color: 'blue', sections: sec('Food', 'Drinks', 'Paper and cleaning', 'Everything else') },
  { slug: 'target', type: 'list', name: 'Target', icon: 'target', color: 'red', sections: sec('Home', 'Clothes', 'Toiletries', 'Everything else') },
  { slug: 'amazon', type: 'subs', name: 'Amazon subscriptions', icon: 'repeat', color: 'orange' },
  { slug: 'short', type: 'tasks', name: 'To do', icon: 'list-checks', color: 'yellow' },
  { slug: 'long', type: 'tasks', name: 'Long term', icon: 'telescope', color: 'purple', horizon: true },
  { slug: 'calendar', type: 'calendar', name: 'Calendar', icon: 'calendar', color: 'sky' },
  { slug: 'meals', type: 'meals', name: 'Meal plan', icon: 'utensils', color: 'coral' },
  { slug: 'recipes', type: 'recipes', name: 'Recipes', icon: 'book-open', color: 'pink' },
  { slug: 'dog', type: 'care', name: 'Dog care', icon: 'paw-print', color: 'brown', profile: true },
];
// What "New portal" offers.
export const TEMPLATES = [
  { key: 'project', name: 'Home project', hint: 'A deck, a remodel, a big repair', icon: 'hammer', color: 'brown', type: 'project', blocks: ['tasks', 'items', 'links', 'notes'], itemsTitle: 'Materials', targetTitle: 'Target finish' },
  { key: 'trip', name: 'Vacation', hint: 'Countdown, bookings, packing list', icon: 'plane', color: 'sky', type: 'project', blocks: ['tasks', 'items', 'links', 'notes'], itemsTitle: 'Packing list', targetTitle: 'Leaving on',
    items: ['Phone chargers', 'Toothbrushes', 'Medications', 'IDs or passports', 'Sunscreen'], tasks: ['Arrange care for the dog', 'Book a place to stay', 'Hold the mail'] },
  { key: 'party', name: 'Party or holiday', hint: 'Guests, shopping, prep', icon: 'party-popper', color: 'pink', type: 'project', blocks: ['tasks', 'items', 'links', 'notes'], itemsTitle: 'Shopping', targetTitle: 'The day' },
  { key: 'upkeep', name: 'Home upkeep', hint: 'Filters, gutters and other repeating jobs', icon: 'house', color: 'blue', type: 'care',
    care: [['Change the furnace filter', 3, 'month'], ['Test smoke alarms', 6, 'month'], ['Clean the gutters', 6, 'month'], ['Clean the dryer vent', 1, 'year']] },
  { key: 'gifts', name: 'Gift ideas', hint: 'Catch ideas all year', icon: 'gift', color: 'red', type: 'list', sections: sec('Birthdays', 'Holidays', 'Someday') },
  { key: 'info', name: 'House info', hint: 'Sitter notes, Wi-Fi, who to call', icon: 'key-round', color: 'purple', type: 'project', blocks: ['notes', 'links'] },
  { key: 'list', name: 'Shopping list', hint: 'Another store', icon: 'shopping-cart', color: 'green', type: 'list', sections: sec('Everything') },
  { key: 'tasks', name: 'To-do list', hint: 'Separate from the main one', icon: 'list-checks', color: 'yellow', type: 'tasks' },
  { key: 'pet', name: 'Another pet', hint: 'Same setup as dog care', icon: 'paw-print', color: 'orange', type: 'care', profile: true },
];
export const COLORS = ['green', 'blue', 'red', 'orange', 'yellow', 'purple', 'sky', 'coral', 'pink', 'brown'];
export const PEOPLE = ['blue', 'coral', 'green', 'purple', 'orange', 'pink'];
