"""Product photographs: one consistent framing for every source (DESIGN.md → Imagery).

Each fragrance whose record in fragrances.json has an `image` object, and whose source file is in
data/catalogue/photo-sources/<id>.<ext> (git-ignored: brand photographs carry no redistribution
licence), is framed the same way and written to frontend/public/images/fragrances/:

  - `image.cut` ([x0, y0, x1, y1] in source pixels), if set, first cuts away neighbouring objects;
  - the bottle is found against the photograph's own background, or given as `image.box`
    ([x0, y0, x1, y1]) where the background isn't flat enough to find it;
  - it is placed in a 4:5 frame at a fixed scale: at most 66% of the width and 76% of the height
    (`image.fit` raises the height share for photos taken too tight to frame otherwise), standing
    12% above the bottom edge, so every bottle sits on the same line;
  - near-white backgrounds are levelled to pure white (the site multiplies them onto its ground);
  - outputs are 480/800/1200 px wide (never upscaled past the source), AVIF + JPEG, even sizes.

The record's width, height and background are updated in place. Run from the repo root:

    .venv/bin/python -I data/catalogue/prepare_images.py [id ...]
"""

import json
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
JSON_PATH = ROOT / "data" / "catalogue" / "fragrances.json"
SOURCES = ROOT / "data" / "catalogue" / "photo-sources"
OUT = ROOT / "frontend" / "public" / "images" / "fragrances"
WIDTHS = (480, 800, 1200)
FIT_W, FIT_H, BASELINE = 0.66, 0.76, 0.88
TOLERANCE = 28  # channel difference from the background that counts as bottle


def flatten(im):
    if im.mode in ("RGBA", "LA") or (im.mode == "P" and "transparency" in im.info):
        im = im.convert("RGBA")
        white = Image.new("RGBA", im.size, (255, 255, 255, 255))
        white.alpha_composite(im)
        im = white
    return im.convert("RGB")


def background(im):
    """Median colour of the outermost 2 px."""
    w, h = im.size
    px = im.load()
    edge = [px[x, y] for x in range(w) for y in (0, 1, h - 2, h - 1)]
    edge += [px[x, y] for y in range(h) for x in (0, 1, w - 2, w - 1)]
    return tuple(sorted(c[i] for c in edge)[len(edge) // 2] for i in range(3))


def bottle_box(im, bg):
    """Rows and columns where at least 0.6% of pixels differ from the background."""
    small = im.copy()
    small.thumbnail((600, 600))
    k = im.width / small.width
    w, h = small.size
    px = small.load()
    hit = [[max(abs(px[x, y][i] - bg[i]) for i in range(3)) > TOLERANCE for x in range(w)] for y in range(h)]
    rows = [y for y in range(h) if sum(hit[y]) > w * 0.006]
    cols = [x for x in range(w) if sum(hit[y][x] for y in range(h)) > h * 0.006]
    if not rows or not cols:
        raise ValueError("no bottle found; set image.crop")
    return [round(cols[0] * k), round(rows[0] * k), round((cols[-1] + 1) * k), round((rows[-1] + 1) * k)]


def frame(im, box, bg, fit_h=FIT_H):
    x0, y0, x1, y1 = box
    bw, bh = x1 - x0, y1 - y0
    fh = max(bh / fit_h, bw / FIT_W * 5 / 4)
    fw = fh * 4 / 5
    left = (x0 + x1) / 2 - fw / 2
    top = y1 - BASELINE * fh
    canvas = Image.new("RGB", (round(fw), round(fh)), bg)
    canvas.paste(im, (round(-left), round(-top)))
    return canvas


def level(im, bg):
    """Lift a near-white background to pure white, scaling each channel."""
    if min(bg) < 225:
        return im, bg
    lut = [min(255, round(v * 255 / max(c, 1))) for c in bg for v in range(256)]
    return im.point(lut), (255, 255, 255)


def prepare(record, src):
    img = record["image"]
    im = flatten(Image.open(src))
    if img.get("cut"):
        im = im.crop(img["cut"])
    bg = background(im)
    box = img.get("box") or bottle_box(im, bg)
    framed, bg = level(frame(im, box, bg, img.get("fit", FIT_H)), bg)
    OUT.mkdir(parents=True, exist_ok=True)
    widths = [w for w in WIDTHS if w <= framed.width] or [framed.width // 2 * 2]
    for w in widths:
        out = framed.resize((w, w * 5 // 4), Image.LANCZOS)
        base = OUT / f"{record['id']}-{w}"
        out.save(base.with_suffix(".jpg"), quality=84, optimize=True, progressive=True)
        out.save(base.with_suffix(".avif"), quality=60)
    big = widths[-1]
    img.update(base=f"/images/fragrances/{record['id']}", width=big, height=big * 5 // 4,
               background="#%02x%02x%02x" % bg)
    return box, widths


def main(ids):
    data = json.loads(JSON_PATH.read_text(encoding="utf-8"))
    for r in data["fragrances"]:
        if not r.get("image") or (ids and r["id"] not in ids):
            continue
        src = next(SOURCES.glob(f"{r['id']}.*"), None)
        if src is None:
            print(f"{r['id']}: no source in {SOURCES.relative_to(ROOT)}, skipped")
            continue
        box, widths = prepare(r, src)
        print(f"{r['id']}: bottle {box}, widths {widths}")
    JSON_PATH.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main(set(sys.argv[1:]))
