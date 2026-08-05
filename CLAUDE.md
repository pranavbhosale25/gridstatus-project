# Working rules for this repo

This is a ~4–10 hour take-home project reviewed by engineers in a 60-minute
conversation. Every file is a file the author has to explain. Fewer, clearer
files beat more, cleverer ones. `PROJECT_HANDOFF.md` defines *what* to build;
this file defines *how much*.

The default answer to "should I add this?" is **no**.

## Philosophy

Write the smallest amount of code that correctly solves the problem.
Optimize for readability and simplicity, not scalability or
future-proofing. Do not anticipate future requirements. When a
straightforward solution exists, choose it over a more elegant or
extensible one.

**Before writing code, state the simplest implementation in 2–3 sentences
and wait.** If you think more architecture is needed than that, say so and
ask — don't implement it and explain afterward.

## Hard rules

1. **No new dependencies without asking.** The stack in the handoff is the
   whole stack. Use the standard library where it's adequate. If a task
   seems to need a new package, propose it and say what it replaces —
   don't just install it.
2. **Prefer modifying an existing file over creating a new one.** No file
   exists unless something imports it, and every new file needs a stated
   justification. No placeholder modules, no "we'll need this later," no
   empty `utils/`, `constants/`, or `helpers/` directories created in
   advance.
3. **No documentation files except `README.md`.** Don't write
   `ARCHITECTURE.md`, `CONTRIBUTING.md`, `NOTES.md`, `CHANGELOG.md`, or
   per-directory READMEs. Don't summarize your work into a new markdown
   file at the end of a task — say it in chat.
4. **Don't scaffold beyond the current task.** Build what step N of the
   phase plan needs, then stop. No pre-building Phase 2 hooks.
5. **Ask before deviating from the handoff.** Especially the §13 decisions
   log — those are deliberate. Flag disagreement, don't silently "improve."

## Abstraction: earn it, don't anticipate it

Write the direct version first. Abstract only to remove duplication that
already exists — three real call sites, not one hypothetical future one.
Don't extract a helper function that's called once; inline it.

Specifically, do not add:

- Repository / service / manager / factory / provider layers. FastAPI route
  → a function that does the thing → SQLAlchemy. That's the whole chain.
- Base classes, ABCs, or Protocols with a single implementation.
- Dependency-injection wiring beyond FastAPI's own `Depends`.
- Custom exception hierarchies. Raise `HTTPException` or let it bubble.
- A logging framework or custom logger wrappers. Standard `logging`, or
  nothing.
- A settings/config framework. One small module reading `os.environ` with
  defaults is enough.
- Barrel files (`index.ts` / `__init__.py` that only re-export).
- Generic wrappers around Mantine or ECharts components. Use them directly.
- Retry/caching/rate-limit layers around the `gridstatus` calls unless a
  real failure forces it.
- Abstraction over "future asset types." The composition *data model*
  handles extensibility (see handoff §5); the *code* should hardcode solar
  and battery until a third asset actually exists.

## Target shape

Roughly this, and roughly this size:

```
backend/
  app/
    main.py           # FastAPI app + routes (split only if it exceeds ~300 lines)
    models.py         # SQLAlchemy models
    schemas.py        # Pydantic request/response models
    optimizer.py      # solve_dispatch + settle_against_real_time
    data.py           # LMP fetch + solar stub
    db.py             # engine/session
  tests/
    test_optimizer.py
    test_api.py
  alembic/
frontend/
  src/
    api.ts            # fetch calls + types
    pages/            # one file per screen
    components/       # only components used by 2+ pages, or >100 lines
```

If a module is under ~40 lines and has one caller, inline it instead. If
you're about to create a directory to hold one file, don't.

## Code style

- Prefer a longer function to a chain of tiny ones that are each called
  once. Reviewers read top-to-bottom; indirection costs them more than
  length does.
- Comment *why*, never *what*. The domain reasoning (why the POI
  constraint couples the assets, why RTE prevents simultaneous
  charge/discharge, why real-time is re-priced not re-optimized) is worth
  a comment. `# loop over hours` is not.
- No defensive code for conditions that can't occur. Validate at the API
  boundary with Pydantic; trust your own internals after that.
- No `try/except` that catches and re-raises, or that logs and swallows.
- Don't handle "what if the optimizer returns infeasible" with elaborate
  recovery — surface the status and move on.
- Type hints on function signatures. Not on every local variable.
- Delete dead code immediately rather than commenting it out.

## Tests

Handoff §10 is the ceiling, not the floor. Optimizer constraint tests plus
one happy-path smoke test per endpoint plus one or two frontend render
tests. No test factories, no fixture hierarchies, no mock frameworks, no
parametrized matrices over cases that don't differ meaningfully. If a test
file needs more setup code than the module it tests, the test is wrong.

## Frontend restraint

- Fetch state via TanStack React Query. No Redux, Zustand, Context-based
  stores, or custom hooks wrapping React Query for one call site.
- Local UI state via `useState`. No reducers for a form.
- No `useMemo`/`useCallback` unless a measured render problem exists.
- No skeleton-loader component system; a simple loading state is enough.
- No responsive/mobile work beyond what comes free — this is a desktop
  dashboard reviewed on a laptop.
- Don't build a design-token system. Follow the design brief's visual
  direction using Mantine's theme and its existing props.

## Stop and check with me before

- Adding a dependency, a directory, or a fourth+ file to any module
- Introducing an abstraction layer or base class
- Restructuring anything already working
- Anything in the handoff's §13 decisions log
- Writing a markdown file that isn't `README.md`
- Going beyond the current numbered step in the phase plan

## When a task is done

Say what changed in chat, in a couple of sentences. Don't write a summary
file, don't add a "Recent changes" section to the README, and don't
volunteer refactors of code that already works.