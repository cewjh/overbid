from __future__ import annotations

import json
import subprocess
from pathlib import Path

from .models import ThemeBatchResponse, ThemeSpec


def _sql_quote(value: str | None) -> str:
    if value is None:
        return "NULL"
    escaped = value.replace("'", "''")
    return f"'{escaped}'"


def generate_d1_seed_sql(themes: list[ThemeSpec], created_at_ms: int = 1700000000000) -> str:
    lines: list[str] = [
        "-- Auto-generated idempotent D1 seed SQL for overbid MVP themes",
    ]

    for theme in themes:
        lines.append(
            "INSERT INTO themes (id, slug, title_tr, title_en, desc_tr, desc_en, layout_mode, aspect_ratio, bg_r2_key, is_active, created_at) "
            f"VALUES ({_sql_quote(theme.id)}, {_sql_quote(theme.slug)}, {_sql_quote(theme.title.tr)}, {_sql_quote(theme.title.en)}, "
            f"{_sql_quote(theme.desc.tr)}, {_sql_quote(theme.desc.en)}, {_sql_quote(theme.layout_mode)}, "
            f"{_sql_quote(theme.aspect_ratio)}, {_sql_quote(theme.bg_r2_key)}, 1, {created_at_ms}) "
            "ON CONFLICT(id) DO UPDATE SET "
            "slug=excluded.slug, title_tr=excluded.title_tr, title_en=excluded.title_en, "
            "desc_tr=excluded.desc_tr, desc_en=excluded.desc_en, layout_mode=excluded.layout_mode, "
            "aspect_ratio=excluded.aspect_ratio, bg_r2_key=excluded.bg_r2_key, is_active=1;"
        )

        for item in theme.items:
            syn_json = json.dumps(item.synergy_tags, ensure_ascii=False)
            anti_json = json.dumps(item.anti_synergy_tags, ensure_ascii=False)
            bot_json = item.bot_lines.model_dump_json()
            lines.append(
                "INSERT INTO items (id, theme_id, slug, name_tr, name_en, desc_tr, desc_en, base_value, slot_key, scene_x, scene_y, scene_w, z_index, synergy_tags_json, anti_synergy_tags_json, trap_score, bot_lines_json, r2_key) "
                f"VALUES ({_sql_quote(item.id)}, {_sql_quote(theme.id)}, {_sql_quote(item.slug)}, "
                f"{_sql_quote(item.name.tr)}, {_sql_quote(item.name.en)}, {_sql_quote(item.desc.tr)}, {_sql_quote(item.desc.en)}, "
                f"{item.base_value}, {_sql_quote(item.slot_key)}, {item.scene_x}, {item.scene_y}, {item.scene_w}, {item.z_index}, "
                f"{_sql_quote(syn_json)}, {_sql_quote(anti_json)}, {item.trap_score}, {_sql_quote(bot_json)}, {_sql_quote(item.r2_key)}) "
                "ON CONFLICT(id) DO UPDATE SET "
                "theme_id=excluded.theme_id, slug=excluded.slug, name_tr=excluded.name_tr, name_en=excluded.name_en, "
                "desc_tr=excluded.desc_tr, desc_en=excluded.desc_en, base_value=excluded.base_value, slot_key=excluded.slot_key, "
                "scene_x=excluded.scene_x, scene_y=excluded.scene_y, scene_w=excluded.scene_w, z_index=excluded.z_index, "
                "synergy_tags_json=excluded.synergy_tags_json, anti_synergy_tags_json=excluded.anti_synergy_tags_json, "
                "trap_score=excluded.trap_score, bot_lines_json=excluded.bot_lines_json, r2_key=excluded.r2_key;"
            )

    return "\n".join(lines) + "\n"


def export_seed_from_json(themes_json_path: Path, sql_out_path: Path) -> Path:
    batch = ThemeBatchResponse.model_validate_json(
        themes_json_path.read_text(encoding="utf-8")
    )
    sql = generate_d1_seed_sql(batch.themes)
    sql_out_path.parent.mkdir(parents=True, exist_ok=True)
    sql_out_path.write_text(sql, encoding="utf-8")
    return sql_out_path


def upload_directory_to_r2(
    local_root: Path,
    bucket: str = "overbid-assets",
    wrangler_cwd: Path | None = None,
    dry_run: bool = False,
) -> list[tuple[Path, str]]:
    uploaded: list[tuple[Path, str]] = []
    files = sorted(p for p in local_root.rglob("*.webp") if p.is_file())
    for file_path in files:
        key = file_path.relative_to(local_root).as_posix()
        uploaded.append((file_path, key))
        if dry_run:
            continue
        cmd = [
            "pnpm",
            "exec",
            "wrangler",
            "r2",
            "object",
            "put",
            f"{bucket}/{key}",
            "--file",
            str(file_path),
            "--content-type",
            "image/webp",
            "--remote",
        ]
        subprocess.run(
            cmd,
            cwd=str(wrangler_cwd or Path.cwd()),
            check=True,
            shell=True,
        )
    return uploaded
