"""DP-1 / AC3 — prove the harness is reproducible from its own committed config."""

from pathlib import Path


def _backend_root() -> Path:
    return Path(__file__).resolve().parents[1]


class TestHarnessReproducibility:
    def test_pyproject_declares_tests_dir_and_import_root(self) -> None:
        text = (_backend_root() / "pyproject.toml").read_text(encoding="utf-8")
        assert 'testpaths = ["tests"]' in text
        assert 'pythonpath = ["."]' in text

    def test_declared_testpaths_exist(self) -> None:
        tests_dir = _backend_root() / "tests"
        assert tests_dir.is_dir()
        names = sorted(p.name for p in tests_dir.glob("test_*.py"))
        expected_subset = {"test_harness_config.py", "test_jd_match.py", "test_security.py"}
        assert expected_subset.issubset(set(names)), f"missing harness modules; found {names}"

    def test_dev_dependency_is_pinned_and_installed_version_matches(self) -> None:
        req = (_backend_root() / "requirements-dev.txt").read_text(encoding="utf-8")
        pins = [line.strip() for line in req.splitlines() if line.startswith("pytest==")]
        assert len(pins) == 1, "exactly one pinned pytest entry expected"
        import pytest as _pytest

        assert pins[0].split("==")[1] == _pytest.__version__