from __future__ import annotations

import io
from collections import deque
from pathlib import Path
from typing import Iterable

from PIL import Image

MAX_ITEM_WEBP_BYTES = 60 * 1024
MAX_BG_WEBP_BYTES = 280 * 1024


def remove_solid_background_fallback(
    image: Image.Image,
    tolerance: int = 38,
) -> Image.Image:
    """
    Removes uniform edge-connected background colors using corner sampling + BFS flood fill,
    preserving interior highlights cleanly when rembg is unavailable.
    """
    rgba = image.convert("RGBA")
    w, h = rgba.size
    pixels = rgba.load()
    if pixels is None or w == 0 or h == 0:
        return rgba

    corners = [
        pixels[0, 0][:3],
        pixels[w - 1, 0][:3],
        pixels[0, h - 1][:3],
        pixels[w - 1, h - 1][:3],
    ]
    bg_r = sum(c[0] for c in corners) // 4
    bg_g = sum(c[1] for c in corners) // 4
    bg_b = sum(c[2] for c in corners) // 4

    def is_bg(r: int, g: int, b: int) -> bool:
        return (
            abs(r - bg_r) <= tolerance
            and abs(g - bg_g) <= tolerance
            and abs(b - bg_b) <= tolerance
        )

    visited = bytearray(w * h)
    queue: deque[tuple[int, int]] = deque()

    for x in range(w):
        for y in (0, h - 1):
            idx = y * w + x
            if not visited[idx]:
                visited[idx] = 1
                queue.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            idx = y * w + x
            if not visited[idx]:
                visited[idx] = 1
                queue.append((x, y))

    while queue:
        cx, cy = queue.popleft()
        r, g, b, a = pixels[cx, cy]
        if a == 0 or is_bg(r, g, b):
            pixels[cx, cy] = (r, g, b, 0)
            for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                if 0 <= nx < w and 0 <= ny < h:
                    n_idx = ny * w + nx
                    if not visited[n_idx]:
                        visited[n_idx] = 1
                        queue.append((nx, ny))

    return rgba


_REMBG_SESSIONS: dict[str, object] = {}


def _get_rembg_session(model_name: str = "birefnet-general") -> object:
    if model_name not in _REMBG_SESSIONS:
        import onnxruntime as ort  # type: ignore
        from rembg import new_session  # type: ignore

        sess_opts = ort.SessionOptions()
        # Prevent BFC arena multi-hundred-MB preallocation failures on repeated CPU calls
        sess_opts.enable_mem_pattern = False
        sess_opts.enable_cpu_mem_arena = False
        _REMBG_SESSIONS[model_name] = new_session(model_name, sess_opts=sess_opts)
    return _REMBG_SESSIONS[model_name]


def _defringe_semi_transparent_edges(image: Image.Image) -> Image.Image:
    """
    Removes light/gray studio backdrop color spill on semi-transparent anti-aliased border pixels
    and zeroes near-transparent alpha speckles (< 12).
    """
    rgba = image.convert("RGBA")
    pixels = rgba.load()
    if pixels is None:
        return rgba
    w, h = rgba.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = pixels[x, y]
            if a < 12:
                pixels[x, y] = (0, 0, 0, 0)
            elif a < 210:
                # Subtle foreground-preserving alpha tightening to avoid soft gray/white fringe
                new_a = max(0, min(255, int((a - 12) * 255 / 198)))
                pixels[x, y] = (r, g, b, new_a)
    return rgba


def remove_background(
    image: Image.Image,
    use_rembg: bool = True,
    model_name: str = "birefnet-general",
    alpha_matting: bool = False,
) -> Image.Image:
    if use_rembg:
        candidates = (model_name, "birefnet-general-lite") if model_name == "birefnet-general" else (model_name,)
        for candidate in candidates:
            try:
                from rembg import remove  # type: ignore

                session = _get_rembg_session(candidate)
                out = remove(
                    image.convert("RGBA"),
                    session=session,
                    post_process_mask=True,
                    alpha_matting=alpha_matting,
                    alpha_matting_foreground_threshold=240,
                    alpha_matting_background_threshold=10,
                    alpha_matting_erode_size=8,
                )
                if isinstance(out, Image.Image):
                    return _defringe_semi_transparent_edges(out)
                return _defringe_semi_transparent_edges(Image.open(io.BytesIO(out)).convert("RGBA"))
            except Exception as exc:
                print(f"[process_assets] rembg ({candidate}) failed: {exc}", flush=True)
    return remove_solid_background_fallback(image)


