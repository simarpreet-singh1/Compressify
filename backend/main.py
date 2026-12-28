"""
Optional FastAPI + Pillow image compression backend for Compressify.

Compressify runs 100% client-side by default for privacy. This backend is
optional and provides Pillow-powered compression (including TIFF/ICO support,
Lanczos resampling, progressive JPEG, PNG palette quantization, and optional
EXIF preservation).
"""

from __future__ import annotations

import io
import os
import re
from pathlib import Path
from typing import Optional
from urllib.parse import quote

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from PIL import Image, ImageColor, ImageOps, __version__ as PILLOW_VERSION

MAX_UPLOAD_MB = float(os.getenv("MAX_UPLOAD_MB", "50"))
MAX_UPLOAD_BYTES = int(MAX_UPLOAD_MB * 1024 * 1024)
CORS_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
    ).split(",")
    if origin.strip()
]

SUPPORTED_OUTPUT_MIMES = {
    "image/jpeg": ("JPEG", "jpg"),
    "image/png": ("PNG", "png"),
    "image/webp": ("WEBP", "webp"),
}

FORMAT_TO_MIME = {
    "JPEG": "image/jpeg",
    "JPG": "image/jpeg",
    "PNG": "image/png",
    "WEBP": "image/webp",
    "GIF": "image/gif",
    "BMP": "image/bmp",
    "TIFF": "image/tiff",
    "ICO": "image/x-icon",
    "AVIF": "image/avif",
}

app = FastAPI(title="Compressify Pillow API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
    expose_headers=[
        "X-Output-Width",
        "X-Output-Height",
        "X-Output-Filename",
        "X-Kept-Original",
    ],
)


def sanitize_filename(name: str) -> str:
    base = Path(name).name
    cleaned = re.sub(r'[<>:"/\\|?*\x00-\x1f]', "_", base).lstrip(".").strip()
    return cleaned or "image"


def parse_bool(value: str) -> bool:
    return value.strip().lower() in {"1", "true", "yes", "on"}


def parse_bg_color(value: str) -> tuple[int, int, int]:
    try:
        rgb = ImageColor.getrgb(value.strip() or "#ffffff")
        return (rgb[0], rgb[1], rgb[2])
    except ValueError:
        return (255, 255, 255)


def compute_target_size(
    src_w: int,
    src_h: int,
    resize_mode: str,
    max_width: Optional[int],
    max_height: Optional[int],
    percentage: int,
    keep_aspect_ratio: bool,
) -> tuple[int, int]:
    if resize_mode == "percentage":
        pct = max(10, min(100, percentage)) / 100.0
        return (max(1, round(src_w * pct)), max(1, round(src_h * pct)))

    if resize_mode == "dimensions":
        mw = max_width if max_width and max_width > 0 else None
        mh = max_height if max_height and max_height > 0 else None
        if not mw and not mh:
            return (src_w, src_h)

        if keep_aspect_ratio:
            scale = 1.0
            if mw and mh:
                scale = min(mw / src_w, mh / src_h, 1.0)
            elif mw:
                scale = min(mw / src_w, 1.0)
            elif mh:
                scale = min(mh / src_h, 1.0)
            return (max(1, round(src_w * scale)), max(1, round(src_h * scale)))

        return (max(1, mw or src_w), max(1, mh or src_h))

    return (src_w, src_h)


def resolve_output_mime(src_format: Optional[str], requested: str) -> str:
    if requested in SUPPORTED_OUTPUT_MIMES:
        return requested
    src_mime = FORMAT_TO_MIME.get((src_format or "").upper(), "")
    if src_mime in SUPPORTED_OUTPUT_MIMES:
        return src_mime
    return "image/webp"


@app.get("/api/health")
def health_check() -> dict:
    return {
        "status": "ok",
        "engine": "pillow",
        "pillow_version": PILLOW_VERSION,
        "supported_formats": sorted(FORMAT_TO_MIME.keys()),
        "max_upload_mb": MAX_UPLOAD_MB,
    }


