// Turning "two gallons of milk and a dozen eggs" or "1 1/2 cups flour, sifted" into list items.
const NUM = { a: '1', an: '1', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', ten: '10', twelve: '12', half: '1/2', couple: '2' };
const UNITS = 'gallons?|quarts?|pints?|cups?|c|tablespoons?|tbsps?|teaspoons?|tsps?|ounces?|oz|pounds?|lbs?|grams?|g|kg|ml|l|liters?|cans?|jars?|bottles?|boxes|box|bags?|packs?|packages?|pkgs?|bunch(?:es)?|heads?|loaf|loaves|cartons?|cloves?|sticks?|slices?|dozen|pinch(?:es)?|cases?|rolls?|stalks?|sprigs?';
const KEEP = ['half and half', 'mac and cheese', 'macaroni and cheese', 'salt and pepper', 'peanut butter and jelly', 'ben and jerry', 'arm and hammer', 'pork and beans', 'head and shoulders', 'black and decker', 'sweet and sour', 'oil and vinegar', 'chips and salsa', 'cookies and cream', 'salt and vinegar', 'bed bath and beyond'];

export function splitItems(text) {
  let t = text;
  KEEP.forEach((k, i) => { t = t.replace(new RegExp(`\\b${k}`, 'gi'), m => m.replace(/ and /i, ` \u0001 `)); });
  return t.split(/\s*,\s*(?:and\s+)?|\s+and\s+|\s*;\s*|\n+/i).map(s => s.replace(/\u0001/g, 'and').trim()).filter(Boolean);
}
export function parseItem(raw) {
  let t = raw.trim().replace(/^[-*•▢☐]\s*/, '').replace(/^(some|more|the|a few)\s+/i, '').replace(/[.!]+$/, '');
  const F = '½¼¾⅓⅔⅛', V = ['1/2', '1/4', '3/4', '1/3', '2/3', '1/8'];
  t = t.replace(/(\d)?([½¼¾⅓⅔⅛])/g, (_, d, f) => (d ? d + ' ' : '') + V[F.indexOf(f)]);
  const words = Object.keys(NUM).join('|');
  const m = t.match(new RegExp(`^((?:\\d+(?:[./]\\d+)?(?:\\s+\\d+/\\d+)?)(?:\\s*(?:-|to)\\s*\\d+(?:[./]\\d+)?)?|(?:${words})(?=\\s))\\s*(?:\\([^)]*\\)\\s*)?(?:(${UNITS})\\b\\.?\\s*)?(?:of\\s+)?(.+)$`, 'i'));
  let qty = '', name = t;
  if (m) {
    const n = NUM[m[1].toLowerCase()] || m[1];
    // "7 up" or "a 1" style names are rare; a bare "a" just means one, so drop it.
    qty = m[2] ? `${n} ${m[2].toLowerCase()}` : (/^an?$/i.test(m[1]) ? '' : n);
    name = m[3];
  }
  return { name: tidy(name), qty };
}
/** Recipe lines also carry preparation notes ("onion, finely diced") that don't belong on a list. */
export function parseIngredient(line) {
  const { name, qty } = parseItem(line.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' '));
  const clean = name.split(',')[0].replace(/^((freshly|finely|roughly|thinly|chopped|diced|minced|grated|shredded|sliced|ground(?= black)|large|small|medium|fresh|ripe|packed|cooked|boneless|skinless)\s+)+/i, '').replace(/\s+(to taste|for serving|for garnish|as needed|divided|optional)$/i, '');
  return { name: tidy(clean || name), qty };
}
const tidy = s => { s = s.trim().replace(/\s+/g, ' '); return s.charAt(0).toUpperCase() + s.slice(1); };
/** Compare names loosely: case, plurals and punctuation don't matter. */
export const norm = s => s.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim().split(' ').map(w => w.length < 4 || /ss$/.test(w) ? w : w.replace(/ies$/, 'y').replace(/(o|sh|ch|x)es$/, '$1').replace(/s$/, '')).join(' ');
