"""Encode the stills studio's PNGs (out/, rendered at twice their largest size) into the shipped AVIF and JPEG.

Run from the repository root:  .venv/bin/python -I frontend/scripts/stills/encode.py
Each frame is downsampled (Lanczos) to every width in SIZES and written beside the others in public/images/.
"""
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
OUT = HERE / 'out'
PUBLIC = HERE.parent.parent / 'public' / 'images'

# prefix of the PNG name -> (destination folder, widths)
SIZES = {
    'collection-plate': ('collection', [480, 800]),
    'collection-band': ('collection', [600, 900]),
    'q07-p': ('chapters', [560, 960]),
    'q07-m': ('chapters', [600, 900]),
    'q09-w': ('chapters', [1000, 1600]),
    'q09-m': ('chapters', [600, 900]),
    'q12': ('chapters', [400, 640]),
}


def main():
    done = 0
    for png in sorted(OUT.glob('*.png')):
        key = next((k for k in SIZES if png.stem.startswith(k)), None)
        if key is None:
            continue
        folder, widths = SIZES[key]
        dest = PUBLIC / folder
        dest.mkdir(parents=True, exist_ok=True)
        src = Image.open(png).convert('RGB')
        name = png.stem.replace('collection-', '')
        for w in widths:
            h = round(src.height * w / src.width)
            im = src.resize((w, h), Image.LANCZOS)
            im.save(dest / f'{name}-{w}.avif', quality=62, speed=4)
            im.save(dest / f'{name}-{w}.jpg', quality=84, optimize=True, progressive=True)
        done += 1
    print(f'{done} frames encoded')


if __name__ == '__main__':
    main()
