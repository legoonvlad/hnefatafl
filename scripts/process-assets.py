from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(r"D:\AI Agents\Codex\Hnefatafl")
RAW_DIR = ROOT / "v3" / "output" / "nb3-raw"
ENH_DIR = ROOT / "v2" / "concepts of board" / "nb3-enhanced"
SKETCH_SRC = ROOT / "v3" / "public" / "assets" / "board-sketch.webp"
OUT_ASSETS = ROOT / "v3" / "public" / "assets"
CALIB_DIR = ROOT / "v3" / "output"

OUT_ASSETS.mkdir(parents=True, exist_ok=True)
CALIB_DIR.mkdir(parents=True, exist_ok=True)

THEMES = {
    "twilight": {
        "box": {"left": 29.84, "top": 12.45, "width": 41.35, "height": 75.28},
        "colWeights": [75, 71, 67, 77, 66, 74, 67, 76, 72, 68, 81],
        "rowWeights": [70, 79, 70, 73, 75, 68, 72, 72, 82, 77, 75],
    },
    "barrow": {
        "box": {"left": 29.84, "top": 12.48, "width": 41.04, "height": 75.28},
        "colWeights": [74, 72, 67, 77, 66, 74, 67, 75, 69, 76, 71],
        "rowWeights": [70, 79, 70, 75, 73, 69, 71, 72, 81, 78, 75],
    },
    "sketch": {
        "box": {"left": 29.74, "top": 12.55, "width": 41.15, "height": 75.37},
        "colWeights": [76, 71, 68, 76, 66, 75, 67, 71, 76, 71, 73],
        "rowWeights": [73, 76, 71, 72, 75, 69, 72, 75, 80, 75, 76],
    },
}


def find_raw(stem: str) -> Path:
    for ext in (".png", ".jpeg", ".jpg", ".webp"):
        p = RAW_DIR / f"{stem}{ext}"
        if p.exists():
            return p
    raise FileNotFoundError(f"Missing raw asset for {stem} in {RAW_DIR}")


def extract_circular_token(src_path: Path, dst_path: Path, size: int = 512):
    im = Image.open(src_path).convert("RGBA")
    w, h = im.size
    px = im.load()

    # Auto-detect white vs black background from corners
    corners = [px[4, 4][:3], px[w - 5, 4][:3], px[4, h - 5][:3], px[w - 5, h - 5][:3]]
    bg_lum = sum(sum(c) / 3.0 for c in corners) / 4.0
    is_white_bg = bg_lum > 180.0

    min_x, min_y, max_x, max_y = w, h, 0, 0
    for y in range(0, h, 2):
        for x in range(0, w, 2):
            r, g, b, _ = px[x, y]
            if is_white_bg:
                hit = min(r, g, b) < 225 and max(r, g, b) < 242
            else:
                hit = max(r, g, b) > 22
            if hit:
                if x < min_x:
                    min_x = x
                if y < min_y:
                    min_y = y
                if x > max_x:
                    max_x = x
                if y > max_y:
                    max_y = y

    cx = (min_x + max_x) / 2.0
    cy = (min_y + max_y) / 2.0
    rad = max(max_x - min_x, max_y - min_y) / 2.0
    if is_white_bg:
        crop_box = (
            int(max(0, cx - rad)),
            int(max(0, cy - rad)),
            int(min(w, cx + rad)),
            int(min(h, cy + rad)),
        )
        inset_px = 2.5
    else:
        half = rad * 1.015
        crop_box = (
            int(max(0, cx - half)),
            int(max(0, cy - half)),
            int(min(w, cx + half)),
            int(min(h, cy + half)),
        )
        inset_px = 2.0

    cropped = im.crop(crop_box).resize((size, size), Image.Resampling.LANCZOS)

    # 4x supersampled circular alpha mask tucked inside outer ink contour
    mask_scale = 4
    ms = size * mask_scale
    mask = Image.new("L", (ms, ms), 0)
    draw = ImageDraw.Draw(mask)
    inset = int(round(inset_px * mask_scale))
    draw.ellipse((inset, inset, ms - inset, ms - inset), fill=255)
    mask = mask.resize((size, size), Image.Resampling.LANCZOS)

    if is_white_bg:
        cpx = cropped.load()
        half_sz = size / 2.0
        for y in range(size):
            for x in range(size):
                dist = ((x + 0.5 - half_sz) ** 2 + (y + 0.5 - half_sz) ** 2) ** 0.5
                if dist >= half_sz - 7.0:
                    r, g, b, a = cpx[x, y]
                    if (r + g + b) / 3.0 > 160.0:
                        cpx[x, y] = (22, 22, 20, a)

    cropped.putalpha(mask)
    cropped.save(dst_path, "WEBP", quality=92, method=6)
    print(f"Token saved: {dst_path} ({size}x{size} RGBA, white_bg={is_white_bg})")


