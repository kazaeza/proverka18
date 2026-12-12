#!/usr/bin/env python3
"""Process 3 studio photos into 768x512 WebP (<= 420 KB total) and build stamp grunge alpha mask."""

from __future__ import annotations

import argparse
import os
import numpy as np
from PIL import Image, ImageFilter

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT_DIR, "public", "assets")

TARGET_W = 768
TARGET_H = 512


def center_crop_resize(img: Image.Image, target_w: int = TARGET_W, target_h: int = TARGET_H) -> Image.Image:
    rgb = img.convert("RGB")
    src_w, src_h = rgb.size
    target_ratio = target_w / target_h
    src_ratio = src_w / src_h

    if abs(src_ratio - target_ratio) > 0.01:
        if src_ratio > target_ratio:
            new_w = int(round(src_h * target_ratio))
            left = (src_w - new_w) // 2
            rgb = rgb.crop((left, 0, left + new_w, src_h))
        else:
            new_h = int(round(src_w / target_ratio))
            top = (src_h - new_h) // 2
            rgb = rgb.crop((0, top, src_w, top + new_h))

    return rgb.resize((target_w, target_h), Image.Resampling.LANCZOS)


def generate_stamp_grunge_mask(path: str, w: int = 256, h: int = 128) -> int:
    """Create a 256x128 RGBA PNG mask for realistic rubber-ink texture while preserving legibility."""
    rng = np.random.default_rng(42018)

    # Multi-scale organic paper/rubber grain
    coarse = rng.random((h // 4, w // 4), dtype=np.float32)
    coarse_img = Image.fromarray((coarse * 255).astype(np.uint8), mode="L").resize((w, h), Image.Resampling.BICUBIC)
    coarse_arr = np.asarray(coarse_img, dtype=np.float32) / 255.0

    medium = rng.random((h // 2, w // 2), dtype=np.float32)
    medium_img = Image.fromarray((medium * 255).astype(np.uint8), mode="L").resize((w, h), Image.Resampling.BILINEAR)
    medium_arr = np.asarray(medium_img, dtype=np.float32) / 255.0

    fine = rng.random((h, w), dtype=np.float32)

    # Combine octaves; keep majority opaque (200..255) with fine organic ink voids (85..175)
    combined = 0.45 * coarse_arr + 0.35 * medium_arr + 0.20 * fine

    # Subtle edge wear near top/bottom/left/right margins
    yy, xx = np.mgrid[0:h, 0:w]
    edge_dist = np.minimum(
        np.minimum(xx / (w * 0.08), (w - 1 - xx) / (w * 0.08)),
        np.minimum(yy / (h * 0.10), (h - 1 - yy) / (h * 0.10)),
    )
    edge_factor = np.clip(edge_dist, 0.72, 1.0)

    alpha = np.where(
        combined < 0.24,
        105.0 + combined * 280.0,
        215.0 + (combined - 0.24) * 52.0,
    )
    alpha = np.clip(alpha * edge_factor, 80.0, 255.0).astype(np.uint8)

    # Soften extreme single-pixel salt-and-pepper noise slightly
    alpha_img = Image.fromarray(alpha, mode="L").filter(ImageFilter.GaussianBlur(radius=0.35))

    rgba = Image.new("RGBA", (w, h), (255, 255, 255, 255))
    rgba.putalpha(alpha_img)
    rgba.save(path, format="PNG", optimize=True)
    return os.path.getsize(path)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--bag", required=True)
    parser.add_argument("--tin", required=True)
    parser.add_argument("--sponge", required=True)
    args = parser.parse_args()

    os.makedirs(OUT_DIR, exist_ok=True)

    mapping = [
        (args.bag, "bag_of_bags.webp"),
        (args.tin, "cookie_tin.webp"),
        (args.sponge, "dish_sponge.webp"),
    ]

    total_bytes = 0
    for src_path, out_name in mapping:
        with Image.open(src_path) as im:
            processed = center_crop_resize(im, TARGET_W, TARGET_H)
            out_path = os.path.join(OUT_DIR, out_name)
            processed.save(out_path, format="WEBP", quality=86, method=6)
            size = os.path.getsize(out_path)
            total_bytes += size
            print(f"{out_name}: {size / 1024:.1f} KB ({TARGET_W}x{TARGET_H})")

    mask_path = os.path.join(OUT_DIR, "stamp_grunge_mask.png")
    mask_size = generate_stamp_grunge_mask(mask_path)
    total_bytes += mask_size
    print(f"stamp_grunge_mask.png: {mask_size / 1024:.1f} KB (256x128)")
    print(f"Total public/assets size: {total_bytes / 1024:.1f} KB ({total_bytes} bytes)")

    assert total_bytes <= 420 * 1024, f"Asset budget exceeded: {total_bytes} > {420 * 1024}"


if __name__ == "__main__":
    main()
