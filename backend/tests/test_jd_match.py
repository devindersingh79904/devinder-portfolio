"""DP-1 / AC2 — boundary tests for the offline JD-match heuristic engine."""

from types import SimpleNamespace
from typing import Any, Dict, List, Optional

import pytest

from app.core.config import settings  # noqa: F401 - triggers hermetic config via conftest
import app.services.jd_match as jd_match_mod
from app.schemas.portfolio import JDQueryCreate


def make_query(jd_text: str) -> JDQueryCreate:
    return JDQueryCreate(**{"jdText": jd_text})


class FakeRepo:
    """Stand-in for BaseRepository used by the heuristic (all DB access)."""

    def __init__(self, rows: Optional[List[Any]] = None) -> None:
        self._rows: List[Any] = rows or []
        self.calls: int = 0

    def get_multi(self, db: Any, limit: int = 0, filters: Optional[Dict[str, Any]] = None) -> List[Any]:
        self.calls += 1
        return list(self._rows)


@pytest.fixture()
def patch_repos(monkeypatch: pytest.MonkeyPatch):
    """Replace every repo symbol in the service module with fakes returning given rows.

    Usage: repos = patch_repos(skills=[...], projects=[], experiences=[], certifications=[])
    Returns dict name->FakeRepo so tests can assert on call counts.
    """

    def _apply(
        skills: Optional[List[Any]] = None,
        projects: Optional[List[Any]] = None,
        experiences: Optional[List[Any]] = None,
        certifications: Optional[List[Any]] = None,
    ) -> Dict[str, FakeRepo]:
        stubs = {
            "skill_repo": FakeRepo(skills),
            "project_repo": FakeRepo(projects),
            "experience_repo": FakeRepo(experiences),
            "certification_repo": FakeRepo(certifications),
            # Orchestrator-only symbols; heuristic path must not touch these.
            "resolve_jd_config": lambda db: (False, None, None),
            "jd_query_repo": SimpleNamespace(create=lambda db, obj_in: (_ for _ in ()).throw(AssertionError("must not persist on heuristic path"))),
        }
        for name, value in stubs.items():
            monkeypatch.setattr(jd_match_mod, name, value)
        return {k: v for k, v in stubs.items() if isinstance(v, FakeRepo)}

    return _apply


def skill(name: str, proficiency: Any = "Expert") -> SimpleNamespace:
    return SimpleNamespace(id=name.lower(), name=name, proficiency=proficiency, is_active=True)


# ---------------------------------------------------------------- pure helpers

class TestNormalizeText:
    def test_lowercases_and_strips(self) -> None:
        assert jd_match_mod.normalize_text("  PyThon3 \n") == "python3"


class TestIsStrongProficiency:
    @pytest.mark.parametrize(
        ("value", "expected"),
        [
            (None, True),          # unknown proficiency assumed competent
            ("Advanced", True),
            ("advanced ", True),   # trimmed + case-insensitive label handling
            ("expert", True),
            ("Beginner", False),
            ("Intermediate", False),
            (59.9, False),         # numeric boundary below threshold
            (60, True),            # numeric boundary at threshold
            (100, True),
        ],
    )
    def test_classification(self, value: Any, expected: bool) -> None:
        assert jd_match_mod.is_strong_proficiency(value) is expected


# ------------------------------------------------------------- heuristic cases

class TestHeuristicBoundaries:
    """AC2: empty input, zero overlap, full overlap, case-insensitivity."""

    def test_empty_jd_scores_baseline_without_certs(self, patch_repos):
        patch_repos(skills=[skill("Python")])
        result = jd_match_mod._match_via_heuristic(None, make_query(""))  # type: ignore[arg-type]
        # Zero skill signals -> full 70; no relevant content -> exp baseline 5; no certs -> 0.
        assert result.matchScore == pytest.approx(75.0)
        assert result.matchedSkills == [] and result.missingSkills == [] and result.weakSkills == []

    def test_certification_weight_applied_only_when_present(self, patch_repos):
        patch_repos(
            skills=[],
            certifications=[SimpleNamespace(id="c1", name="AWS", is_active=True)],
        )
        result = jd_match_mod._match_via_heuristic(None, make_query(""))  # type: ignore[arg-type]
        assert result.matchScore == pytest.approx(85.0)  # +10 certification weight vs previous case

    def test_zero_overlap_lists_missing_common_tech(self, patch_repos):
        patch_repos(skills=[skill("Python", "Beginner")])
        result = jd_match_mod._match_via_heuristic(None, make_query("Hiring for Kubernetes and AWS infrastructure"))
        # Our Python is weak here and unreferenced in the JD; kubernetes/aws are unowned gaps.
        assert set(result.missingSkills) >= {"Kubernetes", "Aws"}
        assert result.matchedSkills == []
        assert result.weakSkills == []
        # signals: missing=2 only -> weighted 0 / total 2 => skill pct 0 ... exp has no matches either
        assert result.matchScore == pytest.approx(5.0)

    def test_full_strong_overlap_is_perfect_skill_score_case_insensitive(self, patch_repos):
        patch_repos(
            skills=[skill("React"), skill("Docker")],
            certifications=[SimpleNamespace(id="c1", name="AnyCert", is_active=True)],
        )
        # Mixed case on purpose (case-insensitivity, AC2).
        query = make_query("We need reAct developer with DOCKER experience.")
        result = jd_match_mod._match_via_heuristic(None, query)  # type: ignore[arg-type]
        assert sorted(result.matchedSkills) == ["Docker", "React"]
        assert result.missingSkills == []
        # All hits strong, nothing missing -> full 70 skill weight + 5 baseline exp + 10 cert.
        assert result.matchScore == pytest.approx(85.0)

    def test_weak_proficiency_halves_weight(self, patch_repos):
        strong = [skill("Python", "Expert")]
        weak_only = [skill("Python", "Beginner")]
        query_text = "python python"

        patch_repos(skills=strong)
        r_strong = jd_match_mod._match_via_heuristic(None, make_query(query_text))  # type: ignore[arg-type]
        patch_repos(skills=weak_only)
        r_weak = jd_match_mod._match_via_heuristic(None, make_query(query_text))  # type: ignore[arg-type]

        # Same shape of JD and same count of hits; only proficiency differs.
        assert len(r_strong.matchedSkills) == 1 and len(r_weak.matchedSkills) == 0
        assert len(r_weak.weakSkills) == 1
        assert r_strong.matchScore > r_weak.matchScore


class TestOrchestratorFallback:
    """calculate_jd_match must persist exactly once via the heuristic when no LLM key exists."""

    def test_persists_single_row_when_llm_disabled(self, monkeypatch: pytest.MonkeyPatch):
        persisted: Dict[str, Any] = {}
        recorder = SimpleNamespace(create=lambda db, obj_in: persisted.update(obj_in))
        monkeypatch.setattr(jd_match_mod, "jd_query_repo", recorder)
        monkeypatch.setattr(
            jd_match_mod, "resolve_jd_config", lambda db: (False, None, None)
        )
        for name in ("skill_repo", "project_repo", "experience_repo", "certification_repo"):
            monkeypatch.setattr(jd_match_mod, name, FakeRepo([]))

        result = jd_match_mod.calculate_jd_match(None, make_query("nothing relevant here"), ip_address="t")  # type: ignore[arg-type]
        assert result.matchScore == pytest.approx(75.0)
        assert persisted["jd_text"] == "nothing relevant here"
        assert persisted["match_score"] == result.matchScore