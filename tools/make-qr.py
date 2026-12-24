#!/usr/bin/env python3
"""Generate genuine QR SVGs for the Downloads hub.

Writes assets/qr/iota-mobile.svg and assets/qr/bitkeep.svg.
The homepage inlines those files so desktop visitors can scan to Google Play.
"""
from pathlib import Path

import segno

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "qr"
CODES = {
    "iota-mobile": "https://play.google.com/store/apps/details?id=iotaAi.mobile",
    "bitkeep": "https://play.google.com/store/apps/details?id=com.iotallc.bitkeep",
}


def svg_for(url, scale=8, border=4):
    qr = segno.make(url, error="m")
    matrix = qr.matrix
    modules = len(matrix)
    size = (modules + border * 2) * scale
    parts = [
        '<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="%d" viewBox="0 0 %d %d" shape-rendering="crispEdges">'
        % (size, size, size, size),
        '<rect width="%d" height="%d" fill="#ffffff"/>' % (size, size),
    ]
    for y, row in enumerate(matrix):
        x = 0
        while x < modules:
            if not row[x]:
                x += 1
                continue
            start = x
            while x < modules and row[x]:
                x += 1
            parts.append(
                '<rect x="%d" y="%d" width="%d" height="%d" fill="#111111"/>'
                % ((start + border) * scale, (y + border) * scale, (x - start) * scale, scale)
            )
    parts.append("</svg>")
    return "".join(parts), modules


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for name, url in CODES.items():
        svg, modules = svg_for(url)
        dest = OUT / (name + ".svg")
        dest.write_text(svg)
        print(dest, "modules", modules, "url", url)


if __name__ == "__main__":
    main()
