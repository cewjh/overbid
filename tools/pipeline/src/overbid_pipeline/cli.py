from __future__ import annotations

import argparse
import json
from pathlib import Path

from .generate_theme import generate_theme_batch
from .models import ThemeBatchResponse
from .process_assets import process_background_image, slice_grid_sheet
from .publish import export_seed_from_json, upload_directory_to_r2


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="overbid-pipeline")
    sub = parser.add_subparsers(dest="command", required=True)

    gen = sub.add_parser("generate-theme", help="Generate a single theme JSON via Gemini")
    gen.add_argument("--slug", required=True)
    gen.add_argument("--concept", required=True)
    gen.add_argument("--layout-mode", choices=["scene_slots", "ordered_slots"], default="scene_slots")
    gen.add_argument("--count", type=int, default=32)
    gen.add_argument("--out", type=Path, required=True)

    proc = sub.add_parser("process-assets", help="Slice grid sheet or optimize background into WebP")
    proc.add_argument("--sheet", type=Path)
    proc.add_argument("--bg", type=Path)
    proc.add_argument("--rows", type=int, default=4)
    proc.add_argument("--cols", type=int, default=4)
    proc.add_argument("--slugs", nargs="*", default=[])
    proc.add_argument("--out-dir", type=Path, required=True)
    proc.add_argument("--no-rembg", action="store_true")

    exp = sub.add_parser("export-seed", help="Export idempotent D1 seed SQL from themes JSON")
    exp.add_argument("--in-json", type=Path, required=True)
    exp.add_argument("--out-sql", type=Path, required=True)

    up = sub.add_parser("upload-r2", help="Upload WebP tree to Cloudflare R2")
    up.add_argument("--dir", type=Path, required=True)
    up.add_argument("--bucket", default="overbid-assets")
    up.add_argument("--wrangler-cwd", type=Path, default=Path("../../apps/web"))
    up.add_argument("--dry-run", action="store_true")

    val = sub.add_parser("validate", help="Validate themes.json against Pydantic schemas")
    val.add_argument("themes_json", type=Path)

    args = parser.parse_args(argv)

    if args.command == "generate-theme":
        theme = generate_theme_batch(
            slug=args.slug,
            concept=args.concept,
            layout_mode=args.layout_mode,
            item_count=args.count,
        )
        args.out.parent.mkdir(parents=True, exist_ok=True)
        args.out.write_text(theme.model_dump_json(indent=2), encoding="utf-8")
        print(f"Wrote theme '{theme.slug}' ({len(theme.items)} items) -> {args.out}")
        return 0

    if args.command == "process-assets":
        if args.bg:
            out_bg = process_background_image(args.bg, args.out_dir / "bg.webp")
            print(f"Processed background -> {out_bg} ({out_bg.stat().st_size} bytes)")
        if args.sheet:
            written = slice_grid_sheet(
                args.sheet,
                rows=args.rows,
                cols=args.cols,
                slugs=args.slugs,
                output_dir=args.out_dir / "items",
                use_rembg=not args.no_rembg,
            )
            print(f"Sliced {len(written)} item WebPs -> {args.out_dir / 'items'}")
        return 0

    if args.command == "export-seed":
        out = export_seed_from_json(args.in_json, args.out_sql)
        print(f"Exported D1 seed SQL -> {out}")
        return 0

    if args.command == "upload-r2":
        items = upload_directory_to_r2(
            local_root=args.dir,
            bucket=args.bucket,
            wrangler_cwd=args.wrangler_cwd,
            dry_run=args.dry_run,
        )
        print(f"Prepared/uploaded {len(items)} WebP assets to R2 bucket '{args.bucket}'")
        return 0

    if args.command == "validate":
        raw = json.loads(args.themes_json.read_text(encoding="utf-8"))
        batch = ThemeBatchResponse.model_validate(raw)
        total_items = sum(len(t.items) for t in batch.themes)
        print(f"Validated {len(batch.themes)} themes with {total_items} total items.")
        return 0

    return 1


if __name__ == "__main__":
    raise SystemExit(main())
