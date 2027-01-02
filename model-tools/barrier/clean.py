# Takes the graffiti and the town's stamps off the picture of the scanned barrier (Gal 2027-01-02). Run: python3 clean.py <picture> <out picture>
# Only inside hand-drawn frames, so the concrete's own stains and pores stay: what is darker than its surroundings, or red, is filled from around it,
# and gets back the fine grain of a clean part of the same side (moved along the barrier, so rain streaks keep their height).
import sys, cv2, numpy as np
im = cv2.imread(sys.argv[1], cv2.IMREAD_UNCHANGED); img = im[:, :, :3].copy(); H, W = img.shape[:2]
lab = cv2.cvtColor(img, cv2.COLOR_BGR2LAB).astype(np.int16); L = lab[:, :, 0].astype(np.uint8)
dark = cv2.morphologyEx(L, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (25, 25))).astype(np.int16) - L
red = lab[:, :, 1] - cv2.blur(lab[:, :, 1].astype(np.float32), (91, 91))
# x0, y0, x1, y1, how much darker counts
FRAMES = [(22, 60, 146, 312, 13), (64, 318, 186, 585, 17), (24, 298, 74, 458, 11), (518, 250, 562, 378, 11), (490, 422, 562, 576, 13), (656, 28, 742, 655, 11), (812, 92, 884, 715, 11)]
mask = np.zeros((H, W), np.uint8)
for x0, y0, x1, y1, t in FRAMES:
    m = ((dark[y0:y1, x0:x1] > t) | (red[y0:y1, x0:x1] > 4)).astype(np.uint8)
    n, lb, st, _ = cv2.connectedComponentsWithStats(m, connectivity=8); m = np.isin(lb, [i for i in range(1, n) if st[i, 4] >= 12]).astype(np.uint8) # single pores are left alone
    mask[y0:y1, x0:x1] |= m
mask = cv2.dilate(mask, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7)))
fill = cv2.inpaint(img, mask, 5, cv2.INPAINT_TELEA).astype(np.float32)
fill = np.where(mask[:, :, None] > 0, cv2.GaussianBlur(fill, (0, 0), 2.5), fill)
base = cv2.inpaint(img, mask, 3, cv2.INPAINT_TELEA).astype(np.float32); grain = base - cv2.GaussianBlur(base, (0, 0), 2.5); grain = np.clip(grain, -11, 11); free = cv2.dilate(mask, np.ones((9, 9), np.uint8)) == 0
need = mask > 0; add = np.zeros_like(grain)
for dy in (150, -150, 97, -97, 223, -223, 311, -311, 47, -47, 400, -400, 510, -510, 23, -23): # the nearest clean place at the same height on the barrier
    g, f = np.roll(grain, dy, 0), np.roll(free & (L > 90), dy, 0); take = need & f; add[take] = g[take]; need &= ~take
out = np.clip(fill + add, 0, 255); k = cv2.GaussianBlur((mask > 0).astype(np.float32), (0, 0), 1.0)[:, :, None]; k = np.where(mask[:, :, None] > 0, 1, k * 0)
cv2.imwrite(sys.argv[2], np.where(k > 0, out, img).astype(np.uint8)); print('cleaned', int((mask > 0).sum()), 'left without grain', int(need.sum()))
