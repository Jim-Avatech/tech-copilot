#!/usr/bin/env python3
"""Draw simple opaque PWA icons. No third-party image libraries."""

import struct
import zlib
from pathlib import Path


def chunk(tag: bytes, data: bytes) -> bytes:
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)


def write_png(path: Path, size: int, pixel) -> None:
    raw = bytearray()
    for y in range(size):
        raw.append(0)
        for x in range(size):
            raw.extend(pixel(x, y, size))
    png = b"\x89PNG\r\n\x1a\n"
    png += chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0))
    png += chunk(b"IDAT", zlib.compress(bytes(raw), 9))
    png += chunk(b"IEND", b"")
    path.write_bytes(png)


def icon_pixel(x: int, y: int, size: int):
    nx = (x + 0.5) / size
    ny = (y + 0.5) / size
    bg = (18, 23, 28, 255)
    amber = (255, 176, 32, 255)
    blue = (142, 197, 255, 255)

    def dist(cx, cy):
        return ((nx - cx) ** 2 + (ny - cy) ** 2) ** 0.5

    # Thermometer stem and bulb.
    in_stem = 0.455 <= nx <= 0.545 and 0.16 <= ny <= 0.60
    in_bulb = dist(0.50, 0.68) <= 0.125
    if in_stem or in_bulb:
        return amber

    # Cool-side ticks stay inside the maskable safe zone.
    for cy, half in ((0.32, 0.08), (0.42, 0.065), (0.52, 0.05)):
        if abs(ny - cy) <= 0.012 and (0.30 <= nx <= 0.30 + half or 0.70 - half <= nx <= 0.70):
            return blue

    return bg


def main() -> None:
    root = Path(__file__).resolve().parents[1] / "public" / "icons"
    root.mkdir(parents=True, exist_ok=True)
    for name, size in (("icon-192.png", 192), ("icon-512.png", 512), ("apple-touch-icon.png", 180)):
        write_png(root / name, size, icon_pixel)
        print(name, size)


if __name__ == "__main__":
    main()
