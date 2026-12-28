// Score, lives, stars, save file. Pure: storage is passed in.
import { BIOMES, LEGS } from '../biomes.js';
import { MOUNTS, unlocked } from '../mounts.js';
import { SKINS } from '../skins.js';
import { tr } from '../lang.js';
export const START_LIVES = 3; // a hit takes a whole one, whatever heals gives back half
const KEY = 'cuoi-khung-long';

// Two ways to ride. 'explore' (Phiêu lưu): three hearts, dangers, opens new regions. 'endless' (Bất tận): cannot be lost, for looking around and collecting coins.
export const MODES = ['explore', 'endless'];
export const newRun = (mode) => ({ mode, score: 0, coins: 0, rings: 0, near: 0, hits: 0, fed: 0, lives: mode === 'explore' ? START_LIVES : Infinity, combo: 1, chain: 0, bestCombo: 1, distance: 0, time: 0, route: [], species: [], over: false, finished: false });
const chain = (r, n) => { r.chain += n; r.combo = Math.min(5, 1 + Math.floor(r.chain / 8)); r.bestCombo = Math.max(r.bestCombo, r.combo); };
export const addPickup = (r) => { r.coins++; chain(r, 1); r.score += 10 * r.combo; };
export const addRing = (r) => { r.rings++; chain(r, 3); r.score += 50 * r.combo; return feed(r, 'ring'); };
export const addNear = (r) => { r.near++; chain(r, 2); r.score += 25 * r.combo; };
export const addSpecies = (r, id) => { if (r.species.includes(id)) return false; r.species.push(id); r.score += 200; return true; };
// What does the rider good: food on the way, an animal caught, something rammed out of the way, a ring of wind. Half a heart in an adventure, coins when no heart is missing and in an endless ride.
// Returns 'heart' or the number of coins.
const COINS = { food: 5, ring: 3, ram: 5, drive: 8, eat: 10 };
export function feed(r, kind) { r.fed++; if (r.lives < START_LIVES) { r.lives += 0.5; return 'heart'; } r.coins += COINS[kind]; return COINS[kind]; }
export function addHit(r) { r.hits++; r.chain = 0; r.combo = 1; r.lives = Math.max(0, r.lives - 1); r.over = r.lives === 0; }
export const endLeg = (r, id, length) => { r.route.push(id); r.distance += length; r.score += 250; };
// Three goals, one star each: [text, reached].
export const goals = (r) => [[tr('Reach the nest', 'Về tới tổ'), r.finished && r.mode === 'explore'], [tr('Meet 4 species or more', 'Gặp từ 4 loài'), r.species.length >= 4], [tr('Collect 100 coins or more', 'Nhặt từ 100 xu cổ'), r.coins >= 100]];
export const stars = (r) => goals(r).filter((g) => g[1]).length;
// The two regions a fork offers, left and right: any two not among the last regions of the ride. In an adventure one side leads to a locked region while `save` has any; an endless ride stays in the open ones, if there are enough.
export function forkChoices(been, r = Math.random, save = null, mode = 'explore') {
  const last = been.slice(-LEGS), ids = Object.keys(BIOMES).filter((id) => !last.includes(id)), take = (from) => ids.splice(ids.indexOf(from[(r() * from.length) | 0]), 1)[0];
  if (mode === 'endless' && save) { const open = Object.keys(BIOMES).filter((id) => unlocked(save, id) && id !== been.at(-1)); if (open.length > 1) { const fresh = open.filter((id) => !last.includes(id)); ids.splice(0, 99, ...(fresh.length > 1 ? fresh : open)); return [take(ids), take(ids)]; } }
  const locked = save && mode === 'explore' ? ids.filter((id) => !unlocked(save, id)) : [], two = [take(locked.length ? locked : ids), take(ids)]; return locked.length && r() < 0.5 ? two.reverse() : two;
}

// coins: the purse. mounts and skins ('mount/skin'): what was bought. wear: the skin each mount wears.
const blank = () => ({ v: 1, best: 0, runs: 0, coins: 0, biomes: {}, species: {}, routes: {}, mounts: {}, skins: {}, wear: {} });
export function loadSave(ls) {
  try {
    const s = JSON.parse(ls.getItem(KEY)), out = blank(), counts = (o) => Object.fromEntries(Object.entries(o ?? {}).filter(([, n]) => Number.isFinite(n) || typeof n === 'string'));
    if (s?.v === 1) { for (const k in out) out[k] = typeof out[k] === 'object' ? counts(s[k]) : Number.isFinite(s[k]) ? s[k] : out[k]; if (!Number.isFinite(s.coins) && s.amber > 0) out.coins = s.amber | 0; /* amber of older saves */ out.coins = Math.max(0, out.coins); return out; }
  } catch { /* unreadable or blocked storage: start fresh */ }
  return blank();
}
export function writeSave(save, ls) { try { ls.setItem(KEY, JSON.stringify(save)); } catch { /* private mode or full: play on without saving */ } }
// A land or species counts from the moment it is reached, also when the ride is never finished. book: 'biomes' | 'species'.
export function keep(save, book, id, ls) { save[book][id] = (save[book][id] || 0) + 1; writeSave(save, ls); }
export function mergeRun(save, r, ls) {
  save.runs++; save.coins += r.coins; const record = r.mode === 'explore' && r.score > save.best; if (record) save.best = r.score;
  if (r.finished) { const k = r.route.join('>'); save.routes[k] = Math.max(save.routes[k] || 0, r.score); }
  writeSave(save, ls);
  return record;
}
// The link /voigau: every region, mount and skin is open. It plays on a save file of its own, so the real one keeps its coins and what was bought.
export const apart = (ls) => ({ getItem: (k) => ls.getItem(k + ':voigau'), setItem: (k, v) => ls.setItem(k + ':voigau', v) });
export function openAll(save) {
  for (const b in BIOMES) save.biomes[b] ||= 1;
  for (const m in MOUNTS) { save.mounts[m] = 1; for (const s in SKINS) save.skins[m + '/' + s] = 1; }
  return save;
}
// key: a mount, or 'mount/skin'. Returns false, and takes nothing, if the purse is too light or it is bought already.
export function buy(save, key, price, ls) { const book = key.includes('/') ? save.skins : save.mounts; if (book[key] || !(price >= 0) || save.coins < price) return false; save.coins -= price; book[key] = 1; writeSave(save, ls); return true; }
export function wear(save, mount, skin, ls) { save.wear[mount] = skin; writeSave(save, ls); }
