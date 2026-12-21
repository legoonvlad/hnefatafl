from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(r"d:\AI Agents\Codex\Hnefatafl\v6")
RAW_DIR = ROOT / "output" / "nb3-raw"
ASSETS_DIR = ROOT / "public" / "assets"
OUT_DIR = ROOT / "output"


def process_brush_mask(src_path: Path, out_path: Path, target_w: int) -> Image.Image:
    im = Image.open(src_path).convert("RGB")
    arr = np.asarray(im, dtype=np.float32)

    # Luminance from white background (255 = transparent, darker ink = opaque)
    lum = 0.299 * arr[:, :, 0] + 0.587 * arr[:, :, 1] + 0.114 * arr[:, :, 2]

    # Smooth continuous alpha with clean white cutoff + rich opaque core
    raw_alpha = np.clip((248.0 - lum) / 195.0, 0.0, 1.0)
    alpha = np.where(raw_alpha < 0.02, 0.0, np.clip(np.power(raw_alpha, 0.72) * 248.0, 0.0, 246.0))

    # Remap RGB strictly to deep dark burgundy tones (zero white/grey halo!)
    # ink_t: 0 at light edge, 1 at deepest core
    ink_t = np.clip((240.0 - lum) / 215.0, 0.0, 1.0)
    # Dark burgundy palette: #3d1220 -> #260812 -> #18040b
    r = 61.0 - ink_t * 37.0
    g = 18.0 - ink_t * 14.0
    b = 32.0 - ink_t * 21.0

    rgba = np.stack([r, g, b, alpha], axis=-1).astype(np.uint8)
    out = Image.fromarray(rgba, "RGBA")

    # Tightly crop to non-transparent bounding box with 2% breathing margin
    bbox = out.getbbox()
    if bbox:
        x0, y0, x1, y1 = bbox
        pad_x = max(8, int((x1 - x0) * 0.02))
        pad_y = max(8, int((y1 - y0) * 0.02))
        out = out.crop((
            max(0, x0 - pad_x),
            max(0, y0 - pad_y),
            min(out.width, x1 + pad_x),
            min(out.height, y1 + pad_y),
        ))

    scale = target_w / out.width
    target_h = max(1, int(round(out.height * scale)))
    out = out.resize((target_w, target_h), Image.Resampling.LANCZOS)
    out.save(out_path, "WEBP", quality=90, method=6)
    print(f"Saved {out_path} ({out.width}x{out.height})")
    return out


def main() -> None:
    card = process_brush_mask(RAW_DIR / "plaque_card_raw.jpeg", ASSETS_DIR / "plaque-card.webp", 720)
    btn = process_brush_mask(RAW_DIR / "plaque_btn_raw.jpeg", ASSETS_DIR / "plaque-btn.webp", 640)

    # Preview on dark Nordic forest slate background to verify zero white halos
    bg = Image.new("RGBA", (820, 760), (24, 30, 28, 255))
    bg.alpha_composite(card.resize((520, int(520 * card.height / card.width)), Image.Resampling.LANCZOS), (150, 40))
    bg.alpha_composite(btn.resize((520, int(520 * btn.height / btn.width)), Image.Resampling.LANCZOS), (150, 500))
    preview = OUT_DIR / "brush-plaques-check.png"
    bg.convert("RGB").save(preview)
    print(f"Saved preview: {preview}")


if __name__ == "__main__":
    main()
