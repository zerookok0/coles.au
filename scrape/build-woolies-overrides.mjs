/**
 * Build override entries for the nine Woolworths products and merge them into
 * scrape/raw/overrides.json (after the ten existing Super Specials).
 *
 * Rules applied:
 *   • every entry is priced at 60% of its regular price (the band's 六折 rule);
 *     regular price = the higher of the site price and the "was" price
 *   • "Woolworths" never appears: house-brand items become Coles products,
 *     third-party items keep their own brand and any Woolworths token is stripped
 *   • house-brand pack shots use the Coles-patched art; third-party shots are
 *     copied as-is (they carry no competitor branding)
 *   • real nutrition, allergen and dietary data is carried through so the
 *     product page shows the true label information
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SRC = path.join(ROOT, 'scrape', 'raw');
const IMG_SRC = path.join(SRC, 'woolies-img');
const IMG_DST = path.join(ROOT, 'public', 'img', 'products');
const OVERRIDES = path.join(SRC, 'overrides.json');

fs.mkdirSync(IMG_DST, { recursive: true });

const harvested = JSON.parse(fs.readFileSync(path.join(SRC, 'woolies.json'), 'utf8'));
const byCode = new Map(harvested.map((p) => [p.stockcode, p]));

/* --------------------------------------------------------------- placement */
// stockcode -> [department, shelf]  (all names already exist in our taxonomy)
const PLACEMENT = {
  544761: ['Deli & Chilled', 'Deli Meats'],
  381344: ['Deli & Chilled', 'Deli Meats'],
  '901649': ['Meat & Seafood', 'BBQ Sausages & Burgers'],
  '84993': ['Meat & Seafood', 'Beef & Veal'],
  '6070026': ['Meat & Seafood', 'Seafood'],
  '907241': ['Meat & Seafood', 'BBQ Sausages & Burgers'],
  '157054': ['Meat & Seafood', 'Seafood'],
  '771258': ['Drinks', 'Cold Drinks'],
  '331963': ['Dairy & Eggs', 'Yoghurt']
};

// stockcode -> the art we ship (house-brand shots were logo-patched)
const ART = {
  544761: '544761-primo-ham.jpg',
  381344: '381344-dorsogna-sticks.jpg',
  '901649': '901649-10pack-beef-sausages.jpg',
  '84993': '084993-20pack-beef-veg-meatballs.jpg',
  '6070026': '6070026-prawns.jpg',
  '907241': '907241-12pack-honey-soy-kebabs.jpg',
  '157054': '157054-4pack-salmon-portions.jpg',
  '771258': '771258-rokeby-smoothie.jpg',
  '331963': '331963-jalna-yoghurt.jpg'
};

/**
 * Every gallery image we ship, in order (front shot first).
 *
 * Woolworths exposes 22 shots across these nine products and all 22 were
 * downloaded. Four are unusable and are deliberately left out:
 *   901649_2 / 907241_2 / 157054_2  back labels printed "Packed for Woolworths",
 *                                   "1 Woolworths Way" and the competitor URL
 *   544761_1                        byte-identical duplicate of 544761.jpg
 * The remaining 18 carry no competitor branding (verified by eye, one by one),
 * so they all go into the product gallery.
 */
const GALLERY = {
  544761: ['544761.jpg', '544761_2.jpg', '544761_7.jpg'],
  381344: ['381344.jpg'],
  '901649': ['901649.jpg'],
  '84993': ['084993.jpg'],
  '6070026': ['6070026.jpg', '6070026_1.jpg', '6070026_2.jpg'],
  '907241': ['907241.jpg'],
  '157054': ['157054.jpg'],
  '771258': ['771258.jpg', '771258_2.jpg', '771258_3.jpg', '771258_4.jpg'],
  '331963': ['331963.jpg', '331963_3.jpg', '331963_4.jpg']
};

// source image in woolies-img/ for the third-party shots (already clean)
const CLEAN_SOURCE = {
  544761: '544761.jpg',
  381344: '381344.jpg',
  '6070026': '6070026.jpg',
  '771258': '771258.jpg',
  '331963': '331963.jpg'
};

// house-brand items are renamed as Coles products; third-party keep their brand
const RENAME = {
  '901649': { brand: 'Coles', name: 'Coles 10 Pack Beef Sausages' },
  '84993': { brand: 'Coles', name: 'Coles 20 Pack Beef & Vegetable Meatballs' },
  '907241': { brand: 'Coles', name: 'Coles 12 Pack Honey Soy Chicken Kebabs' },
  '157054': { brand: 'Coles', name: 'Coles 4 Pack Salmon Portions Skin On' }
};

// per-product unit price at the new 60% price (size comes from the harvest)
const UNIT = {
  544761: '$2.37 per 100g',
  381344: '$19.20 per 1kg',
  '901649': '$0.71 per 100g',
  '84993': '$1.20 per 100g',
  '6070026': '$2.88 per 100g',
  '907241': '$0.96 per 100g',
  '157054': '$2.87 per 100g',
  '771258': '$0.71 per 100mL',
  '331963': '$0.54 per 100g'
};

