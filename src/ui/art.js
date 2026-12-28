// Inline SVG: trail-sign pictograms, small icons and flat "park poster" pictures used until a photo exists in ./stills.
const fig = (body, extra = '') => `<svg class="fig" viewBox="0 0 96 96" aria-hidden="true"><g class="p">${body}</g><g class="a">${extra}</g></svg>`;
const head = (x, y) => `<circle class="h" cx="${x}" cy="${y}" r="9.5"/>`;
const lean = `${head(30, 19)}<path class="t" d="M37 36 50 60"/><path d="M37 37 23 53M38 37 57 44M50 60 43 86M50 60 64 84"/>`;
const leanArrow = '<path d="M27 70H8M16 61 7 70l9 9"/>';
const flip = (s) => `<g transform="matrix(-1 0 0 1 96 0)">${s}</g>`;

export const PICTO = {
  left: fig(lean, leanArrow),
  right: fig(flip(lean), flip(leanArrow)),
  steer: fig(`${head(48, 19)}<path class="t" d="M48 37V60"/><path d="M48 38 35 54M48 38 61 54M48 60 40 86M48 60 56 86"/>`, '<path d="M24 34H7M15 25 6 34l9 9M72 34h17M81 25l9 9-9 9"/>'),
  jump: fig(`${head(48, 15)}<path class="t" d="M48 32V49"/><path d="M48 33 33 25 26 34M48 33l15-8 7 9M48 50 35 57l6 13M48 50l13 7-6 13"/>`, '<path d="M24 88h48M12 74V48M4 57l8-9 8 9M84 74V48M76 57l8-9 8 9"/>'),
  rise: fig(`${head(48, 20)}<path class="t" d="M48 38V58"/><path d="M48 40 31 50 27 63M48 40l17 10 4 13M34 78h28M36 78l3-18M60 78l-3-18"/>`, '<path d="M30 90h36M12 66V34M4 43l8-9 8 9M84 66V34M76 43l8-9 8 9"/>'),
  duck: fig(`${head(30, 40)}<path class="t" d="M39 52 58 64"/><path d="M39 54 24 68M58 65 40 71l5 18M58 65l12 9-6 15"/>`, '<path class="bar" d="M8 14h80"/><path d="M82 28v24M74 44l8 9 8-9"/>'),
  flap: fig(`${head(48, 21)}<path class="t" d="M48 39V62"/><path d="M48 41 32 32 21 17M48 41l16-9 11-15M48 62 41 87M48 62l7 25"/>`, '<path d="M15 34Q8 48 17 62M7 55l10 8 5-12M81 34q7 14-2 28M89 55l-10 8-5-12"/>'),
  glide: fig(`${head(48, 20)}<path class="t" d="M48 40V60"/><path d="M8 40H88M48 60 42 87M48 60l6 27"/>`, '<path class="wing" d="M8 49Q30 50 42 66V49ZM88 49Q66 50 54 66V49Z"/>'),
  skill: fig(`${head(48, 18)}<path class="t" d="M48 36V60"/><path d="M48 38 26 52 43 58M48 38l22 14-17 6M48 60l-8 27M48 60l8 27"/>`, '<path d="M48 48v-1M34 70 22 78M62 70l12 8M18 60H6M78 60h12"/><path class="wing" d="M48 51l7 7-7 7-7-7Z"/>'),
  stand: fig(`${head(48, 21)}<path class="t" d="M48 39V60"/><path d="M48 40 33 57M48 40l15 17M48 60l-8 26M48 60l8 26"/>`, '<path d="M8 24V8h16M72 8h16v16M88 72v16H72M24 88H8V72"/>'),
  seated: fig(`${head(48, 23)}<path class="t" d="M48 41V62"/><path d="M48 43 31 56 36 68M48 43l17 13-5 12M34 72h28M34 72v14M62 72v14"/>`, '<path d="M8 24V8h16M72 8h16v16M88 72v16H72M24 88H8V72"/>'),
  hands: fig(`${head(48, 34)}<path class="t" d="M48 52V68"/><path d="M48 53 30 42 27 14M48 53l18-11 3-28M48 68l-6 20M48 68l6 20"/>`, '<path d="M14 22 9 14M82 22l5-8M27 4V3M69 4V3"/>'),
};

