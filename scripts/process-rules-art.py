from pathlib import Path
from PIL import Image

ROOT = Path(r"D:\AI Agents\Codex\Hnefatafl\v6")
RAW_DIR = ROOT / "output" / "nb3-raw"
OUT_DIR = ROOT / "public" / "assets"

RULES = [
    ("rule_01_goal", "rule-01.webp"),
    ("rule_02_move", "rule-02.webp"),
    ("rule_03_capture", "rule-03.webp"),
    ("rule_04_shieldwall", "rule-04.webp"),
    ("rule_05_king", "rule-05.webp"),
    ("rule_06_edgefort", "rule-06.webp"),
]

def find_raw(stem: str) -> Path:
    for ext in (".jpeg", ".jpg", ".png", ".webp"):
        p = RAW_DIR / f"{stem}{ext}"
        if p.exists():
            return p
    raise FileNotFoundError(f"Missing raw asset {stem} in {RAW_DIR}")

for raw_stem, out_name in RULES:
    im = Image.open(find_raw(raw_stem)).convert("RGB")
    w, h = im.size
    target_ratio = 800 / 480
    cur_ratio = w / h
    if cur_ratio > target_ratio:
        new_w = int(round(h * target_ratio))
        left = (w - new_w) // 2
        im = im.crop((left, 0, left + new_w, h))
    elif cur_ratio < target_ratio:
        new_h = int(round(w / target_ratio))
        top = (h - new_h) // 2
        im = im.crop((0, top, w, top + new_h))
    im = im.resize((800, 480), Image.Resampling.LANCZOS)
    dst = OUT_DIR / out_name
    im.save(dst, "WEBP", quality=84, method=6)
    print(f"Saved rule art: {dst} ({dst.stat().st_size // 1024} KB)")
