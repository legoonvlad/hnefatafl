from pathlib import Path
from PIL import Image, ImageDraw
import importlib.util

ROOT = Path(r"D:\AI Agents\Codex\Hnefatafl\v4")
RAW_DIR = ROOT / "output" / "nb3-raw"
VAR_DIR = ROOT / "output" / "variants"
ASSETS_DIR = ROOT / "public" / "assets"
COMPARE_OUT = Path(r"C:\Users\Vlad\.gemini\antigravity\brain\714631b0-eaeb-4d9c-9abd-fdc4d6cdd495\raider-variants-v4.png")

spec = importlib.util.spec_from_file_location("process_assets", ROOT / "scripts" / "process-assets.py")
pa = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pa)

VAR_DIR.mkdir(parents=True, exist_ok=True)

VARIANTS = [
    ("raider_v4_axes", "raider-axes.webp", "A: Топоры"),
    ("raider_v4_raven", "raider-raven.webp", "B: Ворон"),
    ("raider_v4_helm", "raider-helm.webp", "C: Шлем"),
    ("raider_v4_spear", "raider-spear.webp", "D: Копья"),
]

def find_raw(stem: str) -> Path:
    for ext in (".jpeg", ".jpg", ".png", ".webp"):
        p = RAW_DIR / f"{stem}{ext}"
        if p.exists():
            return p
    raise FileNotFoundError(f"Missing raw asset {stem} in {RAW_DIR}")

extracted = []
for raw_stem, out_name, label in VARIANTS:
    dst = VAR_DIR / out_name
    pa.extract_circular_token(find_raw(raw_stem), dst, 512)
    extracted.append((dst, label))

# Build 2x2 comparison on real board-barrow.webp cells alongside guard & king
board = Image.open(ASSETS_DIR / "board-barrow.webp").convert("RGBA")
# Center crop of the stone grid around throne (1920x1080 -> 440x240)
crop = board.crop((740, 410, 1180, 650)).resize((620, 340), Image.Resampling.LANCZOS)
tok_guard = Image.open(ASSETS_DIR / "token-guard.webp").convert("RGBA").resize((124, 124), Image.Resampling.LANCZOS)
tok_king = Image.open(ASSETS_DIR / "token-king.webp").convert("RGBA").resize((124, 124), Image.Resampling.LANCZOS)

sheet = Image.new("RGB", (1280, 740), (22, 6, 11))
draw = ImageDraw.Draw(sheet)

for idx, (var_path, label) in enumerate(extracted):
    gx = idx % 2
    gy = idx // 2
    ox = 14 + gx * 632
    oy = 14 + gy * 356
    tile = crop.copy()
    tok_raider = Image.open(var_path).convert("RGBA").resize((124, 124), Image.Resampling.LANCZOS)
    tile.alpha_composite(tok_raider, (96, 108))
    tile.alpha_composite(tok_guard, (248, 108))
    tile.alpha_composite(tok_king, (400, 108))
    sheet.paste(tile.convert("RGB"), (ox, oy))
    draw.rectangle((ox + 12, oy + 12, ox + 170, oy + 44), fill=(22, 6, 11), outline=(216, 178, 106))
    draw.text((ox + 22, oy + 20), label, fill=(241, 228, 204))

sheet.save(COMPARE_OUT, "PNG")
print(f"Saved comparison sheet: {COMPARE_OUT}")
