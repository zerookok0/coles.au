/** Probe: can we read Woolworths product pages from this network? */
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const URLS = [
  'https://www.woolworths.com.au/shop/productdetails/544761/primo-champagne-leg-ham-sliced',
  'https://www.woolworths.com.au/shop/productdetails/901649/woolworths-10-pack-beef-sausages'
];

async function get(url, ms = 30000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'text/html' }, signal: ctrl.signal });
    const text = await res.text();
    return { status: res.status, text };
  } catch (e) {
    return { status: 0, text: '', err: e.message };
  } finally {
    clearTimeout(t);
  }
}

for (const u of URLS) {
  const r = await get(u);
  const challenged = /Incapsula|_Incapsula_Resource|Access Denied|Pardon Our Interruption|px-captcha/i.test(r.text);
  const hasNextData = /__NEXT_DATA__|window\.__INITIAL_STATE__|productDetails/i.test(r.text);
  console.log(`${u.split('/productdetails/')[1]}`);
  console.log(`   status=${r.status} len=${r.text.length} blocked=${challenged} dataTokens=${hasNextData}${r.err ? ' err=' + r.err : ''}`);
  if (!challenged && r.text.length > 5000) {
    const img = [...r.text.matchAll(/https:\/\/cdn[^"']*\.(?:jpg|png|jpeg|webp)/gi)].map((m) => m[0]);
    console.log(`   images found: ${img.length}`);
    console.log(`   first: ${(img[0] || '').slice(0, 120)}`);
  } else {
    console.log(`   head: ${r.text.slice(0, 160).replace(/\s+/g, ' ')}`);
  }
}
