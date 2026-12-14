# Pipeline execution state — queue run 2026-12-14 (--mode execute)

Git strategy: whole queue on stacked branch `feature/DP-1-pytest-harness` (6 commits off master); single PR into **master** per user's choice. All five tickets built, locally verified, reviewed PASS, sitting at Jira stage **QA**; E3/E4 blocked only on remote-ops confirmation.

| Mode | Stage | Ticket | Status | Gate artifact | Updated |
|---|---|---|---|---|---|
| execute | E1+E2 done | DP-1 | QA — 38 pytest green, review PASS | artifacts/DP-1/{report.html,review.md} | 2026-12-14 |
| execute | E1 done; CI evidence pending push | DP-2 | QA — workflow committed; live-run proof after first push | artifacts/DP-2/review.md | 2026-12-14 |
| execute | E1 done | DP-3 | QA — drift guard + snapshot + warn-only CI job | artifacts/DP-3/{report.html,review.md} | 2026-12-14 |
| execute | E1 done | DP-4 | QA — audit checklist 14 rows; CORS hardened inline | docs/deploy-checklist.md, artifacts/DP-4/ | 2026-12-14 |
| execute | E1+E2 done | DP-5 | QA — Playwright 4 scenarios ×2 consecutive greens vs live stack | artifacts/DP-5/{report.html,review.md} | 2026-12-14 |
| execute | E3/E4 | all | BLOCKED on user checkpoint: push branch → PR into master → CI → merge → Merged to Dev/Done + [4/4] | - | 2026-12-14 |

Side effects cleaned: vite dev server killed, compose containers stopped (postgres_data volume intact). Bonus fix shipped inside this run: CRLF `.gitattributes` protection for *.sh.