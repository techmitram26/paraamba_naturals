// Local preview of the Shopify theme homepage, rendered with liquidjs.
// Mocks just enough of Shopify (objects, filters, {% section %}, {% form %}, cart Ajax API)
// to develop the 3D story without uploading the theme. Products come from ../products.csv.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Liquid, Tag, Hash } from 'liquidjs';

const here = path.dirname(fileURLToPath(import.meta.url));
export const THEME = path.resolve(here, '../../shopify-theme');
const CSV = path.resolve(here, '../../products.csv');
const read = (p) => fs.readFileSync(p, 'utf8');

// ---------------------------------------------------------------- products
function parseCSV(text) {
  const rows = []; let row = []; let cell = ''; let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (c !== '\r') cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows;
  return body.filter((r) => r.length > 1).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}

const LOCAL_IMG = {
  'jaggery-tea-cardamom': 'jaggery-cardamom', 'jaggery-tea-ginger': 'jaggery-ginger', 'jaggery-tea-coffee': 'jaggery-coffee',
  'black-gold-elaichi-tea': 'black-gold-elaichi', 'classic-tea': 'classic-tea', 'super-gold-kadak-chai': 'super-gold-kadak',
  'sugar-tea-readymix-ginger': 'sugar-ginger', 'sugar-tea-readymix-masala': 'sugar-masala',
};

let _products;
export function products() {
  if (_products) return _products;
  const rows = fs.existsSync(CSV) ? parseCSV(read(CSV)) : [];
  const byHandle = new Map();
  let vid = 4100000000;
  for (const r of rows) {
    let p = byHandle.get(r.Handle);
    if (!p) {
      const REAL = { 'jaggery-tea-cardamom': ['jaggery-cardamom', 6], 'jaggery-tea-coffee': ['jaggery-coffee', 6], 'black-gold-elaichi-tea': ['black-gold-elaichi', 6], 'classic-tea': ['classic-tea', 9] };
      const real = REAL[r.Handle];
      const realImgs = real ? Array.from({ length: real[1] }, (_, k) => ({ src: `/products/drive/${real[0]}-${k + 1}.jpg`, alt: r.Title })) : null;
      const img = realImgs ? realImgs[1]?.src || realImgs[0].src : LOCAL_IMG[r.Handle] ? `/products/${LOCAL_IMG[r.Handle]}.jpg` : null;
      p = {
        id: 7000000000 + byHandle.size, handle: r.Handle, title: r.Title, type: r.Type, description: r['Body (HTML)'], tags: (r.Tags || '').split(/,\s*/),
        url: `/products/${r.Handle}`, featured_image: img ? { src: img, alt: r.Title } : null, images: realImgs || (img ? [{ src: img }] : []),
        variants: [], metafields: { paraamba: { pack: { value: null } } }, available: true,
      };
      byHandle.set(r.Handle, p);
    }
    if (r['Option1 Value'] || r['Variant Price']) {
      p.variants.push({ id: ++vid, title: r['Option1 Value'] || 'Default Title', price: Math.round(parseFloat(r['Variant Price'] || '0') * 100), available: true });
    }
  }
  _products = [...byHandle.values()].map((p) => {
    const prices = p.variants.map((v) => v.price);
    return {
      ...p,
      price: prices[0] ?? 0, price_min: Math.min(...prices), price_varies: new Set(prices).size > 1,
      selected_or_first_available_variant: p.variants[0], has_only_default_variant: p.variants.length < 2,
    };
  });
  return _products;
}

// ---------------------------------------------------------------- liquid engine
function schemaOf(file) {
  const m = read(file).match(/{%-?\s*schema\s*-?%}([\s\S]*?){%-?\s*endschema\s*-?%}/);
  return m ? JSON.parse(m[1]) : {};
}
function defaults(schema) {
  const o = {};
  (schema.settings || []).forEach((s) => { if ('id' in s) o[s.id] = s.default ?? (s.type === 'collection' || s.type === 'product' ? null : ''); });
  return o;
}