// sizes: keep the pack size, except the per-kg deli line
const SIZE = { 381344: 'per kg' };

// country-of-origin notes read off the pack backs we harvested
const ORIGIN = {
  '901649': 'Made in Australia from at least 91% Australian ingredients',
  '84993': 'Made in Australia from at least 91% Australian ingredients',
  '907241': 'Made in Australia from at least 95% Australian ingredients',
  '157054': 'Tasmanian grown salmon, packed in Australia',
  381344: 'Made in Australia',
  544761: 'Made in Australia',
  '331963': 'Made in Australia'
};

const strip = (s) => String(s || '').replace(/Woolworths\s*/gi, '').replace(/Woolies?\s*/gi, '').replace(/\s{2,}/g, ' ').trim();

/* ------------------------------------------------------------------ helpers */
function cents(v) {
  return Math.round(Number(v) * 100);
}

function nutritionRows(p) {
  return p.nutrition
    .filter((n) => n.name && n.per100)
    .map((n) => ({ key: n.name, value: String(n.per100) }));
}

function detailSections(p, code) {
  const lines = [];
  const desc = strip(p.description) || strip(p.name);
  if (desc) lines.push(desc + '.');
  if (p.smallDescription && strip(p.smallDescription) !== desc) lines.push(strip(p.smallDescription) + '.');
  // deliberately no source-category line: that taxonomy is theirs, is sometimes
  // wrong (they file the protein smoothie under "carpet & floor cleaner"), and
  // our own breadcrumb already shows the correct shelf.

  if (p.dietary) lines.push(`Dietary: ${strip(p.dietary)}.`);
  if (p.healthStar) lines.push(`Health Star Rating: ${p.healthStar} out of 5.`);
  if (ORIGIN[code]) lines.push(ORIGIN[code] + '.');
  lines.push('Available for same-day delivery or free Click & Collect.');
  return lines;
}

function ingredientsText(p, code) {
  const bits = [];
  if (p.allergy && strip(p.allergy)) bits.push(`Allergens: ${strip(p.allergy)}.`);
  if (p.dietary && strip(p.dietary)) bits.push(`Dietary: ${strip(p.dietary)}.`);
  if (p.healthStar) bits.push(`Health Star Rating: ${p.healthStar} out of 5.`);
  if (ORIGIN[code]) bits.push(`Country of origin: ${ORIGIN[code]}.`);
  bits.push('Always check the pack label before use, as ingredients and allergen statements can change.');
  return bits.join(' ');
}

/* --------------------------------------------------------------------- build */
const entries = [];

for (const code of Object.keys(PLACEMENT)) {
  const p = byCode.get(code);
  if (!p) {
    console.log(`[warn] ${code} not in the harvest`);
    continue;
  }

  const art = ART[code];
  const houseBrand = !!RENAME[code];

  // assemble the gallery: patched front shot for house brands, otherwise every
  // clean shot the source exposes (front first, extras labelled -2, -3, ...)
  const gallery = [];
  if (houseBrand) {
    gallery.push(`/img/products/${art}`);
  } else {
    const files = GALLERY[code] || [];
    files.forEach((file, i) => {
      const from = path.join(IMG_SRC, file);
      if (!fs.existsSync(from)) return;
      const outName = i === 0 ? art : `${code}-${i + 1}.jpg`;
      fs.copyFileSync(from, path.join(IMG_DST, outName));
      gallery.push(`/img/products/${outName}`);
    });
  }
  const image = gallery[0] || `/img/products/${art}`;

  const rename = RENAME[code];
  const brand = rename ? rename.brand : p.brand;
  const name = rename ? rename.name : strip(p.name);
  const size = SIZE[code] || p.packageSize;

  const regular = Math.max(Number(p.price) || 0, Number(p.wasPrice) || 0);
  const price = cents(regular * 0.6);
  const was = cents(regular);

  const [dept, cat] = PLACEMENT[code];

  entries.push({
    id: `w${code}`,
    brand,
    name,
    size,
    price,
    was,
    unit: UNIT[code],
    badge: 'Super Special',
    superSpecial: true,
    image,
    images: gallery.length ? gallery : [image],
    dept,
    cat,
    description: detailSections(p, code),
    ingredients: ingredientsText(p, code),
    nutrition: nutritionRows(p)
  });

  console.log(
    `[ok] w${code} ${brand} ${name} | ${size} | ${(price / 100).toFixed(2)} / ${(was / 100).toFixed(2)} (${((price / was) * 10).toFixed(2)}折) | ${dept} > ${cat}`
  );
}

const file = JSON.parse(fs.readFileSync(OVERRIDES, 'utf8'));
const existing = new Set(file.products.map((x) => String(x.id)));
file.products.push(...entries.filter((e) => !existing.has(e.id)));
fs.writeFileSync(OVERRIDES, JSON.stringify(file, null, 2));

console.log(`\noverrides.json now holds ${file.products.length} products (${entries.length} added)`);
