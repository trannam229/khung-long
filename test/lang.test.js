import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { vietnamese } from '../tools/pages.js';

const open = async (search, lang, saved = null, dataset = {}) => { Object.defineProperty(globalThis, 'localStorage', { value: { getItem: () => saved }, configurable: true }); globalThis.location = { search }; globalThis.document = { documentElement: { lang, dataset } }; try { return (await import(`../src/lang.js?${search}|${lang}|${saved}|${Object.keys(dataset)}`)).tr('en', 'vi'); } finally { delete globalThis.document; delete globalThis.location; } };
test('the link wins, then the choice, then the page', async () => {
  assert.equal((await import('../src/lang.js')).tr('en', 'vi'), 'en', 'no page');
  assert.equal(await open('', 'en'), 'en');
  assert.equal(await open('', 'vi'), 'vi');
  assert.equal(await open('?lang=en', 'vi'), 'en');
  assert.equal(await open('?lang=vi', 'en', 'en'), 'vi', 'the link beats the choice');
  assert.equal(await open('', 'vi', 'en'), 'en', 'the choice beats the page');
  assert.equal(await open('', 'en', 'vi'), 'vi');
  assert.equal(await open('', 'vi', 'en', { oneLanguage: '' }), 'vi', '/admin ignores the choice');
});
test('the shared link has one language per page', () => {
  const en = readFileSync(new URL('../index.html', import.meta.url), 'utf8'), vi = vietnamese(en), meta = (h) => Object.fromEntries([...h.matchAll(/<meta (?:name|property)="([^"]+)" content="([^"]*)"/g)].map((m) => [m[1], m[2]]));
  const a = meta(en), b = meta(vi);
  for (const k of ['description', 'og:url', 'og:site_name', 'og:locale', 'og:title', 'og:description', 'og:image', 'og:image:alt']) assert.notEqual(a[k], b[k], k);
  assert.doesNotMatch(en, /[ăđĩũơưạ-ỹ]/i); assert.match(vi, /<html lang="vi">/); assert.match(vi, /<title>Cưỡi Khủng Long</);
  for (const m of [a, b]) readFileSync(new URL('../public' + new URL(m['og:image']).pathname, import.meta.url)); // the picture exists
});
