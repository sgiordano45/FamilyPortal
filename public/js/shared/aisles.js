// Starting aisles and a keyword guess for where a new item goes.
export const GROCERY_AISLES = [
  ['produce', 'Produce'], ['bakery', 'Bakery'], ['deli', 'Deli'], ['meat', 'Meat and seafood'], ['dairy', 'Dairy and eggs'],
  ['pantry', 'Pantry'], ['breakfast', 'Breakfast and cereal'], ['snacks', 'Snacks'], ['drinks', 'Drinks'], ['frozen', 'Frozen'],
  ['household', 'Paper and cleaning'], ['care', 'Pharmacy and personal care'], ['pet', 'Pet'], ['other', 'Everything else'],
].map(([id, name]) => ({ id, name }));

const WORDS = {
  frozen: 'frozen,ice cream,popsicle,waffles,tater tots,sorbet,ice pops',
  pet: 'dog,cat food,cat litter,kibble,puppy,chew toy,poop bags',
  household: 'paper towel,toilet paper,napkin,trash bag,garbage bag,dish soap,detergent,sponge,bleach,cleaner,foil,plastic wrap,ziploc,parchment,dishwasher,laundry,batteries,light bulb,wipes,tissues,dryer sheets',
  care: 'shampoo,conditioner,toothpaste,toothbrush,floss,deodorant,soap,lotion,sunscreen,razor,vitamin,ibuprofen,tylenol,advil,band-aid,bandage,medicine,cotton',
  drinks: 'juice,soda,seltzer,sparkling,coffee,tea,beer,wine,lemonade,gatorade,kombucha,water',
  breakfast: 'cereal,oatmeal,oats,granola,pancake,syrup,pop-tart',
  snacks: 'chips,crackers,cookies,pretzel,popcorn,candy,chocolate,nuts,almonds,trail mix,granola bar,fruit snacks,goldfish',
  pantry: 'rice,pasta,spaghetti,flour,sugar,oil,vinegar,sauce,salsa,ketchup,mustard,mayo,canned,beans,lentil,broth,stock,peanut butter,jelly,jam,honey,spice,black pepper,salt,cumin,paprika,oregano,cinnamon,chili powder,baking,vanilla,yeast,tomato paste,crushed tomato,diced tomato,coconut milk,noodles,quinoa,taco shells,breadcrumbs,soup',
  meat: 'chicken,beef,pork,turkey,bacon,sausage,steak,fish,salmon,shrimp,tuna steak,cod,lamb,ribs,hot dogs,ground',
  deli: 'deli,ham,salami,prosciutto,hummus,rotisserie,sliced turkey,pepperoni',
  dairy: 'milk,eggs,egg,butter,cheese,yogurt,cream,half and half,creamer,sour cream,cheddar,mozzarella,parmesan,feta',
  bakery: 'bread,bagel,bun,roll,tortilla,pita,muffin,croissant,cake,baguette,english muffin',
  produce: 'apple,banana,orange,lemon,lime,berries,strawberr,blueberr,raspberr,grape,avocado,tomato,potato,onion,garlic,shallot,lettuce,spinach,kale,salad,arugula,cucumber,pepper,carrot,celery,broccoli,cauliflower,zucchini,squash,mushroom,corn,cilantro,parsley,basil,ginger,scallion,green onion,pear,peach,melon,mango,pineapple,herbs,asparagus,green beans,cabbage,jalape',
};
// The longest matching keyword wins, so "peanut butter" is pantry and "butter" is dairy.
export function guessAisle(name) {
  const n = ' ' + name.toLowerCase();
  let best = 'other', len = 0;
  for (const [id, list] of Object.entries(WORDS)) for (const w of list.split(',')) if (w.length > len && n.includes(' ' + w)) { best = id; len = w.length; }
  return best;
}
/** The section for a new item: the guessed one if that list has it, or the list's last. */
export function sectionFor(portal, name) {
  const s = portal.sections || [];
  const g = guessAisle(name);
  return (s.find(x => x.id === g) || s.at(-1) || { id: '' }).id;
}