const ic = (d, vb = 24) => `<svg class="ic" viewBox="0 0 ${vb} ${vb}" aria-hidden="true">${d}</svg>`;
export const ICON = {
  ptero: ic('<path fill="currentColor" d="M3 13c6-1 9 0 12 4l9-9-3 8 8 1-9 3c-3 5-8 6-11 5l4-3c-2-5-5-8-10-9z"/>', 32),
  amber: ic('<path fill="#f2a33a" d="M12 1.8c4 3.6 7 7.5 7 12A7 7.3 0 0 1 12 21.5 7 7.3 0 0 1 5 13.8c0-4.5 3-8.4 7-12Z"/><path fill="#ffd58a" d="M9.3 8.2c-1.5 2-2.3 3.8-2.2 5.7.8.3 1.5 0 1.8-.800.3-1.9.700-3.2.4-4.9Z"/><path fill="none" stroke="#5a2c06" stroke-width="1.3" stroke-linecap="round" d="M13 11.5v5.2M10.9 12.7l2.1 1.1 2.1-1.1M10.9 16.6l2.1-1.2 2.1 1.2"/>'),
  egg: ic('<path fill="currentColor" d="M12 2c4 0 7.2 6.2 7.2 11.2A7 7.3 0 0 1 12 21a7 7.3 0 0 1-7.2-7.8C4.8 8.2 8 2 12 2Z"/>'),
  coin: ic('<circle cx="12" cy="12" r="10.300" fill="#8a5410"/><circle cx="12" cy="12" r="9.200" fill="#f2b23a"/><circle cx="12" cy="12" r="7" fill="#c98118"/><path fill="#ffe09a" d="M12 17.800c-1.500 0-2.500-1-2.300-2.300.1-.9-.4-1.400-1.100-2-1.400-1.200-2.200-3.100-2.600-4.900 1 .6 2.200 1.800 3.100 3 .3.500 1 .5 1.100-.1.200-1.800.8-4.100 1.800-5.900 1 1.800 1.600 4.100 1.800 5.900.1.600.8.600 1.100.1.900-1.200 2.100-2.400 3.100-3-.4 1.800-1.200 3.700-2.600 4.900-.7.600-1.200 1.100-1.100 2 .2 1.300-.8 2.300-2.300 2.300Z"/>'),
  heart: ic('<path class="hl" fill="currentColor" d="M12 21.200C5 16.400 2 12.700 2 8.700 2 5.600 4.300 3.500 7 3.500c2.100 0 4 1.200 5 3Z"/><path class="hr" fill="currentColor" d="M12 21.200c7-4.800 10-8.500 10-12.500 0-3.100-2.300-5.200-5-5.200-2.100 0-4 1.200-5 3Z"/>'),
  land: ic('<path fill="currentColor" d="M2 19 9 6l4.500 8L16 10l6 9z"/>'), air: ic('<path fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" d="M2 9h11a3 3 0 1 0-3-3M2 14h16a3 3 0 1 1-3 3M2 19h7"/>'), sea: ic('<path fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" d="M2 8c2.500-2.500 4.500-2.500 7 0s4.500 2.500 7 0 4-2.300 6-.8M2 15c2.500-2.500 4.500-2.500 7 0s4.500 2.500 7 0 4-2.300 6-.8"/>'),
  star: ic('<path fill="currentColor" d="m12 1.9 3.1 6.7 7.2.9-5.3 5 1.4 7.2L12 18.1l-6.4 3.6L7 14.5l-5.3-5 7.2-.9Z"/>'),
  foot: ic('<path fill="currentColor" d="M12 22.5c-2.6 0-4.3-1.7-4-4 .2-1.5-.6-2.4-1.9-3.5C3.8 13 2.3 9.6 1.6 6.6c1.7 1 3.9 3 5.3 5.2.5.8 1.7.8 1.9-.2C9.3 8.2 10.3 4.3 12 1.2c1.7 3.1 2.7 7 3.2 10.4.2 1 1.4 1 1.9.2 1.4-2.2 3.6-4.2 5.3-5.2-.7 3-2.2 6.4-4.5 8.4-1.3 1.1-2.1 2-1.9 3.5.3 2.3-1.4 4-4 4Z"/>'),
  camera: ic('<path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M3 7h12v10H3zM15 11l6-3.5v9L15 13"/>'),
  keys: ic('<path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M9 3h6v6H9zM2 12h6v6H2zM9 12h6v6H9zM16 12h6v6h-6z"/>'),
  sound: ic('<path fill="currentColor" d="M3 9h4l5-4.5v15L7 15H3z"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M15.5 9a4.5 4.5 0 0 1 0 6M18 6a8.5 8.5 0 0 1 0 12"/>'),
  pause: ic('<path fill="currentColor" d="M6 4h4v16H6zM14 4h4v16h-4z"/>'),
  trail: ic('<g fill="currentColor"><path id="toes" d="M9 30c-1.500 0-2.500-1-2.300-2.300.1-.9-.4-1.400-1.100-2-1.400-1.200-2.200-3.100-2.600-4.900 1 .6 2.200 1.800 3.100 3 .3.500 1 .5 1.100-.1.200-1.800.8-4.100 1.800-5.900 1 1.800 1.600 4.100 1.800 5.900.1.600.8.600 1.100.1.900-1.200 2.100-2.400 3.100-3-.4 1.800-1.200 3.700-2.600 4.900-.7.600-1.200 1.100-1.100 2C11.500 29 10.500 30 9 30Z"/><use href="#toes" x="13" y="-9"/><use href="#toes" x="5" y="-17"/></g>', 32),
  arrow: ic('<path fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" d="M20 12H4M11 4.5 3.5 12l7.5 7.5"/>'),
  check: ic('<path fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" d="m4 13 5 5L20 6"/>'),
};

