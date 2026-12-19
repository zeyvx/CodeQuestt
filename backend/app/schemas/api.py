"""Pydantic v2 request and validation schemas for CODEQUEST API."""

from __future__ import annotations

import re
from typing import Literal

from pydantic import BaseModel, Field, field_validator

USERNAME_RE = re.compile(r"^[a-zA-Z0-9_]{3,24}$")


class RegisterRequest(BaseModel):
    username: str = Field(..., min_length=3, max_length=24)
    email: str | None = Field(default=None, max_length=120)
    password: str = Field(..., min_length=6, max_length=128)
    confirm_password: str = Field(..., min_length=6, max_length=128)
    accept_terms: bool

    @field_validator("username")
    @classmethod
    def check_username(cls, v: str) -> str:
        v = v.strip()
        if not USERNAME_RE.match(v):
            raise ValueError("Имя пользователя может содержать только латинские буквы, цифры и _ (3–24 символа).")
        return v

    @field_validator("email")
    @classmethod
    def check_email(cls, v: str | None) -> str | None:
        if v is None:
            return None
        v = v.strip()
        if not v:
            return None
        if "@" not in v or "." not in v.split("@")[-1]:
            raise ValueError("Некорректный формат email.")
        return v


class LoginRequest(BaseModel):
    username: str = Field(..., min_length=1, max_length=64)
    password: str = Field(..., min_length=1, max_length=128)


class AdminBootstrapRequest(BaseModel):
    username: str = Field(..., min_length=3, max_length=24)
    password: str = Field(..., min_length=8, max_length=128)
    bootstrap_token: str | None = Field(default=None)

    @field_validator("username")
    @classmethod
    def check_username(cls, v: str) -> str:
        v = v.strip()
        if not USERNAME_RE.match(v):
            raise ValueError("Имя администратора: 3–24 латинских символа, цифр или _.")
        return v


class ProfileUpdateRequest(BaseModel):
    display_name: str | None = Field(default=None, min_length=2, max_length=32)
    bio: str | None = Field(default=None, max_length=240)
    onboarding_completed: bool | None = None


class LevelRunRequest(BaseModel):
    code: str = Field(..., max_length=8000)
    hints_used: int = Field(default=0, ge=0, le=3)
    study_seconds_delta: int = Field(default=0, ge=0, le=120)


class HintRequest(BaseModel):
    tier: int = Field(..., ge=1, le=3)


class QuizSubmitRequest(BaseModel):
    answer: int | list[int]


class PurchaseRequest(BaseModel):
    skin_id: int = Field(..., gt=0)


class EquipRequest(BaseModel):
    skin_id: int | None = Field(default=None, gt=0)
    glow_color: str | None = Field(default=None, pattern=r"^#[0-9A-Fa-f]{6}$")
    accessory_visor: Literal["standard", "tactical", "cyber", "holo"] | None = None
    accessory_crest: Literal["none", "antenna", "wings", "crown", "halo"] | None = None
    trail_effect: Literal["pulse", "spark", "matrix", "plasma"] | None = None


class FavoriteRequest(BaseModel):
    skin_id: int = Field(..., gt=0)
    is_favorite: bool


class SettingsUpdateRequest(BaseModel):
    theme: Literal["dark", "light", "system"] | None = None
    language: Literal["ru", "en", "uz"] | None = None
    music_enabled: bool | None = None
    sfx_enabled: bool | None = None
    master_volume: float | None = Field(default=None, ge=0.0, le=1.0)
    reduced_motion: bool | None = None
    high_contrast: bool | None = None
    text_scale: Literal["normal", "large"] | None = None
    public_profile: bool | None = None
    show_in_leaderboard: bool | None = None


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(..., min_length=1, max_length=128)
    new_password: str = Field(..., min_length=6, max_length=128)


class DeleteAccountRequest(BaseModel):
    password: str = Field(..., min_length=1, max_length=128)


class AdminUserUpdateRequest(BaseModel):
    is_blocked: bool


