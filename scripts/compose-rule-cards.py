import math
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

ROOT = Path(r"d:\AI Agents\Codex\Hnefatafl\v6")
MASTER_PATH = ROOT / "output" / "nb3-raw" / "rule_master_base.jpeg"
ASSETS_DIR = ROOT / "public" / "assets"
OUT_DIR = ROOT / "output"

W, H = 960, 540
# Calibrated 5x5 stone grid bounds on 960x540
GX0, GY0, GX1, GY1 = 281, 71, 678, 468


def load_token(name: str, target_px: int) -> Image.Image:
    im = Image.open(ASSETS_DIR / name).convert("RGBA")
    bbox = im.getbbox()
    if bbox:
        im = im.crop(bbox)
    return im.resize((target_px, target_px), Image.Resampling.LANCZOS)


def cell_center(col: float, row: float) -> tuple[float, float]:
    cw = (GX1 - GX0) / 5.0
    ch = (GY1 - GY0) / 5.0
    return (GX0 + (col + 0.5) * cw, GY0 + (row + 0.5) * ch)


def cell_rect(col: int, row: int, inset: float = 3.5) -> tuple[float, float, float, float]:
    cw = (GX1 - GX0) / 5.0
    ch = (GY1 - GY0) / 5.0
    x0 = GX0 + col * cw + inset
    y0 = GY0 + row * ch + inset
    x1 = GX0 + (col + 1) * cw - inset
    y1 = GY0 + (row + 1) * ch - inset
    return (x0, y0, x1, y1)


def make_drop_shadow(token: Image.Image, blur: float = 3.5, offset: tuple[int, int] = (2, 4), opacity: float = 0.55) -> Image.Image:
    alpha = token.getchannel("A")
    shadow = Image.new("RGBA", token.size, (18, 12, 10, 0))
    shadow.putalpha(alpha.point(lambda a: int(a * opacity)))
    pad = 12
    canvas = Image.new("RGBA", (token.width + pad * 2, token.height + pad * 2), (0, 0, 0, 0))
    canvas.paste(shadow, (pad + offset[0], pad + offset[1]))
    canvas = canvas.filter(ImageFilter.GaussianBlur(blur))
    return canvas


def paste_centered(base: Image.Image, sprite: Image.Image, cx: float, cy: float, with_shadow: bool = True, opacity: float = 1.0) -> None:
    if opacity < 0.999:
        sp = sprite.copy()
        a = sp.getchannel("A").point(lambda v: int(v * opacity))
        sp.putalpha(a)
        sprite = sp
    if with_shadow:
        sh = make_drop_shadow(sprite, opacity=0.55 * opacity)
        sx = int(round(cx - sh.width / 2))
        sy = int(round(cy - sh.height / 2))
        base.alpha_composite(sh, (sx, sy))
    x = int(round(cx - sprite.width / 2))
    y = int(round(cy - sprite.height / 2))
    base.alpha_composite(sprite, (x, y))


def draw_sanctuary_cell(overlay: Image.Image, col: int, row: int, active: bool = False) -> None:
    """High-contrast dark carved stone + gold-bronze Crown Sanctuary Exit tile."""
    ss = 2
    x0, y0, x1, y1 = cell_rect(col, row, inset=3.0)
    w = int(round((x1 - x0) * ss))
    h = int(round((y1 - y0) * ss))
    tile = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(tile)

    if active:
        bg = (74, 48, 22, 228)
        frame = (255, 214, 118, 255)
        inner_frame = (242, 184, 78, 200)
        crown_fill = (255, 222, 134, 255)
    else:
        bg = (40, 31, 28, 218)
        frame = (232, 184, 92, 245)
        inner_frame = (182, 138, 66, 175)
        crown_fill = (242, 198, 108, 248)
    ink = (20, 12, 12, 248)

    # Outer carved plate
    d.rounded_rectangle([2, 2, w - 3, h - 3], radius=8, fill=bg, outline=ink, width=4)
    # Gold bronze border + subtle inner hairline
    d.rounded_rectangle([7, 7, w - 8, h - 8], radius=5, fill=None, outline=frame, width=4)
    d.rounded_rectangle([14, 14, w - 15, h - 15], radius=3, fill=None, outline=inner_frame, width=2)

    # Four corner rivets
    for rx, ry in [(16, 16), (w - 17, 16), (16, h - 17), (w - 17, h - 17)]:
        d.ellipse([rx - 4, ry - 4, rx + 4, ry + 4], fill=frame, outline=ink, width=2)

    # Crisp 3-peak Viking crown emblem in center
    cx, cy = w / 2.0, h / 2.0 + 2
    cw_c = w * 0.44
    ch_c = h * 0.34
    pts = [
        (cx - cw_c * 0.50, cy + ch_c * 0.44),
        (cx - cw_c * 0.56, cy - ch_c * 0.30),
        (cx - cw_c * 0.22, cy + ch_c * 0.04),
        (cx, cy - ch_c * 0.56),
        (cx + cw_c * 0.22, cy + ch_c * 0.04),
        (cx + cw_c * 0.56, cy - ch_c * 0.30),
        (cx + cw_c * 0.50, cy + ch_c * 0.44),
    ]
    d.polygon(pts, fill=crown_fill, outline=ink)
    d.line(pts + [pts[0]], fill=ink, width=3, joint="curve")
    # Crown base band
    d.rounded_rectangle(
        [cx - cw_c * 0.50, cy + ch_c * 0.38, cx + cw_c * 0.50, cy + ch_c * 0.56],
        radius=3,
        fill=frame,
        outline=ink,
        width=2,
    )

    tile_small = tile.resize((int(round(x1 - x0)), int(round(y1 - y0))), Image.Resampling.LANCZOS)
    overlay.alpha_composite(tile_small, (int(round(x0)), int(round(y0))))