const poster = (sky, ...layers) => `<svg viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path fill="${sky}" d="M0 0h160v90H0z"/>${layers.map(([c, d]) => `<path fill="${c}" d="${d}"/>`).join('')}</svg>`;
export const POSTER = {
  jungle_river: poster('#a9cdb4', ['#6fa184', 'M0 44q22-18 44-6t40-8 38 6 38-8v62H0z'], ['#3f7458', 'M0 56q18-14 40-4l24 8h30l26-10q20-8 40 2v38H0z'], ['#d9e8d2', 'M74 56h14c-8 6 14 8 6 14S66 78 70 90H28c6-14 40-14 48-20s-14-8-2-14z'], ['#16352a', 'M0 90V22q10-4 16 8 6 14-2 26 8 10 4 34zM160 90V14q-14 0-18 14-4 16 6 26-10 14-6 36zM14 30q14-10 24 2-14-4-22 6zM144 26q-16-12-28 0 16-2 26 8z']),
  banyan: poster('#c9d3a4', ['#8ea878', 'M0 34q40-20 80-10t80-6v72H0z'], ['#557a55', 'M0 90V50q20 6 30-2t30 4 40-4 60 2v40z'], ['#1f3b2a', 'M0 0h160v26q-12 12-26 4-10 12-24 2l-6 0q2 22 14 58H98q-6-20-8-36-2 18-2 36H70q2-24-2-36-2 20-10 36H40q14-32 12-58-14 8-24-2Q10 38 0 26zM24 30h3v60h-3zM34 32h2v58h-2zM126 30h3v60h-3zM138 30h2v60h-2z']),
  karst_lagoon: poster('#bfe3e6', ['#84b9b4', 'M10 60c0-20 4-34 12-34s12 14 14 34zM118 60c0-24 5-38 14-38s14 16 16 38z'], ['#2fa3a6', 'M0 58h160v32H0z'], ['#1f5a4c', 'M38 66c-2-34 6-54 18-54s20 22 20 54zM84 66c0-24 6-36 15-36s15 14 15 36z'], ['#8fdcd6', 'M14 72h46v2H14zM84 78h56v2H84zM40 84h30v2H40z']),
  red_canyon: poster('#f1cfa0', ['#dd9a63', 'M0 40h30v-8h30v12h34V30h30v10h36v50H0z'], ['#b85f38', 'M0 16h34v14h12v18h10v42H0zM160 10h-36v16h-10v20h-12v44h58z'], ['#efc08a', 'M74 48h10l24 42H46z'], ['#7a3420', 'M0 36h22v18h12v36H0zM160 34h-20v20h-14v36h34z']),
  savanna: poster('#f6c877', ['#fbe6b0', 'M112 44a15 15 0 1 1 .1 0z'], ['#c98d3f', 'M0 52q40-8 80-2t80-2v42H0z'], ['#8a5a28', 'M92 60q2-8 9-8t10 6l5 0-3 3 0 6h-3l-1-4h-9l-1 4h-3zM122 62q2-7 8-7t9 5l4 0-2 3 0 5h-3l-1-3h-7l-1 3h-3z'], ['#3c3216', 'M8 34q20-14 46-10 20 2 26 12-20-4-34-1l-6 14 2 28q30-4 118 2v11H0V78l35-1-1-28-12-13q-8-2-14-2z']),
  cliff_caves: poster('#cfdcd8', ['#9fb4b0', 'M0 90V30l20-8 14 10 10 58zM100 90l8-50 14-6 38-4v60z'], ['#6d7f78', 'M160 0v90H84l6-34 10-8 2-30 14-18z'], ['#24332f', 'M112 34q6-10 12 0v8h-12zM134 22q6-10 12 0v10h-12zM126 58q7-12 14 0v10h-14zM104 66q4-8 9 0v7h-9z'], ['#24332f', 'M18 34q14-10 24 2 4-3 9-3-4 3-7 6 12-1 22 10-15-6-25-2-5 0-6-5-7-9-17-8z']),
  cloud_valley: poster('#dfe9ec', ['#b3c8cf', 'M0 50 28 20l18 20 24-30 30 36 20-18 40 30v32H0z'], ['#f6f8f5', 'M0 56q12-12 26-4 14-14 32-2 16-10 30 2 18-12 34 0 20-8 38 6v32H0z'], ['#5e8578', 'M0 74q30-16 60-6t100-8v30H0z'], ['#f6f8f5', 'M60 74q14-8 26 0 14-8 30 2H60z']),
  volcano: poster('#4c3038', ['#7a4442', 'M0 0h160v18q-30 14-54 6-10 8-22 4-14 10-40 2Q18 36 0 24z'], ['#2a1c22', 'M16 90 66 34h26l52 56z'], ['#f0662a', 'M66 34h26l-7 5 4 14-6 12 4 25h-8l-2-24 4-13-5-9-3 16-4-14z'], ['#170f13', 'M0 72l24-6 20 10 40-4 30 8 46-12v22H0z']),
  deep_sea: poster('#1d6f86', ['#2c8da0', 'M52 0h20L48 90H8zM92 0h12l10 90H88z'], ['#134c62', 'M0 62q40-14 80-4t80-8v40H0z'], ['#0a2b3a', 'M30 40q24-16 58-10 18 2 34 12l14-10-4 12 6 10-16-6q-14 8-32 8l-8 12-4-12q-26 0-48-16z'], ['#082029', 'M0 90V74q12-6 20 4l6-20 4 22q30-8 56 0l8-18 6 18q34-10 60-2v12z']),
  polar_night: poster('#16294a', ['#3fbf97', 'M0 34q30-22 62-10t58-14 40 2v8q-20-6-40 6t-58 14T0 48z'], ['#8fe0c0', 'M0 42q30-18 62-8t58-14 40 0v3q-22-6-40 5t-58 14T0 46z'], ['#7f9cc0', 'M0 62 26 44l20 14 26-22 30 24 24-14 34 20v24H0z'], ['#e3edf7', 'M0 72q40-10 80-2t80-4v24H0z'], ['#122036', 'M12 74l8-26 8 26zM132 76l9-32 9 32zM112 74l6-18 6 18z']),
  meteor_day: poster('#5a2418', ['#a8472a', 'M0 40q40-16 80-8t80-10v68H0z'], ['#ffb04a', 'M118 40 160 0h-12zM52 30 84 0h-9zM18 22 38 0h-6z'], ['#fff0c0', 'M112 46a6 6 0 1 1 .1 0zM49 34a3.500 3.500 0 1 1 .1 0z'], ['#2a120e', 'M0 62q40-8 80-2t80-4v34H0z'], ['#ff6a1f', 'M30 90 52 74l-8-4 26-10-12 12 12 4-18 14z'], ['#140807', 'M86 60q4-8 14-8 10 0 14 6l10-4-6 8-4 8h-4l-2-6h-8l-4 7h-3l1-9z']),
  nest: poster('#f3d9a6', ['#d7a868', 'M0 58q50-18 160 0v32H0z'], ['#f7f0de', 'M58 62c0-16 6-26 12-26s12 10 12 26zM80 62c0-14 5-23 11-23s11 9 11 23z'], ['#4b321c', 'M34 56q8 10 46 10t46-10q0 24-22 28H56Q34 80 34 56z']),
};

// Photos rendered from the finished game replace the posters: ./stills/<biome>.webp and ./stills/species/<id>.webp (tools: src/ui/stills.mjs).
const pics = import.meta.glob('./stills/**/*.webp', { eager: true, query: '?url', import: 'default' });
export const biomePic = (id) => (pics[`./stills/${id}.webp`] ? `<img src="${pics[`./stills/${id}.webp`]}" alt="" decoding="async">` : POSTER[id]);
export const speciesPic = (id) => pics[`./stills/species/${id}.webp`];
// A painting on the rock: the outline of the animal's picture, filled with ochre by ui.css.
export const paint = (id) => `<i class="paint" style="--pic:url(${speciesPic(id)})"></i>`;
export const mountPic = (id) => (speciesPic(id) ? `<img src="${speciesPic(id)}" alt="" decoding="async">` : ICON.ptero);
