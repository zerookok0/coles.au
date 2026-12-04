/** Inspect the Woolworths pdDetails model (the real product payload). */
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const url = process.argv[2] || 'https://www.woolworths.com.au/shop/productdetails/901649/woolworths-10-pack-beef-sausages';
const res = await fetch(url, { headers: { 'User-Agent': UA } });
const html = await res.text();
const json = JSON.parse(html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)[1]);
const pp = json.props.pageProps;

const pd = pp.pdDetails || {};
console.log('pdDetails keys:', Object.keys(pd).join(', '));
console.log('pdSeo:', JSON.stringify(pp.pdSeo || {}).slice(0, 300));

const p = pd.Product || pd;
console.log('\n--- core ---');
for (const k of ['ProductId', 'Stockcode', 'Name', 'Brand', 'Description', 'PackageSize', 'CupString', 'Price', 'WasPrice', 'IsSpecial', 'IsAvailable', 'IsInStock', 'UrlFriendlyName']) {
  if (p[k] !== undefined) console.log(`  ${k}: ${JSON.stringify(p[k])}`);
}
if (pd.Price) console.log('  Price obj:', JSON.stringify(pd.Price));
if (p.Price) console.log('  p.Price obj:', JSON.stringify(p.Price));

console.log('\n--- unit ---');
console.log(JSON.stringify(p.Unit || pd.Unit || null));

console.log('\n--- images ---');
const imgs = [];
const scan = (o, path = '') => {
  if (!o || typeof o !== 'object') return;
  for (const [k, v] of Object.entries(o)) {
    if (typeof v === 'string' && /woolworths\.media|\.jpg|\.png|\.webp/i.test(v) && /image/i.test(k)) imgs.push({ path: `${path}.${k}`, v });
    else if (typeof v === 'string' && /cdn\d*\.woolworths\.media/i.test(v)) imgs.push({ path: `${path}.${k}`, v });
    else if (v && typeof v === 'object') scan(v, `${path}.${k}`);
  }
};
scan(pp);
imgs.slice(0, 14).forEach((i) => console.log(`  ${i.path} = ${i.v.slice(0, 130)}`));

console.log('\n--- attributes / details ---');
const attrs = p.AdditionalAttributes || pd.AdditionalAttributes || [];
attrs.slice(0, 16).forEach((a) => console.log(`  ${a.Name || a.name}: ${String(a.Value || a.value).slice(0, 90)}`));

if (p.NutritionalInformation) console.log('\n--- nutrition ---\n', JSON.stringify(p.NutritionalInformation).slice(0, 900));
if (p.Ingredients) console.log('\n--- ingredients ---\n', String(p.Ingredients).slice(0, 500));
if (p.CountryOfOrigin) console.log('\n--- origin ---', String(p.CountryOfOrigin).slice(0, 200));
