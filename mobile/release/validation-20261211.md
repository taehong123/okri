# Native 1.2.0 candidate validation

2026-12-11, Windows development checkout. No production test records or integration messages were created.

- Root and mobile TypeScript checks passed.
- Native unit tests: 10 passed.
- Native v1, sessions, migration guards, store tooling, daily and manual checks: 129 passed.
- Mocked browser checks: 9 passed with one worker. Covers five languages, six themes, narrow/wide layouts, bundled Pretendard, keyboard navigation, exact-value display rounding, ledger reads, reload, Gantt final Task deadline and missing-history/real-zero comparisons.
- Both production iOS and Android JS bundle exports passed. These are not signed store binaries or physical-device evidence.
- Normal server build and its 120 mobile compatibility checks passed as part of npm test. Full npm test: pretest 392/392, final test phase 551/560. The 9 failures are legacy checks for the previous Cloudflare dist/client/index.html output/handler, English example copy, old Android tester package and direct worker scheduling calls. Their referenced product files were unchanged by this candidate. Do not describe the full suite as green or remove these assertions to conceal the failures.
- Dependency review: 0 critical/high, 7 moderate findings; see dependency-review-20261211.md.
- Current native rule/API editors, operation editors and ledger correction remain web/MCP features; see parity.md.

Public promotion still requires source-bound checks on the exact signed physical-device artifacts and explicit release confirmation. No fabricated device evidence is included.
