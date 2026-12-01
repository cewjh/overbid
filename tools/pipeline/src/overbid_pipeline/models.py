from __future__ import annotations

from typing import Literal
from pydantic import BaseModel, Field, model_validator


class LocalizedText(BaseModel):
    tr: str = Field(min_length=1)
    en: str = Field(min_length=1)


class BotLines(BaseModel):
    onWin: dict[Literal["tr", "en"], list[str]]
    onOverpay: dict[Literal["tr", "en"], list[str]]
    onPass: dict[Literal["tr", "en"], list[str]]

    @model_validator(mode="after")
    def validate_locales(self) -> "BotLines":
        for group_name, group in (
            ("onWin", self.onWin),
            ("onOverpay", self.onOverpay),
            ("onPass", self.onPass),
        ):
            for lang in ("tr", "en"):
                lines = group.get(lang, [])
                if not lines:
                    raise ValueError(f"{group_name}.{lang} must contain at least one line")
        return self


class ItemSpec(BaseModel):
    id: str = Field(min_length=1)
    slug: str = Field(pattern=r"^[a-z0-9-]+$")
    name: LocalizedText
    desc: LocalizedText
    base_value: int = Field(ge=1, le=100)
    slot_key: str | None = None
    scene_x: float = Field(ge=0.0, le=100.0)
    scene_y: float = Field(ge=0.0, le=100.0)
    scene_w: float = Field(gt=0.0, le=100.0)
    z_index: int = Field(ge=1, le=100)
    synergy_tags: list[str] = Field(default_factory=list)
    anti_synergy_tags: list[str] = Field(default_factory=list)
    trap_score: int = Field(ge=0, le=100)
    bot_lines: BotLines
    r2_key: str = Field(min_length=1)

    @model_validator(mode="after")
    def validate_bounds_and_tags(self) -> "ItemSpec":
        if self.scene_x + self.scene_w > 105.0:
            raise ValueError(
                f"Item '{self.slug}' scene_x ({self.scene_x}) + scene_w ({self.scene_w}) overflows scene bounds"
            )
        overlap = set(self.synergy_tags) & set(self.anti_synergy_tags)
        if overlap:
            raise ValueError(
                f"Item '{self.slug}' has conflicting tags in synergy and anti_synergy: {overlap}"
            )
        return self


class ThemeSpec(BaseModel):
    id: str = Field(min_length=1)
    slug: str = Field(pattern=r"^[a-z0-9-]+$")
    title: LocalizedText
    desc: LocalizedText
    layout_mode: Literal["scene_slots", "ordered_slots"]
    aspect_ratio: str = Field(default="16:9", pattern=r"^\d+:\d+$")
    bg_r2_key: str = Field(min_length=1)
    items: list[ItemSpec] = Field(min_length=30, max_length=35)

    @model_validator(mode="after")
    def validate_item_quotas_and_uniqueness(self) -> "ThemeSpec":
        slugs = [item.slug for item in self.items]
        if len(slugs) != len(set(slugs)):
            raise ValueError(f"Theme '{self.slug}' contains duplicate item slugs")

        ids = [item.id for item in self.items]
        if len(ids) != len(set(ids)):
            raise ValueError(f"Theme '{self.slug}' contains duplicate item ids")

        cheap_or_trap = sum(
            1 for item in self.items if item.base_value <= 30 or item.trap_score >= 65
        )
        mid_tier = sum(1 for item in self.items if 31 <= item.base_value <= 69)
        star_tier = sum(1 for item in self.items if item.base_value >= 70)

        if cheap_or_trap < 5:
            raise ValueError(
                f"Theme '{self.slug}' needs >=5 cheap/trap items (got {cheap_or_trap})"
            )
        if mid_tier < 12:
            raise ValueError(
                f"Theme '{self.slug}' needs >=12 mid-tier items (got {mid_tier})"
            )
        if star_tier < 8:
            raise ValueError(
                f"Theme '{self.slug}' needs >=8 star items (got {star_tier})"
            )

        if self.layout_mode == "scene_slots":
            missing_slots = [i.slug for i in self.items if not i.slot_key]
            if missing_slots:
                raise ValueError(
                    f"scene_slots theme '{self.slug}' items missing slot_key: {missing_slots[:3]}"
                )

        return self


class ThemeBatchResponse(BaseModel):
    themes: list[ThemeSpec] = Field(min_length=1)
