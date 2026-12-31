// A care portal can hold several pets. A care item's `pet` is a pet's id, or 'all' when one job covers everyone.
export const noun = p => p?.slug === 'dog' ? 'dog' : 'pet';
export const firstPet = p => `pet-${p.id}`;
/** The pets in a portal. Before pets had their own documents, a portal kept one pet's details in `info`. */
export function petsOf(docs, p) {
  const pets = docs.filter(d => d.kind === 'pet' && d.portal === p.id).sort((a, b) => (a.order ?? 9) - (b.order ?? 9));
  if (pets.length || !Object.values(p.info || {}).some(Boolean)) return pets;
  return [{ id: firstPet(p), old: true, kind: 'pet', portal: p.id, name: p.info.petName || `${noun(p)[0].toUpperCase()}${noun(p).slice(1)} 1`, color: 'blue', order: 0, info: p.info }];
}
/** Whose care item this is, or nothing when there's only one pet and saying so adds nothing. */
export function petFor(docs, c) {
  const p = docs.find(d => d.id === c.portal), pets = p ? petsOf(docs, p) : [];
  if (pets.length < 2) return null;
  return pets.find(x => x.id === c.pet) || { id: 'all', name: `All ${noun(p)}s` };
}
export const careName = (docs, c) => { const pet = petFor(docs, c); return pet && pet.id !== 'all' ? `${pet.name}: ${c.name}` : c.name; };

/** Saves a pet. An older single profile becomes a pet of its own first, and jobs nobody had claimed go to the pet that was there. */
export function savePetOps(docs, p, pet, { copyFrom = '', newId }) {
  const pets = petsOf(docs, p), care = docs.filter(d => d.kind === 'care' && d.portal === p.id), ops = [];
  const { id, name, color, info } = pet, isNew = !id, to = id || newId(), body = { kind: 'pet', portal: p.id, name, color, info };
  const old = pets.find(x => x.old);
  if (old && old.id !== id) ops.push({ id: old.id, patch: { kind: 'pet', portal: p.id, name: old.name, color: old.color, order: 0, info: old.info } });
  ops.push({ id: to, patch: isNew ? { ...body, order: Math.max(-1, ...pets.map(x => x.order ?? 0)) + 1 } : { ...body, order: pets.find(x => x.id === id)?.order ?? 0 } });
  if (old) ops.push({ id: p.id, patch: { info: null } });
  if (isNew && pets.length === 1) for (const c of care) if (!c.pet) ops.push({ id: c.id, patch: { pet: pets[0].id } });
  if (isNew && copyFrom) for (const c of care) if (c.pet === copyFrom || (!c.pet && pets.length === 1)) ops.push({ id: newId(), patch: { kind: 'care', portal: p.id, pet: to, name: c.name, every: c.every, unit: c.unit, next: c.next, note: c.note || '' } });
  return ops;
}
