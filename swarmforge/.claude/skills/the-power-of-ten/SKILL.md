---
name: the-power-of-ten
description: "Use when writing, reviewing or refactoring C code: applies Holzmann's NASA/JPL Power of 10 rules for verifiable, safety-critical C, with patterns, flags and a review checklist."
---

# C: The Power of 10 (Holzmann, NASA/JPL, 2006)

Ten small rules that a tool can check mechanically. The point is not style. It is to make C code something a static analyzer can actually reason about: termination, stack limits, memory safety and data flow.

## When to apply

- **Any C code**: always follow Rules 5, 6, 7 and 10, and Rule 4 as a strong default.
- **Embedded, safety-critical, long-running or security-sensitive C**: follow all ten strictly.
- **Ordinary application C** (CLI tools, libraries): Rules 1, 2, 3, 8 and 9 are the default. Every deviation is written down (see *Deviations*).
- If the user's project has its own standard (MISRA C, CERT C, JPL-C), that standard wins where it conflicts. Point out the conflicts.

If you aren't sure which tier applies, ask once before writing a lot of code.

---

## Rule 1: Simple control flow only
No `goto`, no `setjmp`/`longjmp`, and no recursion, direct or indirect.

- An acyclic call graph lets a tool prove a bound on stack depth.
- Replace recursion with an iterative loop and an explicit, fixed-size stack array (bounded per Rule 2).
- Early `return` for errors is fine. A single exit point is not required.
- Without `goto`, clean up with a single-exit helper or nested ifs:

```c
int process(void) {
    int rc = ERR;
    res_t *a = acquire_a();
    if (a != NULL) {
        res_t *b = acquire_b();
        if (b != NULL) {
            rc = do_work(a, b);
            release_b(b);
        }
        release_a(a);
    }
    return rc;
}
```

## Rule 2: Every loop has a fixed upper bound
A checker must be able to prove the maximum number of iterations statically.

- `for (size_t i = 0; i < N; i++)` with a constant or a validated bound is fine.
- Loops that traverse data (linked lists, parsers, retries) get an explicit cap, and exceeding the cap is an error:

```c
#define MAX_NODES 1024u

int list_len(const node_t *n, size_t *out) {
    size_t count = 0;
    while (n != NULL) {
        if (!c_assert(count < MAX_NODES)) { return ERR_BOUND; }
        count++;
        n = n->next;
    }
    *out = count;
    return OK;
}
```
- Loops that are meant to run forever (a scheduler or main loop) must provably *not* terminate: `for (;;)` with no `break`. Mark them with a comment.
- `while (1)` with a `break` buried inside is a violation. Restructure it.

## Rule 3: No dynamic allocation after initialization
Call `malloc`/`calloc`/`realloc`/`free` only during startup, or not at all.

- Use static or statically sized arrays, fixed-size pools and arenas allocated once at init.
- No VLAs and no `alloca`. They are dynamic stack allocation and defeat the stack bound.
- Size every buffer with a named constant. Check capacity before writing.
- In non-critical tiers where the heap is needed, keep it in a single module, check every return, and say so as a deviation.

## Rule 4: Functions fit on one page (about 60 lines)
One statement per line and one declaration per line. A function longer than about 60 lines gets split into logical units.

## Rule 5: At least two assertions per function, on average
Assertions check for conditions that should never happen: preconditions, postconditions, invariants, return values and loop invariants.

- They have **no side effects** and are plain Boolean tests.
- A failing assertion triggers **recovery**, normally returning an error to the caller. It does not just abort. Plain `assert()` is not enough for this rule.
- An assertion a tool can prove always true or always false is useless and counts as a violation.
- A pattern that stays within Rule 8 (stringizing `#` is allowed, token pasting `##` is not):

```c
#include <stdbool.h>

bool assert_failed(const char *file, int line, const char *expr);

#define c_assert(e) ((e) ? true : assert_failed(__FILE__, __LINE__, #e))
/* assert_failed() logs the failure and returns false */

int buf_put(buf_t *b, uint8_t v) {
    if (!c_assert(b != NULL))          { return ERR_PARAM; }
    if (!c_assert(b->len < BUF_CAP))   { return ERR_FULL; }
    b->data[b->len++] = v;
    return OK;
}
```

## Rule 6: Smallest possible scope
- Declare variables at first use, inside the innermost block (C99 or later).
- File-scope objects are `static`. Use `extern` globals only with a written justification.
- Don't reuse one variable for unrelated purposes.
- Use `const` wherever possible, for parameters, pointers to read-only data and locals.

