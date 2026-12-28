"""Flatten an angled surface, or part a picture along a real seam. Needs: opencv-python-headless, numpy, pillow.

  python part_image.py flatten in.png flat.png --quad 120,80 900,90 1010,700 20,690 --size 2000x1000
      --quad: corners of the surface in the photo, clockwise from top left

  python part_image.py part flat.png out/half --gap 138,134,125 --tol 18
  python part_image.py part flat.png out/half --mask seam.png
      Splits along a gap that crosses the picture left to right (rotate a vertical one first).
      --gap: an average R,G,B of the gap, matched within --tol; --mask: white where the gap is.
      Writes half-a.webp (above) and half-b.webp (below), plus -tall versions turned for phones,
      and half-check.jpg on a loud color. Open the check picture before using the halves.
"""
import argparse, sys
import cv2, numpy as np
from PIL import Image


def flatten(a):
    w, h = map(int, a.size.split("x"))
    q = np.float32([list(map(float, p.split(","))) for p in a.quad])
    im = cv2.imread(a.src)
    m = cv2.getPerspectiveTransform(q, np.float32([[0, 0], [w, 0], [w, h], [0, h]]))
    out = cv2.warpPerspective(im, m, (w, h), flags=cv2.INTER_LANCZOS4)
    out = cv2.addWeighted(out, 1.5, cv2.GaussianBlur(out, (0, 0), 2), -0.5, 0)  # win back a little edge
    cv2.imwrite(a.dst, out)


def smooth(v, k=61):
    pad = np.pad(v, k // 2, mode="edge")
    med = np.median(np.lib.stride_tricks.sliding_window_view(pad, k), axis=1)
    kern = np.ones(9) / 9
    return np.convolve(np.pad(med, 4, mode="edge"), kern, mode="valid")


def part(a):
    im = cv2.imread(a.src); H, W = im.shape[:2]
    if a.mask:
        gap = cv2.resize(cv2.imread(a.mask, 0), (W, H)) > 127
    else:
        lab = cv2.cvtColor(cv2.GaussianBlur(im, (0, 0), 2.5), cv2.COLOR_BGR2LAB).astype(int)
        rgb = np.uint8([[list(map(int, a.gap.split(",")))[::-1]]])
        ref = cv2.cvtColor(rgb, cv2.COLOR_BGR2LAB)[0, 0].astype(int)
        d = lab - ref
        gap = np.sqrt((d[..., 0] * 0.5) ** 2 + d[..., 1] ** 2 + d[..., 2] ** 2) < a.tol  # lightness counts half: shadows
    gap = cv2.morphologyEx(gap.astype(np.uint8), cv2.MORPH_OPEN, np.ones((7, 7)))
    gap = cv2.morphologyEx(gap, cv2.MORPH_CLOSE, np.ones((41, 41)))
    n, lbl, st, _ = cv2.connectedComponentsWithStats(gap)
    if n < 2:
        sys.exit("No gap found. Raise --tol, or draw a --mask.")
    g = lbl == 1 + np.argmax(st[1:, cv2.CC_STAT_WIDTH])
    has = g.any(axis=0)
    if has.mean() < 0.9:
        sys.exit(f"The gap covers {has.mean():.0%} of the width; it must cross the picture. Raise --tol, or draw a --mask.")
    xs, ok = np.arange(W), np.where(has)[0]
    top = smooth(np.interp(xs, ok, g.argmax(axis=0)[ok]))
    bot = smooth(np.interp(xs, ok, (H - g[::-1].argmax(axis=0))[ok]))
    y = np.arange(H)[:, None]; rgb = cv2.cvtColor(im, cv2.COLOR_BGR2RGB)

    def half(alpha, name):
        p = Image.fromarray(np.dstack([rgb, (np.clip(alpha, 0, 1) * 255).astype(np.uint8)]), "RGBA")
        p = p.crop(p.getbbox())
        p.save(f"{a.dst}-{name}.webp", quality=80, method=6)
        return p

    A = half((top - 2 - y) / 3 + 0.5, "a"); B = half((y - bot - 2) / 3 + 0.5, "b")
    # turned a quarter left, the upper half becomes the left one
    for p, name in ((A, "a"), (B, "b")):
        t = p.transpose(Image.Transpose.ROTATE_90)
        t.save(f"{a.dst}-{name}-tall.webp", quality=76, method=6)
    c = Image.new("RGB", (W, H + 120), "#ff00c8"); c.paste(A, (0, 0), A); c.paste(B, (0, H + 120 - B.height), B)
    c.save(f"{a.dst}-check.jpg", quality=85)
    print("halves", A.size, B.size)


ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
sub = ap.add_subparsers(dest="cmd", required=True)
f = sub.add_parser("flatten"); f.add_argument("src"); f.add_argument("dst"); f.add_argument("--quad", nargs=4, required=True); f.add_argument("--size", default="2000x1000"); f.set_defaults(fn=flatten)
p = sub.add_parser("part"); p.add_argument("src"); p.add_argument("dst"); g = p.add_mutually_exclusive_group(required=True); g.add_argument("--gap"); g.add_argument("--mask"); p.add_argument("--tol", type=float, default=18); p.set_defaults(fn=part)
args = ap.parse_args(); args.fn(args)
