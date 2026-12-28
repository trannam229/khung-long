// Both languages stand side by side in the code: tr('Jump', 'Nhảy').
// First match wins: ?lang=vi or ?lang=en in the link, the player's choice in the menu, the language of the page. vercel.json sends the Vietnamese page to Vietnam. /admin has one language only.
const page = globalThis.document;
const saved = () => { try { return localStorage.getItem('ckl:lang'); } catch { return null; } };
export const VI = !!page && (new URLSearchParams(location.search).get('lang') ?? ('oneLanguage' in page.documentElement.dataset ? null : saved()) ?? page.documentElement.lang) === 'vi';
export const LOCALE = VI ? 'vi-VN' : 'en-US';
export const tr = (en, vi) => (VI ? vi : en);
// Texts are fixed when the modules load, so the other language needs a reload. Without storage the link carries the choice.
export function switchLang() {
  const to = VI ? 'en' : 'vi', url = new URL(location.href); url.searchParams.delete('lang');
  try { localStorage.setItem('ckl:lang', to); } catch { url.searchParams.set('lang', to); }
  history.replaceState(null, '', url); location.reload();
}
