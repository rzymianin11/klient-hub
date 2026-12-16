#!/usr/bin/env python3
"""Generuje ikony PWA (czysty Python, bez zaleznosci): biala bańka rozmowy na niebieskim."""
import os
import struct
import zlib

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "icons")
BLUE = (0, 87, 255, 255)
WHITE = (255, 255, 255, 255)


def chunk(tag, data):
    body = tag + data
    return struct.pack(">I", len(data)) + body + struct.pack(">I", zlib.crc32(body) & 0xFFFFFFFF)


def write_png(path, size, pixels):
    raw = b"".join(b"\x00" + bytes(pixels[y * size * 4:(y + 1) * size * 4]) for y in range(size))
    png = (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0))
        + chunk(b"IDAT", zlib.compress(raw, 9))
        + chunk(b"IEND", b"")
    )
    with open(path, "wb") as f:
        f.write(png)


def rounded_rect_dist(x, y, cx, cy, hw, hh, r):
    qx = abs(x - cx) - (hw - r)
    qy = abs(y - cy) - (hh - r)
    outside = (max(qx, 0.0) ** 2 + max(qy, 0.0) ** 2) ** 0.5
    inside = min(max(qx, qy), 0.0)
    return outside + inside - r


def in_triangle(px, py, ax, ay, bx, by, cx, cy):
    def sign(x1, y1, x2, y2, x3, y3):
        return (x1 - x3) * (y2 - y3) - (x2 - x3) * (y1 - y3)

    d1 = sign(px, py, ax, ay, bx, by)
    d2 = sign(px, py, bx, by, cx, cy)
    d3 = sign(px, py, cx, cy, ax, ay)
    neg = (d1 < 0) or (d2 < 0) or (d3 < 0)
    pos = (d1 > 0) or (d2 > 0) or (d3 > 0)
    return not (neg and pos)


def render(size):
    s = float(size)
    px = bytearray(size * size * 4)
    for y in range(size):
        for x in range(size):
            fx, fy = (x + 0.5) / s, (y + 0.5) / s
            bubble = rounded_rect_dist(fx, fy, 0.5, 0.44, 0.30, 0.21, 0.10) <= 0
            tail = in_triangle(fx, fy, 0.30, 0.60, 0.46, 0.60, 0.30, 0.80)
            color = WHITE if (bubble or tail) else BLUE
            i = (y * size + x) * 4
            px[i:i + 4] = bytes(color)
    return px


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    for size, name in ((192, "icon-192.png"), (512, "icon-512.png")):
        write_png(os.path.join(OUT, name), size, render(size))
        print("wygenerowano", name)