export function createEngine({ dev = true } = {}) {
  const locales = JSON.parse(read(path.join(THEME, 'locales/en.default.json')));
  const settingsData = JSON.parse(read(path.join(THEME, 'config/settings_data.json'))).current;
  const engine = new Liquid({ root: [path.join(THEME, 'snippets')], extname: '.liquid', strictVariables: false, jsTruthy: false });

  // filters
  engine.registerFilter('asset_url', (name) => {
    if (dev && name === 'paraamba-story.js') return '/src/main.js';
    if (dev && name === 'paraamba-product.js') return '/src/product.js';
    return `/theme-assets/${name}`;
  });
  engine.registerFilter('stylesheet_tag', (url) => (dev && /paraamba-(story|product)\.css$/.test(url) ? '' : `<link rel="stylesheet" href="${url}">`));
  engine.registerFilter('image_url', (img) => (img ? (typeof img === 'string' ? img : img.src) : ''));
  engine.registerFilter('money', (c) => '₹' + (Number(c || 0) / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 }));
  engine.registerFilter('money_without_trailing_zeros', (c) => '₹' + (Number(c || 0) / 100).toLocaleString('en-IN'));
  engine.registerFilter('t', (key) => key.split('.').reduce((o, k) => o?.[k], locales) ?? key);
  engine.registerFilter('handleize', (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''));
  engine.registerFilter('placeholder_svg_tag', () => '<svg viewBox="0 0 10 10" style="background:#EADFC9"></svg>');
  engine.registerFilter('video_tag', () => '');
  engine.registerFilter('payment_type_svg_tag', () => '');
  engine.registerFilter('default_errors', () => '');

  // {% schema %} → nothing
  engine.registerTag('schema', class extends Tag {
    constructor(tok, remain, liquid) {
      super(tok, remain, liquid);
      while (remain.length) { const t = remain.shift(); if (t.name === 'endschema') return; }
    }
    * render() {}
  });

  // {% form 'product', product, class: 'x' %}…{% endform %}
  engine.registerTag('form', class extends Tag {
    constructor(tok, remain, liquid) {
      super(tok, remain, liquid);
      const args = tok.args.split(',');
      this.kind = args[0].trim().replace(/['"]/g, '');
      this.hash = new Hash(args.slice(1).filter((x) => x.includes(':')).join(','));
      this.tpls = [];
      const stream = liquid.parser.parseStream(remain).on('tag:endform', () => stream.stop()).on('template', (t) => this.tpls.push(t)).on('end', () => { throw new Error('form not closed'); });
      stream.start();
    }
    * render(ctx, emitter) {
      const h = yield this.hash.render(ctx);
      const action = this.kind === 'product' ? '/cart/add' : this.kind === 'contact' || this.kind === 'customer' ? '/contact' : '/';
      emitter.write(`<form method="post" action="${action}" class="${h.class || ''}">`);
      ctx.push({ form: { errors: null, 'posted_successfully?': false } });
      yield this.liquid.renderer.renderTemplates(this.tpls, ctx, emitter);
      ctx.pop();
      emitter.write('</form>');
    }
  });

  // {% paginate collection.products by 24 %}…{% endpaginate %} → single page
  engine.registerTag('paginate', class extends Tag {
    constructor(tok, remain, liquid) {
      super(tok, remain, liquid);
      this.tpls = [];
      const stream = liquid.parser.parseStream(remain).on('tag:endpaginate', () => stream.stop()).on('template', (t) => this.tpls.push(t)).on('end', () => { throw new Error('paginate not closed'); });
      stream.start();
    }
    * render(ctx, emitter) {
      ctx.push({ paginate: { pages: 1, current_page: 1, parts: [] } });
      yield this.liquid.renderer.renderTemplates(this.tpls, ctx, emitter);
      ctx.pop();
    }
  });

  // {% section 'name' %} → sections/name.liquid with settings_data
  engine.registerTag('section', class extends Tag {
    constructor(tok, remain, liquid) { super(tok, remain, liquid); this.name = tok.args.trim().replace(/['"]/g, ''); }
    * render(ctx, emitter) {
      const html = yield renderSection(engine, this.name, settingsData.sections?.[this.name] || {}, ctx.getAll());
      emitter.write(html);
    }
  });

  return { engine, settingsData };
}

async function renderSection(engine, type, data, scope, id = type) {
  const file = path.join(THEME, 'sections', `${type}.liquid`);
  const schema = schemaOf(file);
  const blockDefaults = Object.fromEntries((schema.blocks || []).map((b) => [b.type, defaults(b)]));
  let blocks;
  if (data.block_order) {
    blocks = data.block_order.map((bid) => ({ id: bid, type: data.blocks[bid].type, settings: { ...blockDefaults[data.blocks[bid].type], ...data.blocks[bid].settings }, shopify_attributes: '' }));
  } else {
    blocks = (schema.presets?.[0]?.blocks || []).map((b, i) => ({ id: `b${i}`, type: b.type, settings: { ...blockDefaults[b.type], ...b.settings }, shopify_attributes: '' }));
  }
  const section = { id, settings: { ...defaults(schema), ...(data.settings || {}) }, blocks };
  return engine.parseAndRender(read(file), { ...scope, section });
}

export async function renderIndex(opts = {}) { return renderPage('index', opts); }

// Shopify's `collections` is both a handle map (collections.all) and a loop-able list
function listOf(list) {
  const o = Object.fromEntries(list.map((c) => [c.handle, c]));
  Object.defineProperty(o, Symbol.iterator, { value: function* () { yield* list; } });
  return o;
}

export async function renderPage(templateName, { dev = true, cartCount = 0, handle, collectionHandle } = {}) {
  const { engine, settingsData } = createEngine({ dev });
  const all = products();
  const allByHandle = Object.fromEntries(all.map((p) => [p.handle, p]));
  const scope = {
    shop: { name: 'Paraamba Naturals', money_format: '₹{{amount}}', enabled_payment_types: [] },
    request: { locale: { iso_code: 'en' }, design_mode: false },
    routes: { root_url: '/', cart_url: '/cart', cart_add_url: '/cart/add', cart_change_url: '/cart/change', all_products_collection_url: '/collections/all', collections_url: '/collections' },
    settings: settingsData,
    cart: { item_count: cartCount, items: [], total_price: 0 },
    linklists: {},
    collections: listOf(
      [
        { title: 'All teas', handle: 'all', url: '/collections/all', products: all, products_count: all.length },
        { title: 'Jaggery teas', handle: 'jaggery-teas', url: '/collections/jaggery-teas', products: all.filter((p) => /jaggery/.test(p.handle)), products_count: all.filter((p) => /jaggery/.test(p.handle)).length },
        { title: 'Kadak blends', handle: 'kadak', url: '/collections/kadak', products: all.filter((p) => /classic|gold/.test(p.handle)), products_count: all.filter((p) => /classic|gold/.test(p.handle)).length },
      ],
    ),
    collection: collectionHandle ? (collectionHandle === 'all'
      ? { title: 'All teas', handle: 'all', description: '', products: all, products_count: all.length }
      : { title: collectionHandle.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()), handle: collectionHandle, description: '', products: all.filter((p) => p.handle.includes(collectionHandle.split('-')[0])), products_count: 0 }) : undefined,
    all_products: allByHandle,
    template: { name: templateName.split('.')[0], suffix: templateName.split('.')[1] },
    product: handle ? allByHandle[handle] : undefined,
    page: { title: 'Contact', content: '' },
    page_title: 'Paraamba Naturals', canonical_url: 'http://localhost/',
    content_for_header: '',
  };
  const index = JSON.parse(read(path.join(THEME, `templates/${templateName}.json`)));
  let content = '';
  for (const key of index.order) {
    const s = index.sections[key];
    if (s.disabled) continue;
    content += await renderSection(engine, s.type, s, scope, key);
  }
  return engine.parseAndRender(read(path.join(THEME, 'layout/theme.liquid')), { ...scope, content_for_layout: content });
}

// ---------------------------------------------------------------- mock cart (Ajax API)
const cart = { items: [] };
function cartJSON() {
  const item_count = cart.items.reduce((s, i) => s + i.quantity, 0);
  const total_price = cart.items.reduce((s, i) => s + i.final_line_price, 0);
  return { token: 'preview', item_count, total_price, items: cart.items };
}
export function cartMiddleware(req, res, next) {
  const url = req.url.split('?')[0];
  const send = (o, code = 200) => { res.statusCode = code; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(o)); };
  if (url === '/cart.js') return send(cartJSON());
  if ((url === '/cart/add.js' || url === '/cart/change.js') && req.method === 'POST') {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      const data = JSON.parse(body || '{}');
      if (url === '/cart/add.js') {
        for (const it of data.items || []) {
          const p = products().find((x) => x.variants.some((v) => v.id === Number(it.id)));
          if (!p) return send({ status: 422, description: 'Variant not found' }, 422);
          const v = p.variants.find((x) => x.id === Number(it.id));
          const line = cart.items.find((l) => l.variant_id === v.id);
          if (line) { line.quantity += it.quantity; line.final_line_price = line.quantity * v.price; }
          else cart.items.push({ key: `${v.id}:preview`, id: v.id, variant_id: v.id, quantity: it.quantity, final_price: v.price, final_line_price: v.price * it.quantity, product_title: p.title, variant_title: v.title, title: p.title, image: p.featured_image?.src });
        }
        return send({ items: data.items });
      }
      const line = cart.items.find((l) => l.key === data.id);
      if (line) {
        if (data.quantity <= 0) cart.items.splice(cart.items.indexOf(line), 1);
        else { line.quantity = data.quantity; line.final_line_price = line.final_price * data.quantity; }
      }
      send(cartJSON());
    });
    return;
  }
  next();
}

// CLI: node scripts/theme-preview.mjs [--built] → preview/index.html
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const built = process.argv.includes('--built');
  const html = await renderIndex({ dev: !built });
  fs.mkdirSync(path.resolve(here, '../preview'), { recursive: true });
  fs.writeFileSync(path.resolve(here, '../preview/index.html'), html);
  console.log(`preview/index.html written (${built ? 'built assets' : 'dev source'})`);
}
