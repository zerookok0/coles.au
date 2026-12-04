/**
 * Harvest the nine Woolworths products:
 *   scrape/raw/woolies.json      structured data (details, nutrition, images)
 *   scrape/raw/woolies-img/*.jpg downloaded product photography
 */
import fs from 'node:fs';
import path from 'node:path';

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const OUT = path.join(process.cwd(), 'scrape', 'raw');
const IMG = path.join(OUT, 'woolies-img');
fs.mkdirSync(IMG, { recursive: true });

const URLS = [
  'https://www.woolworths.com.au/shop/productdetails/544761/primo-champagne-leg-ham-sliced',
  'https://www.woolworths.com.au/shop/productdetails/381344/d-orsogna-tasty-sticks-mild-from-the-deli',
  'https://www.woolworths.com.au/shop/productdetails/901649/woolworths-10-pack-beef-sausages',
  'https://www.woolworths.com.au/shop/productdetails/84993/woolworths-20-pack-beef-vegetable-meatballs',
  'https://www.woolworths.com.au/shop/productdetails/6070026/just-caught-raw-prawns-tail-off-medium',
  'https://www.woolworths.com.au/shop/productdetails/907241/woolworths-12-pack-honey-soy-chicken-kebabs',
  'https://www.woolworths.com.au/shop/productdetails/157054/woolworths-4-pack-salmon-portions-skin-on',
  'https://www.woolworths.com.au/shop/productdetails/771258/rokeby-protein-smoothie-dutch-chocolate',
  'https://www.woolworths.com.au/shop/productdetails/331963/jalna-pot-set-greek-style-natural-yoghurt'
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function text(url, ms = 45000) {
  for (let i = 0; i < 3; i++) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), ms);
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'text/html' }, signal: ctrl.signal });
      if (res.status === 200) return await res.text();
      await sleep(1200 * (i + 1));
    } catch (e) {
      await sleep(1200 * (i + 1));
    } finally {
      clearTimeout(t);
    }
  }
  return '';
}

const num = (v) => (typeof v === 'number' && isFinite(v) ? v : null);

const products = [];

for (const url of URLS) {
  const html = await text(url);
  if (!html) {
    console.log(`[warn] could not load ${url}`);
    continue;
  }
  const json = JSON.parse(html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)[1]);
  const pp = json.props.pageProps;
  const pd = pp.pdDetails || {};
  const p = pd.Product || {};
  const attrs = pd.AdditionalAttributes || {};

  const images = (p.DetailsImagePaths && p.DetailsImagePaths.length ? p.DetailsImagePaths : []).slice(0, 4);
  const local = [];

  for (const remote of images) {
    const file = remote.split('/').pop().split('?')[0];
    const dest = path.join(IMG, file);
    if (!fs.existsSync(dest) || fs.statSync(dest).size < 2000) {
      try {
        const res = await fetch(remote, { headers: { 'User-Agent': UA } });
        if (res.ok) fs.writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
      } catch (e) {}
      await sleep(150);
    }
    if (fs.existsSync(dest)) local.push({ remote, file, bytes: fs.statSync(dest).size });
  }

  const nutrition = (pd.NutritionalInformation || []).map((n) => ({
    name: n.Name,
    perServing: n.Values && n.Values['Quantity Per Serving'],
    per100: n.Values && n.Values['Quantity Per 100g / 100mL'],
    servingSize: n.ServingSize,
    servingsPerPack: n.ServingsPerPack
  }));

  products.push({
    stockcode: String(p.Stockcode || ''),
    name: p.Name || '',
    displayName: p.DisplayName || '',
    brand: p.Brand || '',
    packageSize: p.PackageSize || '',
    cupString: p.CupString || '',
    price: num(p.Price),
    wasPrice: num(p.WasPrice),
    isOnSpecial: !!p.IsOnSpecial,
    isHalfPrice: !!p.IsHalfPrice,
    unit: p.Unit || '',
    urlFriendlyName: p.UrlFriendlyName || '',
    barcode: p.Barcode || '',
    isInStock: !!p.IsInStock,
    rating: p.Rating || null,
    description: (p.FullDescription || p.RichDescription || p.Description || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
    smallDescription: (p.SmallFormatDescription || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
    category: pd.PrimaryCategory || null,
    department: attrs.piesproductdepartmentsjson || attrs.PiesProductDepartmentsjson || '',
    subCategories: attrs.piessubcategorynamesjson || '',
    dietary: attrs.lifestyleanddietarystatement || '',
    allergy: attrs.allergystatement || '',
    healthStar: attrs.healthstarrating || '',
    countryOfOrigin: attrs.countryoforigin || '',
    images: local,
    nutrition,
    sourceUrl: url
  });

  console.log(`[ok] ${p.Stockcode} ${String(p.Name).slice(0, 46)} | $${p.Price} was $${p.WasPrice} | ${local.length} image(s)`);
  await sleep(400);
}

fs.writeFileSync(path.join(OUT, 'woolies.json'), JSON.stringify(products, null, 1));
console.log(`\n[harvest] ${products.length} products · ${products.reduce((n, p) => n + p.images.length, 0)} images`);
