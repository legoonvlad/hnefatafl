from pathlib import Path
from PIL import Image, ImageDraw
import importlib.util

ROOT = Path(r"D:\AI Agents\Codex\Hnefatafl\v4")
RAW_DIR = ROOT / "output" / "nb3-raw"
VAR_DIR = ROOT / "output" / "variants"
ASSETS_DIR = ROOT / "public" / "assets"
COMPARE_OUT = Path(r"C:\Users\Vlad\.gemini\antigravity\brain\714631b0-eaeb-4d9c-9abd-fdc4d6cdd495\raider-burgundy-raven-v4.png")

spec = importlib.util.spec_from_file_location("process_assets", ROOT / "scripts" / "process-assets.py")
pa = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pa)

VAR_DIR.mkdir(parents=True, exist_ok=True)

VARIANTS = [
    ("raider_burgundy_ivory", "raider-burgundy-ivory.webp", "1: Oxblood+Ivory"),
    ("raider_burgundy_slate", "raider-burgundy-slate.webp", "2: Burgundy+Slate"),
    ("raider_burgundy_bronze", "raider-burgundy-bronze.webp", "3: Wine+Bronze"),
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

board = Image.open(ASSETS_DIR / "board-barrow.webp").convert("RGBA")
crop = board.crop((740, 410, 1180, 650)).resize((580, 320), Image.Resampling.LANCZOS)
tok_guard = Image.open(ASSETS_DIR / "token-guard.webp").convert("RGBA").resize((120, 120), Image.Resampling.LANCZOS)
tok_king = Image.open(ASSETS_DIR / "token-king.webp").convert("RGBA").resize((120, 120), Image.Resampling.LANCZOS)

sheet = Image.new("RGB", (1792, 348), (22, 6, 11))
draw = ImageDraw.Draw(sheet)

for idx, (var_path, label) in enumerate(extracted):
    ox = 14 + idx * 594
    oy = 14
    tile = crop.copy()
    tok_raider = Image.open(var_path).convert("RGBA").resize((120, 120), Image.Resampling.LANCZOS)
    tile.alpha_composite(tok_raider, (80, 100))
    tile.alpha_composite(tok_guard, (230, 100))
    tile.alpha_composite(tok_king, (380, 100))
    sheet.paste(tile.convert("RGB"), (ox, oy))
    draw.rectangle((ox + 12, oy + 12, ox + 178, oy + 42), fill=(22, 6, 11), outline=(216, 178, 106))
    draw.text((ox + 20, oy + 20), label, fill=(241, 228, 204))

sheet.save(COMPARE_OUT, "PNG")
print(f"Saved burgundy raven comparison sheet: {COMPARE_OUT}")
