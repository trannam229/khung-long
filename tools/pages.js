// The game page in two languages. index.html is English; the build writes en.html and vi.html, and vercel.json picks one by ?lang and by country.
// Two real files, because what reads a shared link (Facebook, Zalo, search engines) runs no JavaScript. No index.html in the build: on Vercel a file wins over a rewrite.
const SITE = 'https://go-dino.vercel.app/', ABOUT = 'Cả cơ thể bạn là tay lái: nghiêng người, nhảy, cúi, dang tay để cưỡi thằn lằn bay qua thế giới tiền sử. Chơi bằng webcam, ngay trên trình duyệt.';
const VI = [
  ['<html lang="en">', '<html lang="vi">'],
  ['<title>Dino Rider<', '<title>Cưỡi Khủng Long<'],
  [/(<meta name="description" content=")[^"]*/, '$1' + ABOUT],
  [`rel="canonical" href="${SITE}"`, `rel="canonical" href="${SITE}?lang=vi"`],
  [/(property="og:url" content=")[^"]*/, `$1${SITE}?lang=vi`], // Facebook reads this address again, so it must lead back to the Vietnamese page
  [/(property="og:site_name" content=")[^"]*/, '$1Cưỡi Khủng Long'],
  [/(property="og:locale" content=")[^"]*/, '$1vi_VN'],
  [/(property="og:title" content=")[^"]*/, '$1Cưỡi Khủng Long'],
  [/(property="og:description" content=")[^"]*/, '$1' + ABOUT],
  ['preview-en.jpg', 'preview.jpg'],
  [/(property="og:image:alt" content=")[^"]*/, '$1Nhìn từ yên thằn lằn bay: khủng long bạo chúa há miệng gầm trước một ngọn núi lửa đang phun khói.'],
  ['3D game view', 'Khung cảnh trò chơi 3D'],
  ['aria-label="Error"', 'aria-label="Thông báo lỗi"'],
  ['>Reload the page<', '>Tải lại trang<'],
  ['The game needs JavaScript to run.', 'Trò chơi cần JavaScript để chạy.'],
];
export const vietnamese = (html) => VI.reduce((h, [en, vi]) => { if (h.split(en).length < 2) throw new Error('index.html has changed, not found: ' + en); return h.replace(en, vi); }, html);
const wantsVi = (url = '') => new URLSearchParams(url.split('?')[1]).get('lang') === 'vi';

const voigau = (req, res, next) => { const [path, query] = req.url.split('?'); if (path !== '/voigau') return next(); res.writeHead(307, { location: '/?voigau=1' + (query ? '&' + query : '') }).end(); }; // the redirect in vercel.json

export const pages = () => ({
  name: 'pages', enforce: 'post',
  transformIndexHtml: { order: 'pre', handler: (html, { server, path, originalUrl }) => (server && path === '/index.html' && wantsVi(originalUrl) ? vietnamese(html) : html) },
  generateBundle(_, bundle) {
    const html = bundle['index.html'].source; delete bundle['index.html'];
    this.emitFile({ type: 'asset', fileName: 'en.html', source: html }); this.emitFile({ type: 'asset', fileName: 'vi.html', source: vietnamese(html) });
  },
  configureServer({ middlewares }) { middlewares.use(voigau); },
  configurePreviewServer({ middlewares }) { middlewares.use(voigau); middlewares.use((req, _, next) => { if (req.url.split('?')[0] === '/') req.url = wantsVi(req.url) ? '/vi.html' : '/en.html'; next(); }); }, // what vercel.json does
});