def crop_alpha_bounds(image: Image.Image, padding: int = 4) -> Image.Image:
    rgba = image.convert("RGBA")
    bbox = rgba.getbbox()
    if bbox is None:
        return rgba
    x0 = max(0, bbox[0] - padding)
    y0 = max(0, bbox[1] - padding)
    x1 = min(rgba.width, bbox[2] + padding)
    y1 = min(rgba.height, bbox[3] + padding)
    return rgba.crop((x0, y0, x1, y1))


def encode_webp_under_limit(
    image: Image.Image,
    max_bytes: int = MAX_ITEM_WEBP_BYTES,
    max_dim: int = 512,
) -> bytes:
    working = image.copy()
    if working.width > max_dim or working.height > max_dim:
        working.thumbnail((max_dim, max_dim), Image.Resampling.LANCZOS)

    for scale in (1.0, 0.85, 0.7, 0.55):
        candidate = working
        if scale < 1.0:
            new_w = max(32, int(working.width * scale))
            new_h = max(32, int(working.height * scale))
            candidate = working.resize((new_w, new_h), Image.Resampling.LANCZOS)

        for quality in (86, 76, 66, 56, 46):
            buf = io.BytesIO()
            candidate.save(buf, format="WEBP", quality=quality, method=6)
            data = buf.getvalue()
            if len(data) <= max_bytes:
                return data

    # Final compact fallback
    buf = io.BytesIO()
    working.save(buf, format="WEBP", quality=40, method=6)
    return buf.getvalue()


def slice_grid_sheet(
    sheet_path: Path,
    rows: int,
    cols: int,
    slugs: Iterable[str],
    output_dir: Path,
    use_rembg: bool = True,
) -> list[Path]:
    sheet = Image.open(sheet_path).convert("RGBA")
    cell_w = sheet.width // cols
    cell_h = sheet.height // rows
    output_dir.mkdir(parents=True, exist_ok=True)

    written: list[Path] = []
    for idx, slug in enumerate(slugs):
        if idx >= rows * cols:
            break
        r = idx // cols
        c = idx % cols
        # Trim 2% cell edge margin to prevent grid border bleeding
        pad_x = max(2, int(cell_w * 0.02))
        pad_y = max(2, int(cell_h * 0.02))
        crop_box = (
            c * cell_w + pad_x,
            r * cell_h + pad_y,
            (c + 1) * cell_w - pad_x,
            (r + 1) * cell_h - pad_y,
        )
        cell = sheet.crop(crop_box)
        cut = remove_background(cell, use_rembg=use_rembg, alpha_matting=True)
        cropped = crop_alpha_bounds(cut)
        webp_bytes = encode_webp_under_limit(cropped, max_bytes=MAX_ITEM_WEBP_BYTES)
        out_path = output_dir / f"{slug}.webp"
        out_path.write_bytes(webp_bytes)
        written.append(out_path)
    return written


def process_background_image(
    src_path: Path,
    dest_path: Path,
    max_width: int = 1280,
) -> Path:
    img = Image.open(src_path).convert("RGB")
    if img.width > max_width:
        ratio = max_width / img.width
        img = img.resize(
            (max_width, max(1, int(img.height * ratio))),
            Image.Resampling.LANCZOS,
        )
    dest_path.parent.mkdir(parents=True, exist_ok=True)
    webp_bytes = encode_webp_under_limit(
        img,
        max_bytes=MAX_BG_WEBP_BYTES,
        max_dim=max_width,
    )
    dest_path.write_bytes(webp_bytes)
    return dest_path
