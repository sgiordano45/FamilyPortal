// Starting aisles, and a guess at which aisle a new item belongs in, whatever a store calls its aisles.
export const GROCERY_AISLES = [
  ['produce', 'Produce'], ['bakery', 'Bakery'], ['deli', 'Deli'], ['meat', 'Meat and seafood'], ['dairy', 'Dairy and eggs'],
  ['pantry', 'Pantry'], ['breakfast', 'Breakfast and cereal'], ['snacks', 'Snacks'], ['drinks', 'Drinks'], ['frozen', 'Frozen'],
  ['household', 'Paper and cleaning'], ['care', 'Pharmacy and personal care'], ['pet', 'Pet'], ['other', 'Everything else'],
].map(([id, name]) => ({ id, name }));

// [starting aisle, words an aisle's name might use (best first), item words]
const TOPICS = [
  ['frozen', 'frozen,freezer,ice cream', 'eggo,fries,taquito,pizza bagel,frozen pizza,chipwich,maraschino cherries,hash browns,frozen,ice cream,popsicle,waffles,tater tots,sorbet,ice pops,ice cubes,bag of ice,pizza rolls,french fries'],
  ['frozen', 'nugget,frozen,freezer', 'nugget,chicken tenders,fish sticks'],
  ['pet', 'pet,dog,cat,household', 'canine,doggie treat,dog,cat food,cat litter,cat treats,kibble,puppy,chew toy,poop bags'],
  ['household', 'baby,household', 'diaper,baby wipes,baby food,formula,pacifier,baby'],
  ['household', 'paper,household,cleaning', 'zip loc,ziplocs,kitchen bags,toothpicks,straws,aluminum,cling wrap,charmin,bounty,kleenex,paper towel,toilet paper,napkin,paper plate,plastic cup,plastic fork,trash bag,garbage bag,foil,plastic wrap,ziploc,sandwich bags,freezer bags,parchment,tissues'],
  ['household', 'cleaning,household,laundry,paper', 'floor cleaner,floorcleaner,lysol,clorox,cascade,jet dry,pledge,downy,tide,windex,swiffer,dawn,febreze,bona,peroxide spray,dish soap,detergent,sponge,bleach,cleaner,dishwasher,laundry,batteries,light bulb,wipes,dryer sheets,fabric softener,dish tabs,magic eraser'],
  ['care', 'tampon,feminine,toiletr,personal care,pharmac', 'tampon,maxi pads,pantiliner,menstrual'],
  ['care', 'toiletr,med,pharmac,personal care,health', 'bodywash,vaseline,mucinex,dayquil,nyquil,claritin,zyrtec,benadryl,probiotic,one a day,motrin,pepto,tums,hair ties,bubble bath,chapstick,shampoo,conditioner,toothpaste,toothbrush,mouthwash,floss,deodorant,soap,body wash,lotion,sunscreen,razor,shaving cream,vitamin,ibuprofen,tylenol,advil,allergy,cough drops,band-aid,bandage,medicine,cotton,q-tips'],
  ['drinks', 'juice,drink,beverage,food', 'cider,oj,juice,juice box,lemonade,apple cider'],
  ['drinks', 'drink,beverage,soda,food', 'sake,sparkling ice,coconut water,sprite,pepsi,la croix,energy drink,soda,seltzer,sparkling water,coke,ginger ale,beer,wine,gatorade,kombucha,water,iced tea'],
  ['drinks', 'coffee,tea,breakfast,cereal,drink,beverage,food', 'coffee,coffee filter,coffee bean,ground coffee,tea,k-cup,hot chocolate,hot cocoa'],
  ['snacks', 'protein,granola,snack,food', 'clif bar,lara bar,larabar,kind bar,coconut bar,rxbar,protein bar,protein powder,granola bar,protein shake'],
  ['snacks', 'applesauce,snack,canned,food', 'dried cranberries,raisins,dried fruit,applesauce,apple sauce,fruit cup,fruit pouch'],
  ['snacks', 'snack,chip,cookie,candy,food', 'cracker,saltines,wheat thins,ritz,cheez it,cheez-it,teddy grahams,graham crackers,bel vita,belvita,oreo,takis,tostitos,doritos,fritos,cheetos,sunchips,pringles,lays,veggie straws,smartfood,slim jim,beef jerky,ice breakers,peppermint,mints,walnuts,pecans,pistachios,chips,crackers,cookies,pretzel,popcorn,candy,chocolate,jelly beans,nuts,almonds,cashews,trail mix,fruit snacks,goldfish,gum'],
  ['breakfast', 'cereal,breakfast,food', 'cheerios,chex,puffins,fiber one,turnover,nature valley,frosted flakes,cereal,oatmeal,oats,granola,pancake mix,pancake,syrup,pop-tart,rice krispies'],
  ['pantry', 'baking,pantry,spice,food', 'cream of tartar,bakers chocolate,truvia,stevia,flax seed,chia seeds,food coloring,flour,sugar,baking,baking soda,baking powder,vanilla extract,vanilla,yeast,chocolate chips,cocoa powder,sprinkles,cake mix,brownie mix,frosting,cornstarch,corn starch,evaporated milk,condensed milk,marshmallow'],
  ['pantry', 'pb,peanut,jelly,spread,pantry,baking,food', 'pb powder,tahini,peanut butter,almond butter,nutella,jelly,jam,honey'],
  ['pantry', 'spice,seasoning,baking,pantry,food', 'thyme,dried rosemary,nutmeg,garam masala,curry powder,turmeric,cayenne,red pepper flakes,allspice,cloves,spice,seasoning,black pepper,salt,cumin,paprika,oregano,cinnamon,chili powder,garlic powder,onion powder,bay leaves'],
  ['pantry', 'sauce,oil,condiment,soup,pantry,food', 'avocado spray,pam spray,banana peppers,pickled,liquid smoke,mirin,gochujang,sriracha,bbq,queso,capers,ranch,oil,cooking spray,vinegar,sauce,salsa,ketchup,mustard,mayo,relish,pickles,olives,dressing,marinade,tomato paste,crushed tomato,diced tomato,canned tomato'],
  ['pantry', 'soup,canned,side,pantry,food', 'knorr,rice a roni,rice-a-roni,stove top,canned pumpkin,soup,broth,stock,bouillon,canned,coconut milk,stuffing,mashed potatoes,gravy,mac and cheese,macaroni and cheese,ramen'],
  ['pantry', 'pasta,rice,bean,pantry,food', 'ravioli,tortellini,gnocchi,farro,orzo,shells,ziti,rigatoni,linguine,fettuccine,macaroni,barley,rice,pasta,spaghetti,penne,noodles,beans,lentil,chickpeas,quinoa,couscous,taco shells,breadcrumbs'],
  ['meat', 'meat,butcher,seafood,food', 'chorizo,veal,tilapia,crab,scallops,brisket,pork chops,tenderloin,chicken,beef,pork,turkey,bacon,sausage,steak,fish,salmon,shrimp,tuna steak,cod,lamb,ribs,hot dogs,ground,meatballs'],
  ['deli', 'deli,lunch,chilled,refrigerat,meat,food', 'pancetta,brie,locatelli,blue cheese,sliced cheese,guac,pico de gallo,capicola,naan crisps,pita chips,deli,ham,salami,prosciutto,hummus,rotisserie chicken,sliced turkey,lunch meat,cold cuts,pepperoni'],
  ['dairy', 'egg,dairy,chilled,refrigerat,food', 'eggs,egg,egg whites'],
  ['dairy', 'dairy,milk,cheese,yogurt,chilled,refrigerat,cooler,food', 'ricotta,shredded mozz,string cheese,crescent roll,cinnamon roll,pizza crust,pizza dough,grands,toaster strudel,uncrustable,kefir,margarine,milk,butter,cheese,yogurt,cream,half and half,creamer,sour cream,cheddar,mozzarella,parmesan,feta,cottage cheese,cream cheese,whipped cream'],
  ['bakery', 'thomas,entenmann,bakery,bread,food', 'bagel,english muffin,muffin,donut,doughnut,cake,croissant,danish'],
  ['bakery', 'bread,bakery,food', 'bread,bun,roll,tortilla,pita,baguette,naan,wraps'],
  ['produce', 'produce,fruit,vegetable,veg,food', 'clementine,cantaloupe,honeydew,blackberr,cranberries,nectarine,bok choy,coleslaw,brussels,beet,radish,leek,turnip,fennel,fresh rosemary,pomegranate,papaya,tofu,apple,banana,orange,lemon,lime,berries,strawberr,blueberr,raspberr,grape,avocado,tomato,potato,onion,garlic,shallot,lettuce,spinach,kale,salad,arugula,cucumber,pepper,carrot,celery,broccoli,cauliflower,zucchini,squash,mushroom,corn,cilantro,parsley,basil,ginger,scallion,green onion,pear,peach,melon,watermelon,mango,pineapple,herbs,asparagus,green beans,cabbage,jalape,eggplant,cherries,plum,kiwi'],
].map(([aisle, names, words]) => ({ aisle, names: names.split(','), words: words.split(',') }));

