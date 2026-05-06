#!/usr/bin/env python3
"""Generate PNG favicons matching LogShield periwinkle branding."""
from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

# Periwinkle aligned with LogShield wordmark
BRAND = (103, 107, 229)  # #676BE5
DARK_TAB_BG = (24, 24, 40)
DARK_TAB_LETTER = (196, 201, 255)


def _font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    for path in (
        "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
        "/System/Library/Fonts/Helvetica.ttc",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    ):
        try:
            return ImageFont.truetype(path, size=size)
        except OSError:
            continue
    return ImageFont.load_default()


def draw_icon(size: int, *, dark: bool) -> Image.Image:
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    r = max(5, int(size * 0.2))
    bg = DARK_TAB_BG if dark else BRAND
    fg = DARK_TAB_LETTER if dark else (255, 255, 255)
    d.rounded_rectangle((0, 0, size, size), radius=r, fill=bg)

    font = _font(int(size * 0.58))
    ch = "L"
    bbox = d.textbbox((0, 0), ch, font=font)
    tw = bbox[2] - bbox[0]
    th = bbox[3] - bbox[1]
    tx = (size - tw) / 2 - bbox[0]
    ty = (size - th) / 2 - bbox[1] - size * 0.04
    d.text((tx, ty), ch, fill=fg, font=font)
    return img


def main() -> None:
    root = Path(__file__).resolve().parents[1]
    public = root / "public"
    public.mkdir(parents=True, exist_ok=True)

    draw_icon(32, dark=False).save(public / "icon-light-32x32.png", "PNG")
    draw_icon(32, dark=True).save(public / "icon-dark-32x32.png", "PNG")
    draw_icon(180, dark=False).save(public / "apple-icon.png", "PNG")
    print("Wrote icon-light-32x32.png, icon-dark-32x32.png, apple-icon.png")


if __name__ == "__main__":
    main()
