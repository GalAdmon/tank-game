# Puts the 40 rendered pictures of each reward into one file: python3 -I pack.py <folder of frames> <out.webp>
import sys, glob, os
from PIL import Image
src, out = sys.argv[1:3]; files = sorted(glob.glob(os.path.join(src, "*.png"))); assert len(files) == 40, len(files)
w, h = Image.open(files[0]).size; sheet = Image.new("RGBA", (w * 8, h * 5))
for i, f in enumerate(files): sheet.paste(Image.open(f).convert("RGBA"), (i % 8 * w, i // 8 * h))
sheet.save(out, "WEBP", quality=78, alpha_quality=85, method=6); print(out, sheet.size, os.path.getsize(out) // 1024, "KB")
