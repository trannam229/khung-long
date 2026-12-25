// Score, lives, stars, save file. Pure: storage is passed in.
import { BIOMES, LEGS } from '../biomes.js';
export const START_LIVES = 3;
const KEY = 'cuoi-khung-long';

export const newRun = (mode) => ({ mode, score: 0, amber: 0, rings: 0, near: 0, hits: 0, lives: mode === 'challenge' ? START_LIVES : Infinity, combo: 1, chain: 0, bestCombo: 1, distance: 0, time: 0, route: [], species: [], over: false, finished: false });
const chain = (r, n) => { r.chain += n; r.combo = Math.min(5, 1 + Math.floor(r.chain / 8)); r.bestCombo = Math.max(r.bestCombo, r.combo); };
export const addPickup = (r) => { r.amber++; chain(r, 1); r.score += 10 * r.combo; };
export const addRing = (r) => { r.rings++; chain(r, 3); r.score += 50 * r.combo; };
export const addNear = (r) => { r.near++; chain(r, 2); r.score += 25 * r.combo; };
export const addSpecies = (r, id) => { if (r.species.includes(id)) return false; r.species.push(id); r.score += 200; return true; };
export function addHit(r) { r.hits++; r.chain = 0; r.combo = 1; if (r.mode === 'challenge' && --r.lives <= 0) { r.lives = 0; r.over = true; } }
export const endLeg = (r, id, length) => { r.route.push(id); r.distance += length; r.score += 250; };
// Three goals, one star each: [text, reached]. Exploring rewards looking around; bumps cost nothing there.
export const goals = (r) => [['Về tới tổ', r.finished], r.mode === 'challenge' ? ['Va chạm nhiều nhất một lần', r.finished && r.hits <= 1] : ['Gặp từ 4 loài', r.species.length >= 4], ['Nhặt từ 90 hổ phách', r.amber >= 90]];
export const stars = (r) => goals(r).filter((g) => g[1]).length;
// 'explore' and 'endless' cannot be lost; an endless ride also never reaches the nest.
export const MODES = ['explore', 'endless', 'challenge'];
// The two regions a fork offers, left and right: any two not among the last regions of the ride.
export function forkChoices(been, r = Math.random) { const last = been.slice(-LEGS), ids = Object.keys(BIOMES).filter((id) => !last.includes(id)), take = () => ids.splice((r() * ids.length) | 0, 1)[0]; return [take(), take()]; }

const blank = () => ({ v: 1, best: 0, runs: 0, amber: 0, biomes: {}, species: {}, routes: {} });
export function loadSave(ls) {
  try {
    const s = JSON.parse(ls.getItem(KEY)), out = blank(), counts = (o) => Object.fromEntries(Object.entries(o ?? {}).filter(([, n]) => Number.isFinite(n)));
    if (s?.v === 1) { for (const k in out) out[k] = typeof out[k] === 'object' ? counts(s[k]) : Number.isFinite(s[k]) ? s[k] : out[k]; return out; }
  } catch { /* unreadable or blocked storage: start fresh */ }
  return blank();
}
export function writeSave(save, ls) { try { ls.setItem(KEY, JSON.stringify(save)); } catch { /* private mode or full: play on without saving */ } }
// A land or species counts from the moment it is reached, also when the ride is never finished. book: 'biomes' | 'species'.
export function keep(save, book, id, ls) { save[book][id] = (save[book][id] || 0) + 1; writeSave(save, ls); }
export function mergeRun(save, r, ls) {
  save.runs++; save.amber += r.amber; const record = r.mode === 'challenge' && r.score > save.best; if (record) save.best = r.score;
  if (r.finished) { const k = r.route.join('>'); save.routes[k] = Math.max(save.routes[k] || 0, r.score); }
  writeSave(save, ls);
  return record;
}
