// Rules for badges (design SOP, section 5). Run with `npm test`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { conceptBadges, contributorBadges } from '../src/lib/badges.js';

const FILES = ['100_views.svg', '1000_views.svg', '10_countries.svg', '1_citation.svg', '5_citations.svg',
  '3_concepts_published.svg', 'founding_hub_contributor.svg', 'recently_reviewed.svg', 'Up_to_date.svg'];
const c = (o = {}) => ({ id: 'c1', approved: true, reviewedOn: null, ...o });
const row = (badge, level, o = {}) => ({ badge, level, shownOn: 'Concept', concept: 'c1', contributor: null, hub: null, ...o });
const alts = (l) => l.map((b) => b.alt);
const reviewed = (reviewedOn, today) => conceptBadges(c({ reviewedOn }), [], FILES, today).map((b) => b.file);

test('highest earned level that has a design', () => {
  assert.deepEqual(alts(conceptBadges(c(), [row('Watched', 100), row('Watched', 500)], FILES, '2027-01-01')), ['Watched more than 100 times']);
  assert.deepEqual(alts(conceptBadges(c(), [row('Watched', 5000)], FILES, '2027-01-01')), ['Watched more than 1,000 times']);
  assert.deepEqual(alts(conceptBadges(c(), [row('Cited', 1)], FILES, '2027-01-01')), ['Cited at least once']);
  assert.deepEqual(conceptBadges(c(), [row('Global reach', 5)], FILES, '2027-01-01'), []);
});
test('unapproved concepts and other concepts show nothing', () => {
  assert.deepEqual(conceptBadges(c({ approved: false, reviewedOn: '2027-01-01' }), [row('Watched', 100)], FILES, '2027-01-02'), []);
  assert.deepEqual(conceptBadges(c(), [row('Watched', 100, { concept: 'c2' }), row('Watched', 100, { concept: null })], FILES, '2027-01-02'), []);
});
test('review badges: one month, then 12 months, never both', () => {
  assert.deepEqual(reviewed('2026-11-12', '2026-12-12'), ['recently_reviewed.svg']);
  assert.deepEqual(reviewed('2026-11-12', '2026-12-13'), ['Up_to_date.svg']);
  assert.deepEqual(reviewed('2026-11-12', '2027-11-12'), ['Up_to_date.svg']);
  assert.deepEqual(reviewed('2026-11-12', '2027-11-13'), []);
  assert.deepEqual(reviewed('2027-01-31', '2027-02-28'), ['recently_reviewed.svg']);
  assert.deepEqual(reviewed('2027-01-31', '2027-03-01'), ['Up_to_date.svg']);
  assert.deepEqual(reviewed('2027-05-01', '2027-04-01'), []);
});
test('contributor: own badges and the best of their concepts', () => {
  const p = { id: 'p1' };
  const own = (badge, level, hub = null) => row(badge, level, { shownOn: 'Contributor', concept: null, contributor: 'p1', hub });
  const hubs = [{ id: 'h1', name: 'Roots' }, { id: 'h2', name: 'Soil' }];
  const rows = [own('Founding hub contributor', null, 'h1'), own('Founding hub contributor', null, 'h2'), own('Concepts published', 5),
    row('Cited', 1), row('Cited', 5, { concept: 'c2' }), row('Watched', 1000, { concept: 'other' })];
  assert.deepEqual(alts(contributorBadges(p, [c(), c({ id: 'c2' })], hubs, rows, FILES)),
    ['Founding contributor of the hubs Roots and Soil', 'At least 3 concepts published', 'Cited at least 5 times']);
  assert.deepEqual(contributorBadges(p, [], hubs, rows, FILES), []);
});
