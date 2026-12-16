from PIL import Image, ImageDraw, ImageFont
import os

OUT = os.path.join(os.path.dirname(__file__), "..", "icons")
os.makedirs(OUT, exist_ok=True)

BG1 = (15, 23, 42)      # slate-900
BG2 = (30, 64, 175)     # blue-800
ACCENT = (45, 212, 191) # teal-400

def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))

def make_base(size):
    img = Image.new("RGB", (size, size))
    px = img.load()
    for y in range(size):
        t = y / size
        c = lerp(BG1, BG2, t)
        for x in range(size):
            px[x, y] = c
    return img

def rounded_mask(size, radius_ratio=0.22):
    mask = Image.new("L", (size, size), 0)
    d = ImageDraw.Draw(mask)
    r = int(size * radius_ratio)
    d.rounded_rectangle([0, 0, size - 1, size - 1], radius=r, fill=255)
    return mask

def draw_glyph(img, size, scale=1.0):
    d = ImageDraw.Draw(img)
    cx, cy = size / 2, size / 2
    s = size * 0.5 * scale

    # Stylized "T" (document/text) stroke
    bar_w = s * 0.72
    bar_h = s * 0.16
    d.rounded_rectangle(
        [cx - bar_w / 2, cy - s * 0.42, cx + bar_w / 2, cy - s * 0.42 + bar_h],
        radius=bar_h / 2, fill=(255, 255, 255)
    )
    stem_w = s * 0.17
    d.rounded_rectangle(
        [cx - stem_w / 2, cy - s * 0.42, cx + stem_w / 2, cy + s * 0.46],
        radius=stem_w / 2, fill=(255, 255, 255)
    )

    # checkmark badge bottom-right, accent color circle
    bd = size * 0.30
    bx, by = cx + s * 0.62, cy + s * 0.56
    r = bd / 2
    d.ellipse([bx - r, by - r, bx + r, by + r], fill=ACCENT)
    lw = max(2, int(size * 0.018))
    p1 = (bx - r * 0.45, by + r * 0.02)
    p2 = (bx - r * 0.08, by + r * 0.38)
    p3 = (bx + r * 0.48, by - r * 0.35)
    d.line([p1, p2], fill=(15, 23, 42), width=lw * 3)
    d.line([p2, p3], fill=(15, 23, 42), width=lw * 3)

def build_icon(size, maskable=False, filename=None):
    pad_ratio = 0.14 if maskable else 0.0
    img = make_base(size)
    draw_glyph(img, size, scale=(1 - pad_ratio * 2))
    if not maskable:
        mask = rounded_mask(size)
        rounded = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        rounded.paste(img, (0, 0), mask)
        img = rounded
    img.save(os.path.join(OUT, filename))
    print("wrote", filename, img.size, img.mode)

build_icon(192, maskable=False, filename="icon-192.png")
build_icon(512, maskable=False, filename="icon-512.png")
build_icon(512, maskable=True, filename="maskable-512.png")
build_icon(180, maskable=False, filename="apple-touch-icon.png")
build_icon(32, maskable=False, filename="favicon-32.png")

print("done")
