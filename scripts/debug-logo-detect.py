"""
Debug: find the Woolworths logo tile by sampling the expected region and
reporting colour/shape stats, so thresholds can be set from real pixels.
"""
import os
from PIL import Image
from collections import Counter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "scrape", "raw", "woolies-img")

# approx logo locations seen visually (x0,y0,x1,y1) in a 1200x1200 frame
GUESS = {
    "901649.jpg": (430, 425, 555, 545),
    "084993.jpg": (105, 250, 200, 345),
    "907241.jpg": (780, 250, 880, 350),
    "157054.jpg": (200, 330, 300, 430),
}

for name, box in GUESS.items():
    path = os.path.join(SRC, name)
    if not os.path.exists(path):
        print(f"{name}: missing")
        continue
    img = Image.open(path).convert("RGB")
    region = img.crop(box)
    w, h = region.size
    px = region.load()

    greens = 0
    colors = Counter()
    for y in range(h):
        for x in range(w):
            r, g, b = px[x, y]
            colors[(r // 16 * 16, g // 16 * 16, b // 16 * 16)] += 1
            if g > 90 and g - r > 25 and g - b > 25:
                greens += 1

    total = w * h
    print(f"\n{name} guess={box} size={w}x{h}")
    print(f"  green-ish pixels: {greens} ({greens/total*100:.1f}%)")
    print("  top colours:", colors.most_common(5))
