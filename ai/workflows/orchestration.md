# ODD Orchestration Reference

This document defines task routing, skill selection, and verification for Organic Driven Development. It replaces the fixed TDD delegation pipeline: the orchestrator chooses the smallest safe route for the requested outcome.

## Route selection

| Route | Choose it when | Expected result |
| --- | --- | --- |
| Read-only response | The user asks for explanation, analysis, investigation, or a proposal without authorizing edits. | Answer or investigate without editing or creating feature artifacts. |
| Inline implementation | The change is understood, risk is contained, and the work can be resumed from the request plus the diff. | Implement, run proportionate checks, and report. No feature workspace is required. |
| Tracked implementation | The resume test fails because context must survive multiple sessions, long requirements, or meaningful external waits. | Create one `ai/features/{feature-name}/ODD.md` before the first source edit, then complete its coherent tasks with evidence. |
| Delegated work | A concrete reason benefits from fresh context: broad unfamiliar exploration, independent disjoint behavior units that can run in parallel, a context handoff, or an independent check for a named high-risk concern. | Delegate only the bounded action and relevant scope; otherwise work inline. |

Task size is based on understanding, risk, and resumability, not the number of files, tests, or agents. When in doubt, keep the parent inline and avoid ceremony.

## Optional subagent roles

| Agent | Appropriate use | Not a mandatory stage |
| --- | --- | --- |
| `explore` | Read-only map of unfamiliar code when focused inspection is insufficient. | Do not explore files the inline writer will read anyway. |
| `architect` | Resolve substantial technical design and help create/update `ODD.md`. | Do not require an architecture spec for a small fix. |
| `dev` | Implement one bounded behavior when a writer reason exists. Include related tests/docs in that unit. | Do not delegate just because a change crosses files. |
| `qa` | Focused test design or execution when it usefully separates the task. | No automatic “tests first” subagent phase. |
| `reviewer` | Independent read-only review for an explicit request or concrete high-risk concern. | Do not require approval/review for every change. |

The parent supplies the original user request or the `ODD.md` location, task/acceptance-criterion IDs, exact edit surfaces, relevant checks, and matching skill paths. A worker reports changed paths and commands with observed results. Keep one coherent behavior (implementation, relevant tests, and docs) together with its writer.

## Skill selection

Resolve skills by their exact ID and load only those relevant to the task. In OpenCode, project skills are discovered from `.agents/skills/<skill-id>/SKILL.md`; existing project skill references are also documented under `ai/skills/`. If a skill tool does not expose a project skill, read its exact `.agents/skills/<skill-id>/SKILL.md` path when it exists.

| Skill ID | Use when |
| --- | --- |
| `nextjs-development` | The change involves Next.js routes, Server/Client Components, Server Actions, or data fetching. |
| `prisma-postgresql` | The change involves Prisma models, queries, migrations, or PostgreSQL behavior. |
| `web-design-guidelines` | The change involves user-facing interface, accessibility, or responsive behavior. |
| `vitest-testing-library` | Writing, changing, or reviewing Vitest/React Testing Library tests. |
| `clean-code` | A meaningful refactor, complex logic, duplication, unclear boundaries, or maintainability trade-off makes focused design guidance useful. |

Do not load `clean-code` for mechanical or straightforward changes. If neither the skill tool nor a matching project file provides a needed skill, use repository conventions and report the gap only when relevant; never invent an ID or broaden the task to install unrelated skills.

## ODD feature document

For tracked work, create `ai/features/{feature-name}/ODD.md` before the first source edit. Keep one authoritative record containing:

- The user's request verbatim and the intended observable outcome.
- Confirmed scope, constraints, non-goals, and consequential decisions.
- Numbered specifications/acceptance criteria and their verification approach.
- Coherent tasks linked to criteria, with status and observed evidence.
- An append-only progress log for material findings, decisions, and check results.

Small work must not create this document, `SPEC.md`, or `TEST_CHECKLIST.md` just to comply with the process. Add extra artifacts only when a concrete project need justifies them.

## Test-first and verification policy

- Use test-first when the outcome is clear and a relevant deterministic runnable test exists: observe a focused failure for the intended reason, implement, pass the test, and refactor with tests green.
- Cover the requested observable behavior and important changed boundaries. Do not manufacture red tests or pad coverage.
- If test-first is not useful or no applicable runner exists, record why and use proportionate functional checks instead.
- Run focused tests and regression checks for touched behavior. Run `npm run lint`, `npx tsc --noEmit`, and/or `npm run build` when relevant to the changed files and risk; do not make all of them mandatory gates for every small change.
- A reviewer is optional except when the user explicitly requests one or the concrete risk warrants independent review. A passing test does not authorize delivery actions.

When a failure remains, use its evidence to select a correction; do not repeat unchanged commands or enter an unbounded “review until clean” loop. Report the exact outstanding failure and next useful action if it cannot be resolved safely.

## Completion evidence

Before closing, confirm the requested outcome against the relevant criteria, inspect the final diff, and distinguish passed, failed, skipped, and unavailable checks. For tracked work, update task status and evidence in `ODD.md`. Commits, pushes, pull requests, merges, and releases remain subject to explicit user authorization and repository policy.