def compute_grid_lines(theme: dict, w: int = 1920, h: int = 1080):
    box = theme["box"]
    lx = box["left"] / 100.0 * w
    ty = box["top"] / 100.0 * h
    gw = box["width"] / 100.0 * w
    gh = box["height"] / 100.0 * h
    cw_list = theme["colWeights"]
    rh_list = theme["rowWeights"]
    tot_w = sum(cw_list)
    tot_h = sum(rh_list)

    xs = [lx]
    acc = 0.0
    for cw in cw_list:
        acc += cw
        xs.append(lx + (acc / tot_w) * gw)

    ys = [ty]
    acc = 0.0
    for rh in rh_list:
        acc += rh
        ys.append(ty + (acc / tot_h) * gh)

    return xs, ys


def process_board(src_path: Path, webp_dst: Path | None, calib_dst: Path, theme: dict):
    im = Image.open(src_path).convert("RGB")
    resized = im.resize((1920, 1080), Image.Resampling.LANCZOS)
    if webp_dst is not None:
        resized.save(webp_dst, "WEBP", quality=86, method=6)
        print(f"Board saved: {webp_dst} (1920x1080)")

    cal = resized.copy()
    draw = ImageDraw.Draw(cal)
    xs, ys = compute_grid_lines(theme)

    for x in xs:
        draw.line([(x, ys[0]), (x, ys[-1])], fill=(0, 255, 255), width=2)
    for y in ys:
        draw.line([(xs[0], y), (xs[-1], y)], fill=(0, 255, 255), width=2)

    for r in range(11):
        for c in range(11):
            cx = (xs[c] + xs[c + 1]) / 2.0
            cy = (ys[r] + ys[r + 1]) / 2.0
            draw.ellipse((cx - 4, cy - 4, cx + 4, cy + 4), fill=(255, 80, 60))

    cal.save(calib_dst, "PNG")
    print(f"Calibration overlay saved: {calib_dst}")
    return resized


def render_tokens_preview(board_im: Image.Image, theme: dict, out_path: Path):
    canvas = board_im.convert("RGBA")
    xs, ys = compute_grid_lines(theme)

    tok_raider = Image.open(OUT_ASSETS / "token-raider.webp").convert("RGBA")
    tok_guard = Image.open(OUT_ASSETS / "token-guard.webp").convert("RGBA")
    tok_king = Image.open(OUT_ASSETS / "token-king.webp").convert("RGBA")

    # Opening layout (same as engine.js opening())
    raiders = set()
    for i in range(3, 8):
        raiders.update([i, 110 + i, i * 11, i * 11 + 10])
    raiders.update([16, 56, 64, 104])

    for sq in range(121):
        col = sq % 11
        row = sq // 11
        tok = None
        scale = 0.82
        if sq == 60:
            tok = tok_king
            scale = 0.86
        elif sq in raiders:
            tok = tok_raider
        elif abs(col - 5) + abs(row - 5) <= 2:
            tok = tok_guard
        if tok is None:
            continue
        cw = xs[col + 1] - xs[col]
        ch = ys[row + 1] - ys[row]
        px_size = max(8, int(round(min(cw, ch) * scale)))
        resized_tok = tok.resize((px_size, px_size), Image.Resampling.LANCZOS)
        px = int(round((xs[col] + xs[col + 1]) / 2.0 - px_size / 2.0))
        py = int(round((ys[row] + ys[row + 1]) / 2.0 - px_size / 2.0))
        canvas.alpha_composite(resized_tok, (px, py))

    canvas.convert("RGB").save(out_path, "PNG")
    print(f"Composite token alignment preview saved: {out_path}")


if __name__ == "__main__":
    twilight_im = process_board(
        ENH_DIR / "01_twilight_rune_sanctuary_2k.jpeg",
        OUT_ASSETS / "board-twilight.webp",
        CALIB_DIR / "calib-twilight.png",
        THEMES["twilight"],
    )
    process_board(
        ENH_DIR / "02_misty_jarl_barrow_2k.jpeg",
        OUT_ASSETS / "board-barrow.webp",
        CALIB_DIR / "calib-barrow.png",
        THEMES["barrow"],
    )
    process_board(
        SKETCH_SRC,
        None,
        CALIB_DIR / "calib-sketch.png",
        THEMES["sketch"],
    )
    extract_circular_token(find_raw("token_raider"), OUT_ASSETS / "token-raider.webp", 512)
    extract_circular_token(find_raw("token_guard"), OUT_ASSETS / "token-guard.webp", 512)
    extract_circular_token(find_raw("token_king"), OUT_ASSETS / "token-king.webp", 512)
    render_tokens_preview(twilight_im, THEMES["twilight"], CALIB_DIR / "calib-tokens-twilight.png")