def draw_throne_cell(overlay: Image.Image, col: int, row: int) -> None:
    """Distinct carved dark runic center Throne tile."""
    ss = 2
    x0, y0, x1, y1 = cell_rect(col, row, inset=3.0)
    w = int(round((x1 - x0) * ss))
    h = int(round((y1 - y0) * ss))
    tile = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(tile)

    ink = (22, 14, 14, 240)
    bg = (52, 42, 36, 198)
    bronze = (204, 162, 92, 232)
    rune = (226, 186, 112, 210)

    d.rounded_rectangle([2, 2, w - 3, h - 3], radius=8, fill=bg, outline=ink, width=4)
    d.rounded_rectangle([8, 8, w - 9, h - 9], radius=4, fill=None, outline=bronze, width=3)

    # Carved Norse diamond knotwork cross
    cx, cy = w / 2.0, h / 2.0
    r = w * 0.27
    d.polygon([(cx, cy - r), (cx + r, cy), (cx, cy + r), (cx - r, cy)], fill=None, outline=rune, width=4)
    r2 = w * 0.14
    d.polygon([(cx, cy - r2), (cx + r2, cy), (cx, cy + r2), (cx - r2, cy)], fill=bronze, outline=ink)
    d.line([(cx - r * 1.25, cy), (cx - r, cy)], fill=bronze, width=3)
    d.line([(cx + r, cy), (cx + r * 1.25, cy)], fill=bronze, width=3)
    d.line([(cx, cy - r * 1.25), (cx, cy - r)], fill=bronze, width=3)
    d.line([(cx, cy + r), (cx, cy + r * 1.25)], fill=bronze, width=3)

    tile_small = tile.resize((int(round(x1 - x0)), int(round(y1 - y0))), Image.Resampling.LANCZOS)
    overlay.alpha_composite(tile_small, (int(round(x0)), int(round(y0))))


def draw_danger_cell(overlay: Image.Image, col: int, row: int) -> None:
    draw = ImageDraw.Draw(overlay)
    x0, y0, x1, y1 = cell_rect(col, row, inset=4.0)
    draw.rounded_rectangle([x0, y0, x1, y1], radius=4, fill=(168, 32, 42, 74), outline=(196, 46, 56, 225), width=2)


def draw_origin_ring(overlay: Image.Image, col: int, row: int, color: tuple[int, int, int, int]) -> None:
    """Clean hollow origin marker showing where a moving piece slid from."""
    cx, cy = cell_center(col, row)
    r = 10
    draw = ImageDraw.Draw(overlay)
    draw.ellipse([cx - r - 2, cy - r - 2, cx + r + 2, cy + r + 2], fill=(24, 14, 14, 210))
    draw.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(42, 26, 24, 150), outline=color, width=3)


def draw_target_dot(overlay: Image.Image, col: int, row: int, color: tuple[int, int, int, int]) -> None:
    cx, cy = cell_center(col, row)
    r = 7
    draw = ImageDraw.Draw(overlay)
    draw.ellipse([cx - r - 2, cy - r - 2, cx + r + 2, cy + r + 2], fill=(24, 14, 14, 230))
    draw.ellipse([cx - r, cy - r, cx + r, cy + r], fill=color)


