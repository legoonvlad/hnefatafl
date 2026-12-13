from collections import deque
from pathlib import Path
from PIL import Image
import numpy as np

ROOT = Path(r"D:\AI Agents\Codex\Hnefatafl")
SRC_DIR = ROOT / "v3" / "output" / "swords"
OUT_SPRITE = ROOT / "v3" / "public" / "assets" / "swords-clash.webp"
OUT_PREVIEW = ROOT / "v3" / "output" / "calib-swords-preview.png"
BOARD_PATH = ROOT / "v3" / "public" / "assets" / "board-twilight.webp"
RAIDER_PATH = ROOT / "v3" / "public" / "assets" / "token-raider.webp"
GUARD_PATH = ROOT / "v3" / "public" / "assets" / "token-guard.webp"

# Fixed union crop box across all 20 frames (2160x2160 -> 1980x1980)
CROP_BOX = (90, 180, 2070, 2160)
WORK_SIZE = 512
FRAME_SIZE = 256


def dilate_3x3(mask: np.ndarray) -> np.ndarray:
    h, w = mask.shape
    padded = np.pad(mask, 1, mode="edge")
    out = np.zeros_like(mask, dtype=bool)
    for dy in range(3):
        for dx in range(3):
            out |= padded[dy : dy + h, dx : dx + w]
    return out


def flood_border_white(rgb: np.ndarray) -> np.ndarray:
    h, w, _ = rgb.shape
    white = (rgb[:, :, 0] >= 240) & (rgb[:, :, 1] >= 240) & (rgb[:, :, 2] >= 240)
    bg = np.zeros((h, w), dtype=bool)
    q = deque()

    for x in range(w):
        if white[0, x] and not bg[0, x]:
            bg[0, x] = True
            q.append((0, x))
        if white[h - 1, x] and not bg[h - 1, x]:
            bg[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(h):
        if white[y, 0] and not bg[y, 0]:
            bg[y, 0] = True
            q.append((y, 0))
        if white[y, w - 1] and not bg[y, w - 1]:
            bg[y, w - 1] = True
            q.append((y, w - 1))

    while q:
        cy, cx = q.popleft()
        if cy > 0 and white[cy - 1, cx] and not bg[cy - 1, cx]:
            bg[cy - 1, cx] = True
            q.append((cy - 1, cx))
        if cy + 1 < h and white[cy + 1, cx] and not bg[cy + 1, cx]:
            bg[cy + 1, cx] = True
            q.append((cy + 1, cx))
        if cx > 0 and white[cy, cx - 1] and not bg[cy, cx - 1]:
            bg[cy, cx - 1] = True
            q.append((cy, cx - 1))
        if cx + 1 < w and white[cy, cx + 1] and not bg[cy, cx + 1]:
            bg[cy, cx + 1] = True
            q.append((cy, cx + 1))

    return bg


def process_frame(path: Path) -> Image.Image:
    im = Image.open(path).convert("RGB").crop(CROP_BOX).resize((WORK_SIZE, WORK_SIZE), Image.Resampling.LANCZOS)
    rgb = np.array(im, dtype=np.uint8)
    bg = flood_border_white(rgb)
    fringe = dilate_3x3(dilate_3x3(bg)) & ~bg

    rgba = np.zeros((WORK_SIZE, WORK_SIZE, 4), dtype=np.uint8)
    rgba[:, :, :3] = rgb
    rgba[:, :, 3] = 255
    rgba[bg] = (0, 0, 0, 0)

    lum = rgb.mean(axis=2)
    f_mask = fringe & (lum > 110.0)
    if f_mask.any():
        alpha = np.clip((252.0 - lum[f_mask]) / 142.0, 0.0, 1.0)
        # Blend away white matte toward dark ink (24, 24, 24)
        t = np.clip((lum[f_mask] - 110.0) / 142.0, 0.0, 1.0)[:, None]
        ink = np.array([24.0, 24.0, 24.0])
        rgba[f_mask, :3] = np.clip(rgb[f_mask] * (1.0 - t) + ink * t, 0, 255).astype(np.uint8)
        rgba[f_mask, 3] = np.round(alpha * 255.0).astype(np.uint8)

    return Image.fromarray(rgba, "RGBA").resize((FRAME_SIZE, FRAME_SIZE), Image.Resampling.LANCZOS)


def build_preview(frames: list[Image.Image]):
    board = Image.open(BOARD_PATH).convert("RGBA")
    # Crop 6 adjacent stone cells from board center-ish area (approx 430x80) and tile cleanly
    tile = board.crop((648, 206, 722, 285)).resize((104, 104), Image.Resampling.LANCZOS)
    raider = Image.open(RAIDER_PATH).convert("RGBA").resize((85, 85), Image.Resampling.LANCZOS)
    guard = Image.open(GUARD_PATH).convert("RGBA").resize((85, 85), Image.Resampling.LANCZOS)

    sample_indices = [0, 5, 9, 12, 14, 19]
    cell_px = 104
    pad = 44
    w = len(sample_indices) * (cell_px + 24) + pad * 2
    h = 2 * cell_px + 3 * pad
    canvas = Image.new("RGBA", (w, h), (14, 20, 27, 255))

    sword_px = int(round(cell_px * 1.75))  # 175% of cell
    for idx, f_idx in enumerate(sample_indices):
        cx = pad + idx * (cell_px + 24) + cell_px // 2
        sw_im = frames[f_idx].resize((sword_px, sword_px), Image.Resampling.LANCZOS)
        for row_idx, tok in enumerate((raider, guard)):
            cy = pad + row_idx * (cell_px + pad) + cell_px // 2
            canvas.alpha_composite(tile, (cx - cell_px // 2, cy - cell_px // 2))
            canvas.alpha_composite(tok, (cx - tok.width // 2, cy - tok.height // 2))
            canvas.alpha_composite(sw_im, (cx - sword_px // 2, cy - sword_px // 2))

    canvas.convert("RGB").save(OUT_PREVIEW, "PNG")
    print(f"Saved preview: {OUT_PREVIEW}")


if __name__ == "__main__":
    frame_paths = sorted(
        p for p in SRC_DIR.iterdir()
        if p.is_file() and not p.name.startswith(".") and p.suffix.lower() == ".png"
    )
    assert len(frame_paths) == 20, f"Expected 20 PNG frames, got {len(frame_paths)}"
    processed = [process_frame(p) for p in frame_paths]
    sheet = Image.new("RGBA", (FRAME_SIZE * len(processed), FRAME_SIZE), (0, 0, 0, 0))
    for i, fr in enumerate(processed):
        sheet.paste(fr, (i * FRAME_SIZE, 0))
    OUT_SPRITE.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(OUT_SPRITE, "WEBP", quality=88, method=6)
    print(f"Saved sprite sheet: {OUT_SPRITE} ({sheet.size[0]}x{sheet.size[1]}, {OUT_SPRITE.stat().st_size // 1024} KB)")
    build_preview(processed)
