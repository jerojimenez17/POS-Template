---
name: clean-code
description: Apply simple, maintainable design when a task involves meaningful refactoring, complex logic, duplication, unclear boundaries, or maintainability trade-offs.
license: MIT
metadata:
  author: pos-template
  version: "1.0.0"
---

# Clean Code Guidance

Use this skill selectively for nontrivial implementation or refactoring work. It is guidance for improving clarity and maintainability within the requested scope, not a reason to redesign unrelated code.

## Principles

1. **Preserve behavior and scope**
   - Understand existing behavior and its callers before changing structure.
   - Keep public APIs, persisted data, validation, and error behavior compatible unless the request explicitly changes them.
   - Avoid opportunistic cleanup unrelated to the requested outcome.

2. **Prefer clear, direct code**
   - Use names that communicate domain meaning and intent.
   - Keep functions and components focused on one coherent responsibility.
   - Prefer straightforward control flow, early returns, and explicit error handling where they make behavior easier to follow.
   - Avoid clever syntax, hidden side effects, and needless indirection.

3. **Keep abstractions proportional**
   - Extract an abstraction when it removes real duplication or clarifies a stable concept, not merely to reduce line count.
   - Do not create generic frameworks, wrappers, configuration layers, or one-use helpers without a concrete benefit.
   - Avoid both copy-paste duplication and premature DRY abstractions that obscure distinct behavior.

4. **Respect project boundaries and types**
   - Follow `AGENTS.md`, existing module boundaries, naming, and error-handling conventions.
   - Preserve TypeScript strictness; avoid `any` and do not weaken types to make a refactor compile.
   - Keep UI, domain, persistence, and server-only concerns in their appropriate layers.

5. **Refactor with evidence**
   - Identify the specific readability or maintenance problem before refactoring.
   - Make small structural changes while keeping relevant tests green.
   - Add or update focused tests when observable behavior changes; do not change assertions solely to make the suite pass.
   - Run the focused checks and applicable lint/type checks after the final source-mutating change.

## Review checklist

- Is each changed abstraction justified by a present requirement or repeated stable behavior?
- Can a maintainer understand names, control flow, state changes, and failure paths without reconstructing hidden behavior?
- Did the change avoid unrelated edits and unnecessary public surface?
- Are existing contracts and tests preserved or intentionally updated with evidence?
- Are the checks reported based on commands that actually ran?
