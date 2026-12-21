from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(r"d:\AI Agents\Codex\Hnefatafl\v6\output\nb3-raw\runestone_guide.png")
OUT.parent.mkdir(parents=True, exist_ok=True)

W, H = 1600, 900
img = Image.new("RGB", (W, H), (28, 18, 22))
d = ImageDraw.Draw(img)

STONE_LINE = (118, 96, 86)
RUNE_COL = (182, 152, 126)
KNOT_COL = (146, 120, 102)

# Clean geometric Celtic braid borders (top and bottom bands)
def draw_celtic_braid(y_center: int, amp: int = 24, step: int = 80):
    d.line([(40, y_center - amp - 14), (W - 40, y_center - amp - 14)], fill=STONE_LINE, width=4)
    d.line([(40, y_center + amp + 14), (W - 40, y_center + amp + 14)], fill=STONE_LINE, width=4)
    for x in range(60, W - 100, step):
        pts1 = [(x, y_center - amp), (x + step // 2, y_center + amp), (x + step, y_center - amp)]
        pts2 = [(x, y_center + amp), (x + step // 2, y_center - amp), (x + step, y_center + amp)]
        d.line(pts1, fill=KNOT_COL, width=7)
        d.line(pts2, fill=KNOT_COL, width=7)
        # Small center diamond stud
        cx = x + step // 2
        d.polygon([(cx, y_center - 8), (cx + 8, y_center), (cx, y_center + 8), (cx - 8, y_center)], outline=RUNE_COL, width=2)

draw_celtic_braid(110)
draw_celtic_braid(790)

# Authentic straight-stroke Elder Futhark runes defined on normalized [0..1] x [0..1] box
RUNES = [
    # Fehu
    [((0.25, 0.0), (0.25, 1.0)), ((0.25, 0.35), (0.85, 0.0)), ((0.25, 0.65), (0.85, 0.3))],
    # Uruz
    [((0.2, 1.0), (0.2, 0.0)), ((0.2, 0.0), (0.8, 0.35)), ((0.8, 0.35), (0.8, 1.0))],
    # Thurisaz
    [((0.25, 0.0), (0.25, 1.0)), ((0.25, 0.25), (0.8, 0.5)), ((0.8, 0.5), (0.25, 0.75))],
    # Ansuz
    [((0.25, 0.0), (0.25, 1.0)), ((0.25, 0.08), (0.82, 0.38)), ((0.25, 0.42), (0.82, 0.72))],
    # Raido
    [((0.22, 0.0), (0.22, 1.0)), ((0.22, 0.0), (0.78, 0.28)), ((0.78, 0.28), (0.22, 0.55)), ((0.22, 0.55), (0.82, 1.0))],
    # Kenaz
    [((0.75, 0.15), (0.25, 0.5)), ((0.25, 0.5), (0.75, 0.85))],
    # Gebo
    [((0.18, 0.08), (0.82, 0.92)), ((0.82, 0.08), (0.18, 0.92))],
    # Wunjo
    [((0.25, 0.0), (0.25, 1.0)), ((0.25, 0.05), (0.8, 0.32)), ((0.8, 0.32), (0.25, 0.58))],
    # Hagalaz
    [((0.2, 0.0), (0.2, 1.0)), ((0.8, 0.0), (0.8, 1.0)), ((0.2, 0.3), (0.8, 0.7))],
    # Naudiz
    [((0.5, 0.0), (0.5, 1.0)), ((0.18, 0.32), (0.82, 0.68))],
    # Isa
    [((0.5, 0.0), (0.5, 1.0))],
    # Algiz
    [((0.5, 0.0), (0.5, 1.0)), ((0.5, 0.45), (0.15, 0.08)), ((0.5, 0.45), (0.85, 0.08))],
    # Sowilo
    [((0.22, 0.05), (0.75, 0.45)), ((0.75, 0.45), (0.25, 0.55)), ((0.25, 0.55), (0.78, 0.95))],
    # Tiwaz
    [((0.5, 0.0), (0.5, 1.0)), ((0.18, 0.32), (0.5, 0.0)), ((0.82, 0.32), (0.5, 0.0))],
    # Berkano
    [((0.22, 0.0), (0.22, 1.0)), ((0.22, 0.0), (0.75, 0.25)), ((0.75, 0.25), (0.22, 0.5)), ((0.22, 0.5), (0.75, 0.75)), ((0.75, 0.75), (0.22, 1.0))],
    # Ehwaz
    [((0.18, 0.0), (0.18, 1.0)), ((0.82, 0.0), (0.82, 1.0)), ((0.18, 0.15), (0.5, 0.48)), ((0.5, 0.48), (0.82, 0.15))],
    # Mannaz
    [((0.18, 0.0), (0.18, 1.0)), ((0.82, 0.0), (0.82, 1.0)), ((0.18, 0.08), (0.82, 0.55)), ((0.82, 0.08), (0.18, 0.55))],
    # Laguz
    [((0.28, 0.0), (0.28, 1.0)), ((0.28, 0.02), (0.8, 0.36))],
    # Dagaz
    [((0.16, 0.05), (0.16, 0.95)), ((0.84, 0.05), (0.84, 0.95)), ((0.16, 0.05), (0.84, 0.95)), ((0.84, 0.05), (0.16, 0.95))],
    # Othala
    [((0.5, 0.0), (0.18, 0.36)), ((0.5, 0.0), (0.82, 0.36)), ((0.18, 0.36), (0.78, 1.0)), ((0.82, 0.36), (0.22, 1.0))],
]

def draw_rune_row(y_top: int, rune_indices: list[int], rw: int = 72, rh: int = 128):
    n = len(rune_indices)
    margin = 105
    step = (W - margin * 2 - rw) / max(1, n - 1)
    for i, idx in enumerate(rune_indices):
        x0 = margin + i * step
        for (ax, ay), (bx, by) in RUNES[idx]:
            d.line(
                [(x0 + ax * rw, y_top + ay * rh), (x0 + bx * rw, y_top + by * rh)],
                fill=RUNE_COL,
                width=9,
            )

# Three clean horizontal registers of spaced Elder Futhark runes
draw_rune_row(215, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
draw_rune_row(390, [11, 12, 13, 14, 15, 16, 17, 18, 19, 0, 4])
draw_rune_row(565, [13, 19, 3, 16, 6, 11, 14, 18, 2, 12, 17])

# Subtle horizontal stone register dividers
for y in (362, 538):
    d.line([(70, y), (W - 70, y)], fill=(72, 58, 56), width=3)

img.save(OUT)
print("Saved runestone guide:", OUT)
