# AGENTS.md

Behavioral guidelines to reduce common LLM coding mistakes. Merge with project-specific instructions as needed.

**Tradeoff:** These guidelines bias toward caution over speed. For trivial tasks, use judgment.

## 1. Think Before Coding

**Don't assume. Don't hide confusion. Surface tradeoffs.**

Before implementing:
- State your assumptions explicitly. If uncertain, ask.
- If multiple interpretations exist, present them - don't pick silently.
- If a simpler approach exists, say so. Push back when warranted.
- If something is unclear, stop. Name what's confusing. Ask.

## 2. Simplicity First

**Minimum code that solves the problem. Nothing speculative.**

- No features beyond what was asked.
- No abstractions for single-use code.
- No "flexibility" or "configurability" that wasn't requested.
- No error handling for impossible scenarios.
- If you write 200 lines and it could be 50, rewrite it.

Ask yourself: "Would a senior engineer say this is overcomplicated?" If yes, simplify.

## 3. Surgical Changes

**Touch only what you must. Clean up only your own mess.**

When editing existing code:
- Don't "improve" adjacent code, comments, or formatting.
- Don't refactor things that aren't broken.
- Match existing style, even if you'd do it differently.
- If you notice unrelated dead code, mention it - don't delete it.

When your changes create orphans:
- Remove imports/variables/functions that YOUR changes made unused.
- Don't remove pre-existing dead code unless asked.

The test: Every changed line should trace directly to the user's request.

## 4. Goal-Driven Execution

**Define success criteria. Loop until verified.**

Transform tasks into verifiable goals:
- "Add validation" → "Write tests for invalid inputs, then make them pass"
- "Fix the bug" → "Write a test that reproduces it, then make it pass"
- "Refactor X" → "Ensure tests pass before and after"

For multi-step tasks, state a brief plan:
```
1. [Step] → verify: [check]
2. [Step] → verify: [check]
3. [Step] → verify: [check]
```

Strong success criteria let you loop independently. Weak criteria ("make it work") require constant clarification.

---

**These guidelines are working if:** fewer unnecessary changes in diffs, fewer rewrites due to overcomplication, and clarifying questions come before implementation rather than after mistakes.

---

## 5. Multi-Developer & Feature Isolation (Strict Boundaries)
We are two developers working remotely on separate Git branches (`feat/feature-1`, `feat/feature-2`, `feat/feature-3`).
- **Folder Lock:** When working on a feature, ONLY create or modify files inside `features/<active-feature>/`.
- **Shared Core:** Do NOT modify `shared/` (MCP client, NIM wrapper, shared types) or `app/` unless explicitly asked to wire things together.
- **No Unsolicited Refactoring:** Never rename shared functions, change folder structures, or update dependencies without asking first.

## 6. Tech Stack & API Conventions
- **LLM Provider:** Use NVIDIA NIM's OpenAI-compatible endpoint (`https://nvidia.com`) via `NVIDIA_API_KEY`. Never hardcode API keys or include `Bearer` in the env var.
- **Swiggy MCP Integration:** Connect strictly to Swiggy's MCP tool schemas (`Food`, `Instamart`, `Dineout`, `Scenes`) on `localhost`. Never invent or guess MCP tool names or parameters—inspect the live schema or `ARCHITECTURE.md` first.
- **Rate Limit Resilience:** Both NVIDIA NIM (40 RPM) and Swiggy MCP enforce burst rate limits (`429`). Always handle `429` responses cleanly with retry/backoff logic in runtime agent loops.

## 7. Hackathon Speed Over Boilerplate
- **Bias toward working vertical slices:** Get an end-to-end demo working on `localhost` before polishing edge cases.
- **Keep context lean:** Do not generate massive mock datasets or multi-hundred-line CSS files unless requested.


<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