def draw_red_cross(base: Image.Image, cx: float, cy: float, size: float = 54.0) -> None:
    """Crisp 2x-supersampled hand-inked crimson X cross marking a captured piece."""
    ss = 2
    pad = 14
    canvas_px = int(round((size + pad * 2) * ss))
    layer = Image.new("RGBA", (canvas_px, canvas_px), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)

    c = canvas_px / 2.0
    arm = (size * 0.44) * ss
    ink_w = int(round(13.5 * ss))
    red_w = int(round(8.0 * ss))
    hi_w = int(round(2.6 * ss))

    ink = (22, 7, 10, 250)
    crimson = (224, 38, 50, 255)
    highlight = (255, 134, 142, 225)

    p1a, p1b = (c - arm, c - arm), (c + arm, c + arm)
    p2a, p2b = (c + arm, c - arm), (c - arm, c + arm)

    # Dark ink outline strokes + rounded endcaps
    for a, b in [(p1a, p1b), (p2a, p2b)]:
        d.line([a, b], fill=ink, width=ink_w)
        r_cap = ink_w / 2.0
        for px, py in [a, b]:
            d.ellipse([px - r_cap, py - r_cap, px + r_cap, py + r_cap], fill=ink)

    # Vibrant crimson fill strokes + endcaps
    for a, b in [(p1a, p1b), (p2a, p2b)]:
        d.line([a, b], fill=crimson, width=red_w)
        r_cap = red_w / 2.0
        for px, py in [a, b]:
            d.ellipse([px - r_cap, py - r_cap, px + r_cap, py + r_cap], fill=crimson)

    # Subtle inner bevel highlight for crisp legibility on dark red tokens
    for a, b in [(p1a, p1b), (p2a, p2b)]:
        d.line([(a[0], a[1] - 1.5), (b[0], b[1] - 1.5)], fill=highlight, width=hi_w)

    cross_img = layer.resize((int(round(size + pad * 2)), int(round(size + pad * 2))), Image.Resampling.LANCZOS)
    sh = make_drop_shadow(cross_img, blur=2.5, offset=(1, 3), opacity=0.6)
    base.alpha_composite(sh, (int(round(cx - sh.width / 2)), int(round(cy - sh.height / 2))))
    base.alpha_composite(cross_img, (int(round(cx - cross_img.width / 2)), int(round(cy - cross_img.height / 2))))


def paste_captured(base: Image.Image, sprite: Image.Image, col: int, row: int) -> None:
    cx, cy = cell_center(col, row)
    dimmed = ImageEnhance.Brightness(sprite).enhance(0.84)
    paste_centered(base, dimmed, cx, cy, with_shadow=True, opacity=0.92)
    draw_red_cross(base, cx, cy, size=54.0)


def draw_ink_arrow(
    overlay: Image.Image,
    p0: tuple[float, float],
    p1: tuple[float, float],
    fill: tuple[int, int, int, int],
    outline: tuple[int, int, int, int] = (24, 13, 12, 245),
    width: float = 5.0,
    head_len: float = 15.0,
    head_w: float = 11.5,
    dashed: bool = False,
) -> None:
    draw = ImageDraw.Draw(overlay)
    dx = p1[0] - p0[0]
    dy = p1[1] - p0[1]
    dist = math.hypot(dx, dy)
    if dist < 4:
        return
    ux, uy = dx / dist, dy / dist
    px, py = -uy, ux

    shaft_end = (p1[0] - ux * (head_len * 0.72), p1[1] - uy * (head_len * 0.72))

    def draw_seg(a, b):
        draw.line([a, b], fill=outline, width=int(round(width + 3.5)))
        draw.line([a, b], fill=fill, width=int(round(width)))

    if dashed:
        seg_len = 11.0
        gap_len = 7.0
        sdist = math.hypot(shaft_end[0] - p0[0], shaft_end[1] - p0[1])
        pos = 0.0
        while pos < sdist:
            end_pos = min(sdist, pos + seg_len)
            a = (p0[0] + ux * pos, p0[1] + uy * pos)
            b = (p0[0] + ux * end_pos, p0[1] + uy * end_pos)
            draw_seg(a, b)
            pos += seg_len + gap_len
    else:
        draw_seg(p0, shaft_end)

    tip = p1
    left = (p1[0] - ux * head_len + px * head_w * 0.56, p1[1] - uy * head_len + py * head_w * 0.56)
    right = (p1[0] - ux * head_len - px * head_w * 0.56, p1[1] - uy * head_len - py * head_w * 0.56)
    draw.polygon([tip, left, right], fill=fill, outline=outline)
    draw.line([tip, left, right, tip], fill=outline, width=2)


