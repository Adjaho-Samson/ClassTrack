#!/usr/bin/env python3
"""
Génère les icônes PWA de ClassTrack (PNG) sans dépendance externe.

Dessin : carré arrondi bleu (#2457D6) + trois motifs de finder de QR Code
blancs + coche de validation. Le rendu est suréchantillonné puis réduit pour
obtenir des bords lissés.

Usage : python3 tools/make-icons.py
"""
import math
import os
import struct
import zlib

BLUE = (36, 87, 214)
WHITE = (255, 255, 255)
TRANSPARENT = (0, 0, 0, 0)

OUT_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets", "images")


# ---------------------------------------------------------------- géométrie
def in_rounded_square(u, v, radius=0.225, margin=0.0):
    """Appartenance au carré arrondi [margin, 1-margin]^2."""
    lo, hi = margin, 1.0 - margin
    if u < lo or u > hi or v < lo or v > hi:
        return False
    cx, cy = 0.5, 0.5
    half = 0.5 - margin
    dx = abs(u - cx) - (half - radius)
    dy = abs(v - cy) - (half - radius)
    if dx <= 0 or dy <= 0:
        return True
    return math.hypot(dx, dy) <= radius


def in_square(u, v, x, y, s):
    return x <= u <= x + s and y <= v <= y + s


def in_finder(u, v, x, y, s):
    """Motif de finder QR : anneau blanc, carré bleu, cœur blanc."""
    t = s / 7.0
    if not in_square(u, v, x, y, s):
        return False
    if in_square(u, v, x + t, y + t, s - 2 * t):
        return in_square(u, v, x + 2 * t, y + 2 * t, s - 4 * t)
    return True


def dist_segment(px, py, ax, ay, bx, by):
    vx, vy = bx - ax, by - ay
    wx, wy = px - ax, py - ay
    seg_len2 = vx * vx + vy * vy
    t = 0.0 if seg_len2 == 0 else max(0.0, min(1.0, (wx * vx + wy * vy) / seg_len2))
    return math.hypot(px - (ax + t * vx), py - (ay + t * vy))


def in_check(u, v, width=0.085):
    a, b, c = (0.545, 0.735), (0.665, 0.85), (0.885, 0.585)
    return (dist_segment(u, v, a[0], a[1], b[0], b[1]) <= width / 2 or
            dist_segment(u, v, b[0], b[1], c[0], c[1]) <= width / 2)


def glyph(u, v):
    """True si le pixel (u,v) appartient au glyphe blanc."""
    s = 0.255
    if in_finder(u, v, 0.115, 0.115, s):
        return True
    if in_finder(u, v, 0.63, 0.115, s):
        return True
    if in_finder(u, v, 0.115, 0.63, s):
        return True
    return in_check(u, v)


# ---------------------------------------------------------------- rendu
def render(size, maskable=False, ss=4):
    """Renvoie un buffer RGBA (bytes) de size*size pixels."""
    big = size * ss
    rows = []
    scale = 0.76 if maskable else 1.0
    offset = (1.0 - scale) / 2.0

    for y in range(size):
        row = bytearray()
        row.append(0)  # filtre PNG : None
        for x in range(size):
            r = g = b = a = 0
            for sy in range(ss):
                for sx in range(ss):
                    u = (x * ss + sx + 0.5) / big
                    v = (y * ss + sy + 0.5) / big
                    # fond : plein pour maskable, arrondi sinon
                    if maskable:
                        bg = True
                    else:
                        bg = in_rounded_square(u, v)
                    if not bg:
                        continue
                    # glyphe recentré dans la zone de sécurité pour maskable
                    gu = (u - offset) / scale
                    gv = (v - offset) / scale
                    inside = 0.0 <= gu <= 1.0 and 0.0 <= gv <= 1.0 and glyph(gu, gv)
                    pr, pg, pb = WHITE if inside else BLUE
                    r += pr
                    g += pg
                    b += pb
                    a += 255
            n = ss * ss
            if a == 0:
                row += bytes((0, 0, 0, 0))
            else:
                row += bytes((r // n, g // n, b // n, a // n))
        rows.append(bytes(row))
    return rows


def write_png(path, size, rows):
    raw = b"".join(rows)

    def chunk(tag, data):
        return (struct.pack(">I", len(data)) + tag + data +
                struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF))

    png = b"\x89PNG\r\n\x1a\n"
    png += chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0))
    png += chunk(b"IDAT", zlib.compress(raw, 9))
    png += chunk(b"IEND", b"")
    with open(path, "wb") as fh:
        fh.write(png)


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    targets = [
        ("icon-512.png", 512, False),
        ("icon-maskable-512.png", 512, True),
        ("icon-192.png", 192, False),
        ("icon-180.png", 180, False),
        ("favicon-32.png", 32, False),
    ]
    for name, size, maskable in targets:
        path = os.path.join(OUT_DIR, name)
        write_png(path, size, render(size, maskable=maskable, ss=3 if size > 256 else 4))
        print("ok:", path, os.path.getsize(path), "octets")


if __name__ == "__main__":
    main()