@app.post("/api/compress-image")
async def compress_image(
    file: UploadFile = File(...),
    quality: int = Form(80),
    output_format: str = Form("original"),
    resize_mode: str = Form("none"),
    max_width: Optional[int] = Form(None),
    max_height: Optional[int] = Form(None),
    percentage: int = Form(100),
    keep_aspect_ratio: str = Form("true"),
    keep_original_if_larger: str = Form("true"),
    strip_metadata: str = Form("true"),
    jpeg_background: str = Form("#ffffff"),
) -> Response:
    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(raw_bytes) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=413,
            detail=f"File exceeds the {MAX_UPLOAD_MB:.0f} MB server upload limit.",
        )

    safe_name = sanitize_filename(file.filename or "image")
    keep_ar = parse_bool(keep_aspect_ratio)
    keep_orig = parse_bool(keep_original_if_larger)
    strip_meta = parse_bool(strip_metadata)
    clamped_quality = max(1, min(100, int(quality)))

    try:
        img = Image.open(io.BytesIO(raw_bytes))
        src_format = img.format
        img = ImageOps.exif_transpose(img)
    except Exception as exc:
        raise HTTPException(
            status_code=400, detail="Could not decode image file."
        ) from exc

    exif_bytes = None if strip_meta else img.info.get("exif")
    icc_profile = None if strip_meta else img.info.get("icc_profile")

    src_w, src_h = img.size
    target_w, target_h = compute_target_size(
        src_w, src_h, resize_mode, max_width, max_height, percentage, keep_ar
    )
    did_resize = (target_w, target_h) != (src_w, src_h)
    if did_resize:
        img = img.resize((target_w, target_h), Image.Resampling.LANCZOS)

    out_mime = resolve_output_mime(src_format, output_format)
    pil_format, ext = SUPPORTED_OUTPUT_MIMES[out_mime]
    src_mime = FORMAT_TO_MIME.get((src_format or "").upper(), "")
    did_convert = out_mime != src_mime

    buffer = io.BytesIO()

    if pil_format == "JPEG":
        if img.mode in ("RGBA", "LA") or (img.mode == "P" and "transparency" in img.info):
            rgba = img.convert("RGBA")
            bg = Image.new("RGB", rgba.size, parse_bg_color(jpeg_background))
            bg.paste(rgba, mask=rgba.split()[3])
            img = bg
        elif img.mode != "RGB":
            img = img.convert("RGB")

        save_kwargs: dict = {
            "format": "JPEG",
            "quality": clamped_quality,
            "optimize": True,
            "progressive": True,
        }
        if exif_bytes:
            save_kwargs["exif"] = exif_bytes
        if icc_profile:
            save_kwargs["icc_profile"] = icc_profile
        img.save(buffer, **save_kwargs)

    elif pil_format == "PNG":
        save_kwargs = {"format": "PNG", "optimize": True, "compress_level": 9}
        if clamped_quality < 98:
            # Quantize to adaptive palette for meaningful PNG size reduction
            normalized = max(1, min(97, clamped_quality)) / 97.0
            colors = max(8, min(256, round(8 + (normalized ** 1.35) * 248)))
            work = img.convert("RGBA") if img.mode not in ("RGB", "RGBA") else img
            img = work.quantize(colors=colors, method=Image.Quantize.FASTOCTREE)
        if icc_profile:
            save_kwargs["icc_profile"] = icc_profile
        img.save(buffer, **save_kwargs)

    else:  # WEBP
        if img.mode not in ("RGB", "RGBA"):
            img = img.convert("RGBA" if "A" in img.getbands() else "RGB")
        save_kwargs = {
            "format": "WEBP",
            "quality": clamped_quality,
            "method": 6,
        }
        if exif_bytes:
            save_kwargs["exif"] = exif_bytes
        if icc_profile:
            save_kwargs["icc_profile"] = icc_profile
        img.save(buffer, **save_kwargs)

    compressed_bytes = buffer.getvalue()

    if keep_orig and not did_resize and not did_convert and len(compressed_bytes) >= len(raw_bytes):
        out_bytes = raw_bytes
        out_mime = src_mime or out_mime
        out_filename = safe_name
        kept_original_flag = "true"
        out_w, out_h = src_w, src_h
    else:
        out_bytes = compressed_bytes
        stem = Path(safe_name).stem or "image"
        out_filename = f"{stem}.{ext}"
        kept_original_flag = "false"
        out_w, out_h = img.size

    return Response(
        content=out_bytes,
        media_type=out_mime,
        headers={
            "X-Output-Width": str(out_w),
            "X-Output-Height": str(out_h),
            "X-Output-Filename": quote(out_filename),
            "X-Kept-Original": kept_original_flag,
        },
    )
