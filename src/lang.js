// Both languages stand side by side in the code: tr('Jump', 'Nhảy').
// English, unless the player is in Vietnam (the cookie comes from vercel.json, by the country of the address), the page itself is Vietnamese (/admin) or the link says ?lang=vi. ?lang=en works too.
const page = globalThis.document;
export const VI = !!page && (new URLSearchParams(location.search).get('lang') ?? /(?:^|; )lang=(\w+)/.exec(page.cookie)?.[1] ?? page.documentElement.lang) === 'vi';
export const LOCALE = VI ? 'vi-VN' : 'en-US';
export const tr = (en, vi) => (VI ? vi : en);
