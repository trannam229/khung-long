import test from 'node:test';
import assert from 'node:assert/strict';

const open = async (search, cookie, lang) => { globalThis.location = { search }; globalThis.document = { cookie, documentElement: { lang } }; try { return (await import(`../src/lang.js?${search}|${cookie}|${lang}`)).tr('en', 'vi'); } finally { delete globalThis.document; delete globalThis.location; } };
test('English by default, Vietnamese in Vietnam, the link wins', async () => {
  assert.equal((await import('../src/lang.js')).tr('en', 'vi'), 'en', 'no page');
  assert.equal(await open('', '', 'en'), 'en');
  assert.equal(await open('', 'a=1; lang=vi', 'en'), 'vi');
  assert.equal(await open('?lang=en', 'lang=vi', 'en'), 'en');
  assert.equal(await open('?lang=vi', '', 'en'), 'vi');
  assert.equal(await open('', 'xlang=vi', 'en'), 'en');
  assert.equal(await open('', '', 'vi'), 'vi', '/admin');
});
