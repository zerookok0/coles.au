/** Inspect image paths + attributes for one Woolworths product. */
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const url = process.argv[2] || 'https://www.woolworths.com.au/shop/productdetails/901649/woolworths-10-pack-beef-sausages';
const html = await (await fetch(url, { headers: { 'User-Agent': UA } })).text();
const pp = JSON.parse(html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)[1]).props.pageProps;
const pd = pp.pdDetails;

console.log('DetailsImagePaths:', JSON.stringify(pd.DetailsImagePaths, null, 1));
console.log('\nAdditionalAttributes type:', Array.isArray(pd.AdditionalAttributes) ? 'array' : typeof pd.AdditionalAttributes);
console.log(JSON.stringify(pd.AdditionalAttributes, null, 1).slice(0, 1500));
console.log('\nPrimaryCategory:', JSON.stringify(pd.PrimaryCategory));
console.log('\nNutrition keys:', Object.keys(pd.Nutrition || {}).join(', '));
console.log('NutritionalInformation sample:', JSON.stringify(pd.NutritionalInformation).slice(0, 600));
console.log('\nCountryOfOriginLabel:', String(pd.CountryOfOriginLabel).slice(0, 300));
console.log('\nProduct keys:', Object.keys(pd.Product).join(', '));
console.log('\nProduct extra:', JSON.stringify({
  IsOnSpecial: pd.Product.IsOnSpecial,
  SpecialType: pd.Product.SpecialType,
  SavingsAmount: pd.Product.SavingsAmount,
  Promotions: pd.Product.Promotions,
  Keywords: pd.Product.Keywords,
  Composition: pd.Product.Composition
}, null, 1).slice(0, 900));
