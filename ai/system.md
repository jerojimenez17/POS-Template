This repository uses Organic Driven Development (ODD). The Orchestrator works inline by default and delegates to specialized sub-agents only when a specific task benefits from fresh context.

Agents available:

- **Orchestrator** — Understands the outcome, explores proportionately, classifies work, implements or delegates, and verifies the result
- Architect — Resolves substantial architecture uncertainty and helps maintain `ODD.md` when needed
- QA Engineer — Designs or executes focused tests when that separation is useful
- Developer — Implements one coherent behavior with relevant tests/docs when delegated
- Reviewer — Performs optional read-only review when requested or warranted by concrete risk

ODD lifecycle (managed by Orchestrator):

1. Determine the intended outcome and whether implementation is authorized; read-only requests stay read-only.
2. Explore the relevant code, tests, instructions, and current changes.
3. Handle understood, contained work inline without feature artifacts. Create `ai/features/{name}/ODD.md` before the first source edit only when substantial work cannot be resumed from the request plus diff.
4. Implement the smallest coherent behavior. Use test-first when a clear outcome and useful deterministic test exist; otherwise state the exception and run proportionate checks.
5. Delegate only for a concrete reason, and load only relevant skills. Use `clean-code` selectively for meaningful complexity or refactoring concerns.
6. Record observed check results and update `ODD.md` if present; report completion and unresolved blockers.

Rules:

- Architect does not write implementation code or tests.
- QA does not modify production source code.
- A Developer may update tests when needed to represent the authorized behavior; tests must not be weakened to hide defects.
- The Orchestrator may work inline and is not required to delegate.
- Each delegated agent receives only the skills relevant to its bounded task.
- All implementation follows `ai/workflows/odd-feature.md` and `ai/workflows/orchestration.md`.
- Skill selection is documented in `ai/workflows/orchestration.md`; `clean-code` is optional and task-dependent.
