# Organic Driven Development (ODD)

This is the default implementation workflow for the repository. ODD optimizes for the requested outcome, keeps understood work lightweight, and preserves enough context to resume substantial work. It is not a mandatory sequence of agent handoffs. Test-first development remains the default when it provides a useful, deterministic signal; it is a technique inside ODD, not a separate workflow gate.

## ODD lifecycle

| Phase | Expected behavior |
| --- | --- |
| 1. Understand authorization | Identify whether the user asked for implementation or read-only help. Explanations, investigations, and proposals do not authorize edits. Clarify only material ambiguity about scope, behavior, risk, or side effects. |
| 2. Explore | Inspect the relevant code, tests, project instructions, and current work before editing. Scale exploration to the uncertainty; do not perform broad discovery that will not affect the solution. |
| 3. Classify | Treat work as small when it is understood, risk is contained, and it can be resumed from the request plus the diff. Treat it as substantial only when that resume test fails (for example, durable multi-session context or requirements too extensive to recover from the diff). File count alone does not determine size. |
| 4. Track when needed | Small work creates no feature workspace or planning artifacts. For substantial authorized work, create `ai/features/{feature-name}/ODD.md` before the first source change. Keep the request, outcome, scope, acceptance criteria, decisions, tasks, verification evidence, and progress log together in that one feature document. |
| 5. Implement proportionately | Work on the smallest coherent behavior that satisfies the outcome. Keep code, relevant tests, and documentation for a behavior together. Work inline by default; delegate only for a concrete reason in `orchestration.md`. |
| 6. Check and close | Run checks that provide evidence for the changed behavior and touched boundaries. Record actual results, unresolved failures, and limitations. Report the outcome and next step without claiming unrun checks passed. |

## Small work

- Implement directly in the current session when the task is clear and contained.
- Do not create `SPEC.md`, `TEST_CHECKLIST.md`, or a feature directory just to satisfy a process.
- Make the relevant change, run its focused check and any proportionate regression checks, then summarize the result.
- Do not delegate a small task solely because it touches multiple files.

## Substantial work and its ODD document

Create `ai/features/{feature-name}/ODD.md` only after deciding the request is authorized and after enough exploration to describe the actual scope. Create it before the first source edit. Keep it as the single source of truth for the feature; do not split the same intent across a mandatory `SPEC.md` and `TEST_CHECKLIST.md`.

The document should contain:

1. **Request and outcome** — preserve the user's request verbatim and state the desired observable result.
2. **Scope and decisions** — include constraints, non-goals, confirmed assumptions, and only the decisions that affect implementation.
3. **Specs and acceptance criteria** — list concrete behaviors and how each will be observed or verified.
4. **Tasks** — small, coherent units linked to the applicable criteria, with a status and evidence when complete.
5. **Log** — record material decisions, discoveries, verification results, and changes to scope.

When resuming, read the existing document and reconcile its open tasks with the current source tree and diff before continuing. Update only affected criteria/tasks when requirements change; preserve unrelated completed work. A checklist item is complete only when its evidence has been observed.

## Test-first and other verification

- Prefer test-first when there is a relevant runnable, deterministic test and the expected behavior is clear: observe the targeted test fail for the intended reason, implement the behavior, make it pass, and refactor only while relevant tests remain green.
- Add focused coverage for requested observable behavior and regressions at changed boundaries. Do not add tests merely to manufacture a red phase or pad counts.
- If a meaningful automated test cannot be written or run, state why and use the most relevant available functional, build, type, lint, or manual checks instead.
- Never change or remove an assertion just to hide a failure. Update a test only when the intended behavior or contract has actually changed, and explain that change in the feature log when one exists.
- Choose commands based on what changed. Available project checks include `npm run test`, focused Vitest invocations, `npm run lint`, `npx tsc --noEmit`, and `npm run build`; do not run unrelated expensive checks for a trivial documentation-only edit.

## Clean Code skill

Use the `clean-code` skill only when the work has a meaningful maintainability concern, such as a nontrivial refactor, complex logic, repeated behavior, unclear boundaries, or a design that needs simplification. Do not load it for mechanical or already-straightforward changes. Load it with the skill tool when available; otherwise read `.agents/skills/clean-code/SKILL.md` if present. If neither source is available, follow repository conventions and keep the change simple; do not invent a skill ID or expand scope into unrelated cleanup.

## Completion

For small work, report the changed outcome and the checks actually run. For substantial work, update `ODD.md` with task status and evidence, then report completed and pending items, actual check results, and any blocker. No workflow stage, review, commit, push, or release is implied by a completed check; follow the user's authorization and repository policy.