/** The word that ends last says what a thing is ("chicken broth" is broth), and a longer match beats a shorter one ("peanut butter" isn't butter). */
function topicFor(name) {
  const n = ' ' + name.toLowerCase().replace(/[^\p{L}\p{N}&' -]+/gu, ' ');
  if (/ frozen |^ ice $/.test(n + ' ')) return TOPICS[0];
  if (/ deli /.test(n + ' ')) return TOPICS.find(t => t.aisle === 'deli');
  let best = null, start = 0, end = 0;
  for (const t of TOPICS) for (const w of t.words) {
    const at = n.lastIndexOf(' ' + w); if (at < 0) continue;
    const e = at + w.length;
    // Overlapping matches ("dish soap" and "soap") are settled by length, separate ones by which comes last.
    if (!best || (at < end && e > start ? w.length > end - start - 1 : at >= end)) { best = t; start = at; end = e + 1; }
  }
  return best;
}
export const guessAisle = name => topicFor(name)?.aisle || 'other';
const says = (section, word) => (' ' + section.name.toLowerCase().replace(/\bnear\b.*$/, '').replace(/\b(dog|cat|pet|baby) food\b/g, '$1').replace(/[^\p{L}\p{N}]+/gu, ' ')).includes(' ' + word);
/** The section for a new item: one whose name fits, else its starting aisle, else a catch-all, else none ("Not sorted yet"). */
export function sectionFor(portal, name) {
  const s = portal.sections || [], t = topicFor(name);
  for (const w of t?.names || []) { const hit = s.find(x => says(x, w)); if (hit) return hit.id; }
  return (s.find(x => t && x.id === t.aisle) || s.find(x => x.id === 'other' || /^(everything else|other|misc)/i.test(x.name)) || { id: '' }).id;
}
/** Where items go when a list's aisles change. Anything someone moved by hand stays put, unless its aisle is gone. */
export function resort(before, after, items) {
  return items.map(i => [i, sectionFor(after, i.name)]).filter(([i, to]) => to !== i.section && (!after.sections.some(s => s.id === i.section) || (to && i.section === sectionFor(before, i.name)))).map(([i, section]) => ({ id: i.id, patch: { section } }));
}
/** Reads a pasted list of aisles, one per line, and keeps the id of any that are already there. */
export function readAisles(text, old = [], newId) {
  const seen = new Set();
  return text.split(/\n/).map(l => l.replace(/^\s*(?:[-*•+]|\[ ?\])\s+/, '').trim().slice(0, 80)).filter(l => l && !seen.has(l.toLowerCase()) && seen.add(l.toLowerCase()))
    .map(name => ({ id: old.find(o => o.name.trim().toLowerCase() === name.toLowerCase())?.id || newId(), name }));
}
