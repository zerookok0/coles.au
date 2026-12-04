/** Inspect the Woolworths product page data model. */
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const url = 'https://www.woolworths.com.au/shop/productdetails/901649/woolworths-10-pack-beef-sausages';
const res = await fetch(url, { headers: { 'User-Agent': UA } });
const html = await res.text();

const m = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
if (!m) {
  console.log('no __NEXT_DATA__; looking for other state blobs');
  const keys = [...html.matchAll(/window\.(__INITIAL_STATE__|__PRELOADED_STATE__|__APOLLO_STATE__)/g)].map((x) => x[1]);
  console.log('blobs:', keys);
  process.exit(1);
}

const json = JSON.parse(m[1]);
console.log('page:', json.page, 'buildId:', json.buildId);
const pp = json.props && json.props.pageProps ? json.props.pageProps : {};
console.log('pageProps keys:', Object.keys(pp));

const pd = pp.productDetails || (pp.initialState && pp.initialState.productDetails) || null;
if (pd) {
  console.log('\nproductDetails keys:', Object.keys(pd));
  const pick = (o, ks) => ks.reduce((a, k) => (o && o[k] !== undefined ? ((a[k] = o[k]), a) : a), {});
  console.log('\nname/brand/size/price:');
  console.log(JSON.stringify(pick(pd, ['Name', 'Brand', 'Description', 'PackageSize', 'CupString', 'Price', 'WasPrice', 'IsSpecial', 'IsNew', 'InStock', 'ProductId', 'Stockcode', 'UrlFriendlyName']), null, 1));
  console.log('\nUnit:', JSON.stringify(pd.Unit || pd.unit || null));
  console.log('\nimages:');
  console.log(JSON.stringify((pd.DetailsImageUrls || pd.Images || []).slice(0, 6), null, 1));
  console.log('\nAdditionalAttributes sample:');
  console.log(JSON.stringify((pd.AdditionalAttributes || []).slice(0, 12), null, 1));

  const nut = pd.NutritionalInformation;
  if (nut) console.log('\nNutritionalInformation sample:', JSON.stringify(nut).slice(0, 700));
  if (pd.Ingredients) console.log('\nIngredients:', String(pd.Ingredients).slice(0, 300));
}
