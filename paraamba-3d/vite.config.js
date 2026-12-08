import { defineConfig } from 'vite';
import fs from 'node:fs';
import path from 'node:path';
import { renderPage, cartMiddleware, THEME } from './scripts/theme-preview.mjs';

// `npm run dev`   → local preview of the Shopify homepage (Liquid rendered with liquidjs + mock cart)
// `npm run build` → shopify-theme/assets/paraamba-story.js + paraamba-story.css
export default defineConfig(({ mode }) => {
  const entry = mode === 'product' ? 'product' : 'story'; // `vite build --mode product` → product page bundle
  return {
  publicDir: '../images', // preview serves ../images/products/... (real pack photos)
  plugins: [
    {
      name: 'paraamba-theme-preview',
      apply: 'serve',
      configureServer(server) {
        server.middlewares.use(cartMiddleware);
        // theme assets (theme.css, theme.js, built story bundle when previewing --built)
        server.middlewares.use('/theme-assets', (req, res, next) => {
          const file = path.join(THEME, 'assets', decodeURIComponent(req.url.split('?')[0]));
          if (!fs.existsSync(file)) return next();
          const types = { '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg' };
          res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream');
          fs.createReadStream(file).pipe(res);
        });
        server.middlewares.use(async (req, res, next) => {
          const url = req.url.split('?')[0];
          let tpl = null, handle;
          if (url === '/' || url === '/index.html') tpl = 'index';
          else if (/^\/products\/[^/.]+$/.test(url)) { tpl = 'product'; handle = url.split('/')[2]; }
          else if (url === '/pages/contact') tpl = 'page.contact';
          else if (url === '/collections') tpl = 'list-collections';
          else if (/^\/collections\/[^/.]+$/.test(url)) { tpl = 'collection'; handle = url.split('/')[2]; }
          if (!tpl) return next();
          try {
            const built = new URL(req.url, 'http://x').searchParams.has('built');
            let html = await renderPage(tpl, { dev: !built, handle: tpl === 'product' ? handle : undefined, collectionHandle: tpl === 'collection' ? handle : undefined });
            if (!built) html = await server.transformIndexHtml(req.url, html);
            res.setHeader('Content-Type', 'text/html');
            res.end(html);
          } catch (e) {
            res.statusCode = 500;
            res.end(`<pre>${String(e.stack || e).replace(/</g, '&lt;')}</pre>`);
          }
        });
      },
    },
  ],
  build: {
    target: 'es2022',
    outDir: '../shopify-theme/assets',
    emptyOutDir: false,
    copyPublicDir: false,
    cssCodeSplit: false,
    chunkSizeWarningLimit: 1200,
    modulePreload: false,
    rollupOptions: {
      input: entry === 'product' ? 'src/product.js' : 'src/main.js',
      output: {
        format: 'es',
        entryFileNames: `paraamba-${entry}.js`,
        assetFileNames: `paraamba-${entry}[extname]`,
        inlineDynamicImports: true,
      },
    },
  },
};
});
