#!/usr/bin/env python3
"""Convert the captured 1280x800 PNGs to the JPEGs in screenshots/, under 256 KiB each."""
from pathlib import Path
from PIL import Image

source = Path("/tmp/emberfall-shots")
target = Path(__file__).resolve().parent.parent / "screenshots"
target.mkdir(exist_ok=True)

for name in ("1-cover", "2-play", "3-scan", "4-end"):
    image = Image.open(source / f"{name}.png").convert("RGB")
    if image.size != (1280, 800):
        raise SystemExit(f"{name}.png is {image.size}, expected 1280x800")
    for quality in (90, 86, 82, 78, 74, 70):
        out = target / f"{name}.jpg"
        image.save(out, "JPEG", quality=quality, optimize=True, progressive=True, subsampling=1)
        size = out.stat().st_size
        if size <= 262144:
            print(f"{out.name}: {image.size[0]}x{image.size[1]}, {size} bytes, q{quality}")
            break
    else:
        raise SystemExit(f"{name}.jpg could not be brought under 256 KiB")
