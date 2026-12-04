"""
Replace the Woolworths logo tile with a Coles tile on the house-brand pack shots.

Woolworths' own-brand mark is a solid dark-green rounded square with a white
apple. Detection is two-stage so it cannot be fooled by other green artwork
(the health-star badge, herb sprigs, the green label band):

  1. a per-image region of interest around the label's logo slot
  2. inside that ROI, the exact bounding box of the logo-green pixels

The box is then painted over with a Coles-red rounded tile carrying the white
"coles" wordmark, at the same position and size, so the pack reads as a Coles
product. A before/after crop is written to scrape/shots for eyeball verification.

Usage: python scripts/patch-packshots.py
"""
import os
import sys
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "scrape", "raw", "woolies-img")
OUT = os.path.join(ROOT, "public", "img", "products")
SHOTS = os.path.join(ROOT, "scrape", "shots")

# source file -> (region of interest around the logo slot, output name)
TARGETS = {
    "901649.jpg": ((418, 412, 568, 562), "901649-10pack-beef-sausages"),
    "084993.jpg": ((98, 242, 208, 352), "084993-20pack-beef-veg-meatballs"),
    "907241.jpg": ((772, 242, 882, 352), "907241-12pack-honey-soy-kebabs"),
    "157054.jpg": ((196, 326, 304, 434), "157054-4pack-salmon-portions"),
}

COLES_RED = (224, 26, 34)
WHITE = (255, 255, 255)

FONTS = [
    r"C:\Windows\Fonts\trebucbd.ttf",
    r"C:\Windows\Fonts\arialbd.ttf",
    r"C:\Windows\Fonts\segoeuib.ttf",
]


def load_font(size):
    for path in FONTS:
        if os.path.exists(path):
            try:
                return ImageFont.truetype(path, size)
            except Exception:
                continue
    return ImageFont.load_default()


def is_logo_green(r, g, b):
    # sampled from the source art: around (0..48, 96..112, 48..64)
    return g >= 85 and (g - r) >= 45 and (g - b) >= 20 and r <= 90 and b <= 120


def green_bbox(img, roi, draw_debug=None):
    x0, y0, x1, y1 = roi
    crop = img.crop(roi)
    w, h = crop.size
    px = crop.load()
    minx = miny = 10 ** 9
    maxx = maxy = -1
    for y in range(h):
        for x in range(w):
            r, g, b = px[x, y]
            if is_logo_green(r, g, b):
                if x < minx: minx = x
                if x > maxx: maxx = x
                if y < miny: miny = y
                if y > maxy: maxy = y
    if maxx < 0:
        return None
    if draw_debug is not None:
        draw_debug.rectangle([x0 + minx, y0 + miny, x0 + maxx, y0 + maxy], outline=(255, 0, 255))
    return (x0 + minx, y0 + miny, x0 + maxx, y0 + maxy)


def fit_font(draw, text, max_w, max_h):
    """Largest font size whose rendered wordmark fits inside the tile."""
    size = max(8, int(max_h * 0.7))
    for size in range(size, 7, -1):
        font = load_font(size)
        tb = draw.textbbox((0, 0), text, font=font)
        if (tb[2] - tb[0]) <= max_w and (tb[3] - tb[1]) <= max_h:
            return font
    return load_font(8)


def paint(img, box):
    x0, y0, x1, y1 = box
    bw, bh = x1 - x0 + 1, y1 - y0 + 1
    cx, cy = (x0 + x1) / 2.0, (y0 + y1) / 2.0

    # a square tile centred on the detected box, padded enough that no green
    # sliver survives when the detection clipped one axis
    base = max(bw, bh)
    pad = max(4, int(base * 0.10))
    half = (base + 2 * pad) / 2.0
    rect = [cx - half, cy - half, cx + half, cy + half]

    draw = ImageDraw.Draw(img)
    draw.rounded_rectangle(rect, radius=max(4, int(base * 0.16)), fill=COLES_RED)

    inner_w = int((base + 2 * pad) * 0.80)
    inner_h = int((base + 2 * pad) * 0.42)
    text = "coles"
    font = fit_font(draw, text, inner_w, inner_h)
    tb = draw.textbbox((0, 0), text, font=font)
    tw, th = tb[2] - tb[0], tb[3] - tb[1]
    draw.text((cx - tw / 2.0 - tb[0], cy - th / 2.0 - tb[1]), text, font=font, fill=WHITE)
    return rect


def main():
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(SHOTS, exist_ok=True)
    patched = 0

    for name, (roi, out_name) in sorted(TARGETS.items()):
        path = os.path.join(SRC, name)
        if not os.path.exists(path):
            print(f"[warn] {name}: missing")
            continue
        img = Image.open(path).convert("RGB")

        marked = img.copy()
        box = green_bbox(img, roi, ImageDraw.Draw(marked))
        if box is None:
            print(f"[warn] {name}: no logo-green pixels inside ROI {roi}")
            continue

        # before/after evidence crops
        pad = 90
        c0 = (max(0, roi[0] - pad), max(0, roi[1] - pad), min(img.width, roi[2] + pad), min(img.height, roi[3] + pad))
        marked.crop(c0).save(os.path.join(SHOTS, f"logo-before-{name}"))

        rect = paint(img, box)
        img.crop(c0).save(os.path.join(SHOTS, f"logo-after-{name}"))

        dest = os.path.join(OUT, out_name + ".jpg")
        img.save(dest, "JPEG", quality=90, optimize=True)
        print(f"[ok] {name}: box={box} tile={[round(v) for v in rect]} -> {os.path.basename(dest)} ({os.path.getsize(dest)} bytes)")
        patched += 1

    print(f"\npatched {patched} pack shot(s); crops in scrape/shots/logo-before|after-*.jpg")
    return 0 if patched else 1


if __name__ == "__main__":
    sys.exit(main())
