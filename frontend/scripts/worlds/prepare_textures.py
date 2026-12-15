"""Prepare the family worlds' textures from their CC0 sources (see SOURCES.md).

Run from the repo root:  .venv/bin/python -I frontend/scripts/worlds/prepare_textures.py [SOURCES_DIR]

Writes web textures to frontend/public/textures/<id>/<kind>-<size>.webp and the height and outline maps the
bake reads to frontend/scripts/worlds/maps/<name>_<w>x<h>.bin (8-bit, row-major, top row first).
The source images are only resized and re-encoded; nothing is retouched.
"""
import sys
from pathlib import Path
from PIL import Image

HERE = Path(__file__).resolve().parent
SRC = Path(sys.argv[1]) if len(sys.argv) > 1 else HERE / 'sources'
TEX = HERE.parent.parent / 'public' / 'textures'
MAPS = HERE / 'maps'


def web(src, tex_id, kind, sizes, mode='RGB', quality=86):
    im = Image.open(SRC / src).convert(mode)
    out = TEX / tex_id
    out.mkdir(parents=True, exist_ok=True)
    for size in sizes:
        scale = size / max(im.size)
        r = im.resize((round(im.width * scale), round(im.height * scale)), Image.LANCZOS)
        r.save(out / f'{kind}-{size}.webp', quality=quality, method=6)
        print(f'{tex_id}/{kind}-{size}.webp', r.size)


def raw(src, name, size):
    im = Image.open(SRC / src).convert('L')
    scale = size / max(im.size)
    r = im.resize((round(im.width * scale), round(im.height * scale)), Image.LANCZOS)
    MAPS.mkdir(parents=True, exist_ok=True)
    path = MAPS / f'{name}_{r.width}x{r.height}.bin'
    path.write_bytes(r.tobytes())
    print(path.name)


# Woody: a real cut log end (ambientCG TreeEnd003), cedar bark (Poly Haven), raw long grain (ambientCG Wood063/061).
web('TreeEnd003_2K-JPG_Color.jpg', 'tree_end_003', 'color', [2048, 1024])
web('TreeEnd003_2K-JPG_NormalGL.jpg', 'tree_end_003', 'normal', [2048, 1024], quality=90)
web('TreeEnd003_2K-JPG_Roughness.jpg', 'tree_end_003', 'rough', [1024], mode='L')
raw('TreeEnd003_2K-JPG_Opacity.jpg', 'tree_end_003_opacity', 1024)
raw('TreeEnd003_2K-JPG_Displacement.jpg', 'tree_end_003_disp', 1024)
web('japanese_cedar_bark_diff_2k.jpg', 'japanese_cedar_bark', 'color', [2048, 1024])
web('japanese_cedar_bark_nor_gl_2k.jpg', 'japanese_cedar_bark', 'normal', [2048, 1024], quality=90)
web('japanese_cedar_bark_rough_2k.jpg', 'japanese_cedar_bark', 'rough', [1024], mode='L')
raw('japanese_cedar_bark_disp_2k.jpg', 'japanese_cedar_bark_disp', 1024)
web('Wood063_2K-JPG_Color.jpg', 'wood_063', 'color', [2048, 1024])
web('Wood063_2K-JPG_NormalGL.jpg', 'wood_063', 'normal', [1024], quality=90)
web('Wood063_2K-JPG_Roughness.jpg', 'wood_063', 'rough', [1024], mode='L')
raw('Wood063_2K-JPG_Displacement.jpg', 'wood_063_disp', 1024)
web('Wood061_2K-JPG_Color.jpg', 'wood_061', 'color', [1024])

# Gourmand: surface imperfections for tempered chocolate, packed into one texture
# (R fine scratches, G scuffs, B smudges; ambientCG Scratches003, SurfaceImperfections013, Fingerprints001).
r = Image.open(SRC / 'Scratches003_1K-JPG_Color.jpg').convert('L')
g = Image.open(SRC / 'SurfaceImperfections013_1K-JPG_Color.jpg').convert('L')
b = Image.open(SRC / 'Fingerprints001_1K-JPG_Color.jpg').convert('L').point(lambda v: min(255, v * 2))
out = TEX / 'imperfections'
out.mkdir(parents=True, exist_ok=True)
Image.merge('RGB', (r, g, b)).save(out / 'rgb-1024.webp', quality=88, method=6)
print('imperfections/rgb-1024.webp')