def run_calib() -> None:
    base = Image.open(MASTER_PATH).convert("RGBA").resize((W, H), Image.Resampling.LANCZOS)
    draw = ImageDraw.Draw(base)
    cw = (GX1 - GX0) / 5.0
    ch = (GY1 - GY0) / 5.0
    for i in range(6):
        x = int(round(GX0 + i * cw))
        y = int(round(GY0 + i * ch))
        draw.line([(x, GY0), (x, GY1)], fill=(255, 0, 220, 220), width=2)
        draw.line([(GX0, y), (GX1, y)], fill=(255, 0, 220, 220), width=2)
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    out_p = OUT_DIR / "calib-rule-master.png"
    base.save(out_p)
    print(f"Saved calibration image: {out_p} (cell={cw:.1f}x{ch:.1f})")


def compose_all() -> None:
    master = Image.open(MASTER_PATH).convert("RGBA").resize((W, H), Image.Resampling.LANCZOS)
    cw = (GX1 - GX0) / 5.0
    ch = (GY1 - GY0) / 5.0
    tok_px = int(round(min(cw, ch) * 0.78))

    raider = load_token("token-raider.webp", tok_px)
    guard = load_token("token-guard.webp", tok_px)
    king = load_token("token-king.webp", tok_px)

    GOLD_FILL = (242, 198, 102, 250)
    CRIMSON_FILL = (212, 48, 60, 250)

    cards = []

    # 1. Цель игры: Король из центра (2,2) прорывается через (2,0) в угловое убежище (4,0)
    c1 = master.copy()
    ov1 = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    for corner in [(0, 0), (0, 4), (4, 4)]:
        draw_sanctuary_cell(ov1, corner[0], corner[1], active=False)
    draw_sanctuary_cell(ov1, 4, 0, active=True)
    draw_throne_cell(ov1, 2, 2)

    # Clear connected 2-step path: (2,2) -> ghost waypoint at (2,0) -> active corner (4,0)
    p_king = cell_center(2, 2)
    p_turn = cell_center(2, 0)
    p_exit = cell_center(4, 0)

    # Waypoint ring at (2,0)
    d1 = ImageDraw.Draw(ov1)
    r_wp = 26
    d1.ellipse([p_turn[0] - r_wp, p_turn[1] - r_wp, p_turn[0] + r_wp, p_turn[1] + r_wp],
               fill=(242, 198, 102, 48), outline=(242, 198, 102, 235), width=3)

    draw_ink_arrow(ov1, (p_king[0], p_king[1] - 32), (p_turn[0], p_turn[1] + 29), GOLD_FILL)
    draw_ink_arrow(ov1, (p_turn[0] + 29, p_turn[1]), (p_exit[0] - 28, p_exit[1]), GOLD_FILL)
    c1.alpha_composite(ov1)

    paste_centered(c1, king, *p_turn, with_shadow=False, opacity=0.45)
    paste_centered(c1, king, *p_king)
    paste_centered(c1, guard, *cell_center(1, 2))
    paste_centered(c1, guard, *cell_center(2, 3))
    paste_centered(c1, raider, *cell_center(0, 2))
    paste_centered(c1, raider, *cell_center(3, 2))
    paste_centered(c1, raider, *cell_center(2, 4))
    cards.append(("rule-01.webp", c1))

    # 2. Ход фигур: ортогональные линии и проход сквозь пустой трон
    c2 = master.copy()
    ov2 = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    draw_throne_cell(ov2, 2, 2)
    cx1, cy2 = cell_center(1, 2)
    p_up = cell_center(1, 0)
    p_dn = cell_center(1, 4)
    p_rt = cell_center(3, 2)
    draw_ink_arrow(ov2, (cx1 + 32, cy2), (p_rt[0] - 10, cy2), GOLD_FILL)
    draw_ink_arrow(ov2, (cx1, cy2 - 32), (p_up[0], p_up[1] + 10), GOLD_FILL)
    draw_ink_arrow(ov2, (cx1, cy2 + 32), (p_dn[0], p_dn[1] - 10), GOLD_FILL)
    draw_target_dot(ov2, 1, 0, GOLD_FILL)
    draw_target_dot(ov2, 1, 4, GOLD_FILL)
    draw_target_dot(ov2, 3, 2, GOLD_FILL)
    c2.alpha_composite(ov2)
    paste_centered(c2, guard, *cell_center(1, 2))
    paste_centered(c2, raider, *cell_center(4, 2))
    cards.append(("rule-02.webp", c2))

    # 3. Захват воинов: зажатие с двух сторон по прямой
    c3 = master.copy()
    ov3 = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    draw_danger_cell(ov3, 2, 2)
    draw_origin_ring(ov3, 4, 2, CRIMSON_FILL)
    p3_from = cell_center(4, 2)
    p3_to = cell_center(3, 2)
    draw_ink_arrow(ov3, (p3_from[0] - 13, p3_from[1]), (p3_to[0] + 32, p3_to[1]), CRIMSON_FILL)
    c3.alpha_composite(ov3)
    paste_centered(c3, raider, *cell_center(1, 2))
    paste_centered(c3, raider, *cell_center(3, 2))
    paste_captured(c3, guard, 2, 2)
    cards.append(("rule-03.webp", c3))

    # 4. Углы и пустой трон: враждебные клетки заменяют вторую фишку
    c4 = master.copy()
    ov4 = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    draw_sanctuary_cell(ov4, 0, 0, active=True)
    draw_throne_cell(ov4, 2, 2)
    draw_danger_cell(ov4, 1, 0)
    draw_danger_cell(ov4, 2, 3)

    # Top capture against Corner (0,0): Raider slides (3,0) -> (2,0)
    draw_origin_ring(ov4, 3, 0, CRIMSON_FILL)
    draw_ink_arrow(ov4, (cell_center(3, 0)[0] - 13, cell_center(3, 0)[1]), (cell_center(2, 0)[0] + 32, cell_center(2, 0)[1]), CRIMSON_FILL)

    # Bottom capture against Empty Throne (2,2): Guard slides (4,4) -> (2,4)
    draw_origin_ring(ov4, 4, 4, GOLD_FILL)
    draw_ink_arrow(ov4, (cell_center(4, 4)[0] - 13, cell_center(4, 4)[1]), (cell_center(2, 4)[0] + 32, cell_center(2, 4)[1]), GOLD_FILL)
    c4.alpha_composite(ov4)

    paste_centered(c4, raider, *cell_center(2, 0))
    paste_captured(c4, guard, 1, 0)
    paste_centered(c4, guard, *cell_center(2, 4))
    paste_captured(c4, raider, 2, 3)
    cards.append(("rule-04.webp", c4))

    # 5. Пленение короля: окружение с 4 сторон
    c5 = master.copy()
    ov5 = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    draw_throne_cell(ov5, 2, 2)
    draw_danger_cell(ov5, 2, 2)
    draw_origin_ring(ov5, 4, 2, CRIMSON_FILL)
    draw_ink_arrow(ov5, (cell_center(4, 2)[0] - 13, cell_center(4, 2)[1]), (cell_center(3, 2)[0] + 32, cell_center(3, 2)[1]), CRIMSON_FILL)
    c5.alpha_composite(ov5)
    paste_centered(c5, raider, *cell_center(2, 1))
    paste_centered(c5, raider, *cell_center(2, 3))
    paste_centered(c5, raider, *cell_center(1, 2))
    paste_centered(c5, raider, *cell_center(3, 2))
    paste_captured(c5, king, 2, 2)
    cards.append(("rule-05.webp", c5))

    # 6. Стена щитов: захват строя у края поля
    c6 = master.copy()
    ov6 = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    draw_danger_cell(ov6, 1, 4)
    draw_danger_cell(ov6, 2, 4)
    draw_origin_ring(ov6, 4, 4, CRIMSON_FILL)
    draw_ink_arrow(ov6, (cell_center(4, 4)[0] - 13, cell_center(4, 4)[1]), (cell_center(3, 4)[0] + 32, cell_center(3, 4)[1]), CRIMSON_FILL)
    c6.alpha_composite(ov6)
    paste_centered(c6, raider, *cell_center(0, 4))
    paste_centered(c6, raider, *cell_center(3, 4))
    paste_centered(c6, raider, *cell_center(1, 3))
    paste_centered(c6, raider, *cell_center(2, 3))
    paste_captured(c6, guard, 1, 4)
    paste_captured(c6, guard, 2, 4)
    cards.append(("rule-06.webp", c6))

    for fname, img in cards:
        out_file = ASSETS_DIR / fname
        img.convert("RGB").save(out_file, "WEBP", quality=86, method=6)
        print(f"Saved {out_file}")

    # Save 3x2 contact sheet
    tw, th = 480, 270
    sheet = Image.new("RGB", (tw * 3, th * 2), (24, 16, 16))
    for i, (_, img) in enumerate(cards):
        col = i % 3
        row = i // 3
        sheet.paste(img.convert("RGB").resize((tw, th), Image.Resampling.LANCZOS), (col * tw, row * th))
    sheet_path = OUT_DIR / "rules-contact-v6.png"
    sheet.save(sheet_path)
    print(f"Saved contact sheet: {sheet_path}")


if __name__ == "__main__":
    if "--calib" in sys.argv:
        run_calib()
    else:
        compose_all()