## Rule 7: Check every return value and validate every parameter
- Callers check the return value of every non-void function.
- When ignoring a result really makes no difference, cast it to `(void)` explicitly, for example `(void)printf(...)`. In doubtful cases add a comment explaining why.
- Callees validate all parameters: NULL pointers, ranges, lengths and enum values.
- Propagate errors up the call chain. Don't swallow them.
- Watch out for: `fclose`, `fflush`, `snprintf` (truncation), `read`/`write` (short counts) and `strtol` (`errno` and end pointer).

## Rule 8: Restrict the preprocessor
- Allowed: `#include`, simple object-like or function-like macros, and include guards.
- Not allowed: token pasting (`##`), variadic macros (`...`, `__VA_ARGS__`), recursive or self-referential macros.
- Every macro expands to a complete syntactic unit: wrap expressions in parentheses and statements in `do { ... } while (0)`.
- Keep conditional compilation (`#if`/`#ifdef`) to a minimum. N directives give up to 2^N variants to test. Each one beyond the include guard needs a justification comment.
- Use `static inline` functions, `enum` and `static const` instead of macros where you can.

## Rule 9: Restrict pointers
- At most one level of dereference per expression. No `**pp` and no `p->q->r`. Bring the intermediate into a named local.
- No dereferences hidden in macros or in typedefs (`typedef int *IntPtr;` is not allowed).
- **No function pointers.** They can make recursion and call-graph properties impossible to prove. Use a `switch` on an enum to dispatch instead.
- In non-critical tiers, function pointers (callbacks, vtables) may be needed. Document the deviation and show that no call cycle results.

## Rule 10: Zero warnings, pedantic, from day one
Compile with the strictest settings and treat warnings as errors. If a tool is confused by code, rewrite the code rather than silencing the tool.

A baseline for GCC/Clang (adjust `-std` to the project):

```
-std=c11 -Wall -Wextra -Wpedantic -Werror
-Wshadow -Wconversion -Wsign-conversion -Wcast-qual -Wcast-align
-Wstrict-prototypes -Wmissing-prototypes -Wold-style-definition
-Wformat=2 -Wundef -Wvla -Wnull-dereference -Wdouble-promotion
-Wswitch-enum -Wimplicit-fallthrough
```

Run at least one, and preferably several, static analyzers on every build (CI), with zero findings:
- `clang --analyze` / `scan-build`, `clang-tidy` (including `cert-*` and `bugprone-*` checks)
- `gcc -fanalyzer`
- `cppcheck --enable=all`
- Where available: Frama-C (EVA/WP), Coverity, PVS-Studio, Polyspace
- Also run tests under `-fsanitize=address,undefined`. That's dynamic checking, not a substitute for static analysis.

Check tool versions and flag names against the installed toolchain before relying on them.

---

## Deviations
When a rule can't be met, don't quietly ignore it. Put a comment at the site:

```c
/* P10-DEVIATION Rule 9: function pointer used for HAL callback;
   call graph verified acyclic, see docs/deviations.md#hal-cb */
```
Keep these rare and easy to search for.

## How to work
1. **Writing new code**: follow the rules from the first line. Don't write freely and fix it afterwards.
2. **Reviewing code**: go through the checklist below, report each violation with the rule number and line, and propose a concrete fix.
3. **Refactoring legacy code**: put Rule 10 (warnings plus analyzers) in place first, then Rules 7 and 5, then the structural rules (1, 2, 4), and memory and pointers (3, 9) last.
4. When the user's request conflicts with a rule, say which rule and the trade-off, give options, and let the user decide.

## Review checklist
- [ ] R1: no `goto`, `setjmp`/`longjmp` or recursion (direct or indirect)
- [ ] R2: every loop is provably bounded; intentional infinite loops are provably non-terminating
- [ ] R3: no heap use after init; no VLAs and no `alloca`
- [ ] R4: every function is 60 lines or fewer
- [ ] R5: two or more side-effect-free assertions per function on average, each with a recovery path
- [ ] R6: minimal scope, `static` at file scope, `const` used
- [ ] R7: every non-void return checked or explicitly `(void)`-cast; every parameter validated
- [ ] R8: no `##`, no variadic macros, macros are complete units, minimal `#if`
- [ ] R9: one dereference level at most, no hidden dereferences, no function pointers
- [ ] R10: builds clean with pedantic flags and `-Werror`; analyzers report zero findings

*Source: G. J. Holzmann, "The Power of 10: Rules for Developing Safety-Critical Code," IEEE Computer, June 2006.*
