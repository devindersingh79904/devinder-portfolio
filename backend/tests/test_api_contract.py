"""DP-3 — contract-guard behaviour tests mapped to ticket acceptance criteria."""

import json
from pathlib import Path

import pytest

from scripts.check_api_contract import collect_signature, main


class TestScriptBehavior:
    def test_first_run_without_snapshot_writes_baseline_and_exits_zero(
        self, tmp_path: Path, capsys: pytest.CaptureFixture[str]
    ) -> None:
        snap = tmp_path / "snap.json"
        assert main(["--snapshot", str(snap)]) == 0
        assert snap.exists()
        captured = capsys.readouterr()
        assert "wrote" in captured.out

    def test_check_against_fresh_baseline_passes(self, tmp_path: Path) -> None:
        snap = tmp_path / "snap.json"
        main(["--snapshot", str(snap), "--write"])
        assert main(["--snapshot", str(snap)]) == 0

    def test_corrupt_baseline_exits_2(self, tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
        snap = tmp_path / "snap.json"
        snap.write_text("{not json", encoding="utf-8")
        assert main(["--snapshot", str(snap)]) == 2
        assert "corrupt" in capsys.readouterr().err.lower()

    def test_tampered_field_is_detected_as_drift(
        self, tmp_path: Path, capsys: pytest.CaptureFixture[str]
    ) -> None:
        snap = tmp_path / "snap.json"
        main(["--snapshot", str(snap), "--write"])
        data = json.loads(snap.read_text(encoding="utf-8"))
        model_name = next(iter(data))
        field_name = next(iter(data[model_name]))
        data[model_name][field_name] = "BROKEN-TYPE"
        snap.write_text(json.dumps(data), encoding="utf-8")

        rc = main(["--snapshot", str(snap)])
        out, err = capsys.readouterr()
        assert rc == 1
        assert field_name in (out + err)


class TestSignatureShape:
    def test_covers_router_response_models(self) -> None:
        sig = collect_signature()
        # Representative concrete models referenced by routers/public.py & admin.py.
        for expected in ("ProfileOut", "ProjectOut", "JDMatchResult"):
            assert expected in sig, f"{expected} missing from signature"
        profile_fields = set(sig["ProfileOut"]) 
        assert any("name" in f.lower() or "email" in f.lower() for f in profile_fields)

    def test_signature_is_json_serializable_and_stable_across_calls(self) -> None:
        first = json.dumps(collect_signature(), sort_keys=True)
        second = json.dumps(collect_signature(), sort_keys=True)
        assert first == second and len(first) > 100