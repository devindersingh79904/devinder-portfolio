"""DP-1 — security surface tests: password hashing & JWT token handling."""

from typing import Any

import pytest
from pydantic import ValidationError

from app.core.config import Settings
from app.core.exceptions import PortfolioException
from app.core.security import (
    create_access_token,
    decode_access_token,
    get_password_hash,
    validate_password_warnings,
    verify_password,
)


class TestPasswords:
    def test_roundtrip(self) -> None:
        hashed = get_password_hash("correct horse battery staple")
        assert verify_password("correct horse battery staple", hashed) is True
        assert verify_password("wrong password", hashed) is False

    def test_longer_than_72_bytes_is_truncated_consistently(self) -> None:
        long_a = "a" * 200
        long_b = "a" * 199 + "b"  # differs only past the bcrypt limit
        hashed = get_password_hash(long_a)
        assert verify_password(long_a, hashed) is True
        assert verify_password(long_b, hashed) is True  # same first 72 bytes -> equal by design

    @pytest.mark.parametrize("garbage", ["not-a-bcrypt-hash", "", "\x00\xff"])
    def test_invalid_hash_returns_false_not_raises(self, garbage: str) -> None:
        assert verify_password("whatever", garbage) is False

    def test_warning_policy_never_blocks_short_passwords(self) -> None:
        warnings = validate_password_warnings("abc")
        assert len(warnings) == 1 and "characters" in warnings[0]
        assert validate_password_warnings("long-enough-password") == []


class TestTokens:
    def test_access_token_roundtrip_carries_claims_and_exp(self) -> None:
        token = create_access_token({"sub": "admin@example.com"})
        payload = decode_access_token(token)
        assert payload["sub"] == "admin@example.com"
        assert isinstance(payload.get("exp"), int)

    @pytest.mark.parametrize(
        "token",
        [
            "",                       # empty
            "not.a.jwt",              # malformed structure
            create_access_token({"sub": "x"}) + "tampered",  # broken signature tail
        ],
    )
    def test_decode_rejects_invalid_tokens_with_401_exception(self, token: str) -> None:
        with pytest.raises(PortfolioException):
            decode_access_token(token)

    def test_weak_jwt_secret_refused_at_startup(self) -> None:
        """AC3-adjacent invariant from README: startup refuses weak secrets."""
        with pytest.raises(ValidationError) as exc_info:
            Settings(_env_file=None, DATABASE_URL="sqlite://", JWT_SECRET_KEY="short")
        assert "JWT_SECRET_KEY" in str(exc_info.value)

    def test_known_placeholder_secret_refused(self) -> None:
        with pytest.raises(ValidationError) as exc_info:
            Settings(_env_file=None, DATABASE_URL="sqlite://", JWT_SECRET_KEY="change-me-in-production")
        assert "placeholder" in str(exc_info.value).lower() or "insecure" in str(exc_info.value).lower()


class TestSettingsValidationShape:
    def test_valid_settings_construct_from_explicit_kwargs(self) -> None:
        s = Settings(_env_file=None, DATABASE_URL="postgresql+psycopg://u:p@h/db", JWT_SECRET_KEY="z" * 48)
        assert len(s.JWT_SECRET_KEY) == 48