class AdminWorldCreateRequest(BaseModel):
    slug: str = Field(..., min_length=2, max_length=64)
    order_index: int = Field(..., ge=1, le=99)
    title_ru: str = Field(..., min_length=2, max_length=80)
    title_en: str = Field(..., min_length=2, max_length=80)
    title_uz: str = Field(..., min_length=2, max_length=80)
    subtitle_ru: str = Field(default="", max_length=140)
    description_ru: str = Field(..., min_length=5, max_length=500)
    description_en: str = Field(default="", max_length=500)
    description_uz: str = Field(default="", max_length=500)
    required_level: int = Field(default=1, ge=1, le=50)
    theme_color: str = Field(default="#6D7CFF", pattern=r"^#[0-9A-Fa-f]{6}$")
    is_published: bool = True


class AdminWorldUpdateRequest(BaseModel):
    order_index: int | None = Field(default=None, ge=1, le=99)
    title_ru: str | None = Field(default=None, min_length=2, max_length=80)
    description_ru: str | None = Field(default=None, min_length=5, max_length=500)
    required_level: int | None = Field(default=None, ge=1, le=50)
    is_published: bool | None = None


class AdminLevelCreateRequest(BaseModel):
    world_id: int = Field(..., gt=0)
    order_index: int = Field(..., ge=1, le=99)
    is_boss: bool = False
    slug: str = Field(..., min_length=2, max_length=64)
    title_ru: str = Field(..., min_length=2, max_length=80)
    title_en: str = Field(..., min_length=2, max_length=80)
    story_ru: str = Field(..., min_length=5, max_length=800)
    goal_ru: str = Field(..., min_length=5, max_length=400)
    instructions_ru: str = Field(default="", max_length=600)
    task_type: str = Field(default="maze", max_length=40)
    concept_tag: str = Field(default="sequence", max_length=40)
    allowed_commands: list[str] = Field(default_factory=lambda: ["move()"])
    starter_code: str = Field(default="move()\n")
    solution_code: str = Field(default="move()\n")
    grid_rows: list[str]
    start_x: int = Field(default=1, ge=0, le=11)
    start_y: int = Field(default=1, ge=0, le=11)
    start_dir: int = Field(default=1, ge=0, le=3)
    xp_reward: int = Field(default=60, ge=0, le=5000)
    coin_reward: int = Field(default=35, ge=0, le=5000)
    par_commands: int = Field(default=8, ge=1, le=200)
    hints: list[str] = Field(default_factory=lambda: ["Двигайтесь к G.", "Проверьте повороты.", "move()"])
    is_published: bool = True


class AdminLevelUpdateRequest(BaseModel):
    title_ru: str | None = None
    goal_ru: str | None = None
    xp_reward: int | None = Field(default=None, ge=0, le=5000)
    coin_reward: int | None = Field(default=None, ge=0, le=5000)
    is_published: bool | None = None


class AdminSkinCreateRequest(BaseModel):
    slug: str = Field(..., min_length=2, max_length=64)
    name: str = Field(..., min_length=2, max_length=64)
    description_ru: str = Field(..., min_length=4, max_length=300)
    rarity: Literal["common", "rare", "epic", "legendary", "special"]
    price: int = Field(..., ge=0, le=100000)
    required_level: int = Field(default=1, ge=1, le=50)
    primary_color: str = Field(..., pattern=r"^#[0-9A-Fa-f]{6}$")
    secondary_color: str = Field(..., pattern=r"^#[0-9A-Fa-f]{6}$")
    accent_color: str = Field(..., pattern=r"^#[0-9A-Fa-f]{6}$")
    visor_style: str = Field(default="bar")
    chassis_shape: str = Field(default="standard")
    is_available: bool = True


class AdminSkinUpdateRequest(BaseModel):
    price: int | None = Field(default=None, ge=0, le=100000)
    required_level: int | None = Field(default=None, ge=1, le=50)
    rarity: Literal["common", "rare", "epic", "legendary", "special"] | None = None
    is_available: bool | None = None
