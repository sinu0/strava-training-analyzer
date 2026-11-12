// node --test scripts/valhalla-regions.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildIndex, chooseRegions, inGeometry, rewriteEnv, samplePoints } from './valhalla-regions.mjs';

const square = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
const poly = (...rings) => ({ type: 'Polygon', coordinates: rings });
const feature = (id, parent, geometry) => ({ properties: { id, parent, name: id, urls: { pbf: `https://x/${id}.osm.pbf` } }, geometry });

test('point in polygon: inside, outside, hole, multipolygon', () => {
  const donut = poly(square(0, 0, 10, 10), square(4, 4, 6, 6));
  assert.ok(inGeometry(1, 1, donut));
  assert.ok(!inGeometry(11, 1, donut));
  assert.ok(!inGeometry(5, 5, donut));
  const multi = { type: 'MultiPolygon', coordinates: [[square(0, 0, 1, 1)], [square(5, 5, 6, 6)]] };
  assert.ok(inGeometry(5.5, 5.5, multi));
  assert.ok(!inGeometry(3, 3, multi));
});

// europe (0..20) ⊃ poland (0..10) and germany (10..20); germany ⊃ bayern (10..15)
const index = buildIndex([
  feature('europe', undefined, poly(square(0, 0, 20, 10))),
  feature('poland', 'europe', poly(square(0, 0, 10, 10))),
  feature('germany', 'europe', poly(square(10, 0, 20, 10))),
  feature('bayern', 'germany', poly(square(10, 0, 15, 10))),
]);
const at = (lon, n) => Array.from({ length: n }, () => [lon, 5]);

test('base regions are always kept and points inside them never add regions', () => {
  const { selected } = chooseRegions(index, at(5, 10), ['poland'], 3);
  assert.deepEqual(selected.map((r) => [r.id, r.points, r.base]), [['poland', 10, true]]);
});

test('a point outside the base picks the smallest leaf containing it', () => {
  const { selected } = chooseRegions(index, [...at(5, 1), ...at(12, 3)], ['poland'], 3);
  assert.deepEqual(selected.map((r) => [r.id, r.points]), [['poland', 1], ['bayern', 3]]);
});

test('a region is dropped when its ancestor is selected too', () => {
  // 17 lies in germany but in none of its children, so germany itself is the leaf there
  const { selected } = chooseRegions(index, [...at(12, 3), ...at(17, 4)], ['poland'], 3);
  assert.deepEqual(selected.map((r) => r.id), ['poland', 'germany']);
});

test('min-points drops stray regions', () => {
  const { selected, dropped } = chooseRegions(index, [...at(5, 1), ...at(12, 2)], ['poland'], 3);
  assert.deepEqual(selected.map((r) => r.id), ['poland']);
  assert.deepEqual(dropped, [{ id: 'bayern', points: 2 }]);
});

test('unknown base region fails loudly', () => {
  assert.throws(() => chooseRegions(index, [], ['atlantis'], 3), /atlantis/);
});

test('sample points dedupe to the grid and skip (0,0)', () => {
  const pts = samplePoints([{ lat1: 50.001, lon1: 19.001, lat2: 50.002, lon2: 19.002 }, { lat1: 0, lon1: 0, lat2: 51, lon2: 20 }]);
  assert.equal(pts.length, 2);
});

test('.env rewrite replaces only the tile line, or appends it', () => {
  const env = 'A=1\r\n# c\nVALHALLA_TILE_URLS=old\nB=2';
  assert.equal(rewriteEnv(env, ['u1', 'u2']), 'A=1\r\n# c\nVALHALLA_TILE_URLS="u1 u2"\nB=2');
  assert.equal(rewriteEnv('A=1', ['u']), 'A=1\nVALHALLA_TILE_URLS="u"\n');
  assert.equal(rewriteEnv('', ['u']), 'VALHALLA_TILE_URLS="u"\n');
});
