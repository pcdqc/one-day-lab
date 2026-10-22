// Design evidence, independent of the runtime reducer and renderer. No wx,
// storage, configuration or game build is loaded by this bounded enumeration.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

const pads = [[2, 0], [4, 0], [0, 2], [2, 2], [4, 2]];
const shapes = ['', 'NS', 'EW', 'NE', 'ES', 'SW', 'WN'];
const fixed = new Map(Object.entries({ '0,0': 'ES', '1,0': 'EW', '3,0': 'EW', '0,1': 'NS', '4,1': 'NS', '1,2': 'EW', '3,2': 'EW', '2,1': 'NS' }));
const delta = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };
const opposite = { N: 'S', E: 'W', S: 'N', W: 'E' };
const rabbit = '0,1', grandma = '4,1';
const kind = tile => !tile ? null : ['NS', 'EW'].includes(tile) ? 'straight' : 'curve';
function inventory(tiles) {
  return { curve: 2 - tiles.filter(t => kind(t) === 'curve').length, straight: 2 - tiles.filter(t => kind(t) === 'straight').length };
}
function board(tiles) { return new Map([...fixed, ...pads.map((p, i) => [p.join(','), tiles[i]])]); }
function trace(tiles, position, entry, owner, target, stopOnPickup = false) {
  const grid = board(tiles), seen = new Set(), path = [], visits = [];
  for (let n = 0; n < 80; n++) {
    const key = position.join(','), pose = `${key}:${entry}:${owner}`;
    if (seen.has(pose)) return { result: 'loop', path, visits, owner };
    seen.add(pose);
    const tile = grid.get(key);
    if (!tile?.includes(entry)) return { result: 'gap', path, visits, owner };
    path.push(key);
    if (key === rabbit || key === grandma) {
      visits.push({ at: key, ownerBefore: owner });
      if (owner === key) {
        owner = 'car';
        if (stopOnPickup) return { result: 'picked-up', path, visits, owner };
      }
      else if (key === target && owner === 'car') return { result: 'delivered', path, visits, owner: target };
    }
    const exit = [...tile].find(d => d !== entry), [dx, dy] = delta[exit];
    position = [position[0] + dx, position[1] + dy]; entry = opposite[exit];
  }
  throw Error('Enumeration walk exceeded finite state bound');
}
export function checkRoadDesign() {
  const certificates = [
    { name: 'first-pickup', tiles: ['EW', '', 'NE', 'SW', ''], position: [2, 2], entry: 'S', owner: rabbit, target: rabbit },
    { name: 'first-delivery', tiles: ['EW', 'SW', '', 'SW', ''], position: [0, 1], entry: 'S', owner: 'car', target: grandma },
    { name: 'return-outer-pickup', tiles: ['EW', '', '', 'ES', 'WN'], position: [2, 2], entry: 'S', owner: grandma, target: grandma },
    { name: 'return-outer-delivery', tiles: ['EW', 'SW', '', 'ES', ''], position: [4, 1], entry: 'S', owner: 'car', target: rabbit },
    { name: 'return-center-pickup', tiles: ['ES', 'SW', '', 'NS', ''], position: [2, 2], entry: 'S', owner: grandma, target: grandma },
    { name: 'return-center-delivery', tiles: ['', '', 'NE', 'EW', 'WN'], position: [4, 1], entry: 'N', owner: 'car', target: rabbit },
  ].map(c => {
    const stock = inventory(c.tiles); assert.ok(stock.curve >= 0 && stock.straight >= 0);
    const walked = trace(c.tiles, c.position, c.entry, c.owner, c.target, c.name.endsWith('pickup'));
    if (c.name.endsWith('pickup')) assert.equal(walked.result, 'picked-up');
    else assert.equal(walked.result, 'delivered');
    const { owner: initialOwner, ...certificate } = c;
    const { owner: finalOwner, ...result } = walked;
    return { ...certificate, initialOwner, stock, ...result, finalOwner };
  });
  const staticSuccess = [0, 0]; let layouts = 0, normalizedForReturn = 0;
  for (let number = 0; number < 7 ** 5; number++) {
    let digits = number;
    const tiles = pads.map(() => { const t = shapes[digits % 7]; digits = Math.floor(digits / 7); return t; });
    const stock = inventory(tiles); if (stock.curve < 0 || stock.straight < 0) continue;
    layouts++;
    for (const [i, owner, target] of [[0, rabbit, grandma], [1, grandma, rabbit]])
      if (trace(tiles, [2, 2], 'S', owner, target).result === 'delivered') staticSuccess[i]++;
    // Every possible inherited first completion is included in this superset.
    // Next mission parks at the non-editable station. Withdraw one real tile
    // at a time, then place the outer pickup certificate, never create stock.
    const remainder = [...tiles], bag = { ...stock };
    for (let i = 0; i < remainder.length; i++) if (remainder[i]) {
      bag[kind(remainder[i])]++; remainder[i] = '';
      assert.ok(bag.curve <= 2 && bag.straight <= 2);
    }
    assert.deepEqual(bag, { curve: 2, straight: 2 });
    for (let i = 0; i < remainder.length; i++) if (certificates[2].tiles[i]) {
      const tile = certificates[2].tiles[i]; assert.ok(bag[kind(tile)] > 0);
      bag[kind(tile)]--; remainder[i] = tile;
    }
    assert.deepEqual(remainder, certificates[2].tiles); normalizedForReturn++;
  }
  assert.equal(layouts, 3751); assert.deepEqual(staticSuccess, [0, 0]);
  const inherited = trace(certificates[1].tiles, [2, 2], 'S', grandma, rabbit);
  assert.equal(inherited.result, 'gap'); assert.equal(inherited.owner, grandma);
  const oldOrder = trace(certificates[0].tiles, [2, 2], 'S', grandma, rabbit);
  assert.equal(oldOrder.result, 'gap'); assert.equal(oldOrder.visits[0].at, rabbit);
  assert.equal(oldOrder.visits[0].ownerBefore, grandma);
  return { schemaVersion: 1, layouts, staticSuccess, normalizedForReturn, certificates, inherited, oldOrder,
    evidenceScope: 'Design enumeration only; no native, human or child acceptance.' };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  console.log(JSON.stringify(checkRoadDesign(), null, 2));
