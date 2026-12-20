---
name: c-jpl-standard
description: "Use when C code must follow the JPL Institutional Coding Standard (JPL D-60411) or a LOC compliance level, or for embedded, multi-threaded or flight-style C needing JPL rules and review."
---

# JPL Institutional Coding Standard for C (JPL D-60411, v1.0, 2009)

JPL's standard for mission-critical flight software in C. It builds on MISRA-C:2004 and Holzmann's Power of Ten, and adds rules for multi-threaded code. It has 31 JPL rules in four **Levels of Compliance** (LOC-1 to LOC-4). LOC-5 and LOC-6 add MISRA-C:2004's "shall" and "should" rules (73 + 16) and are left out of the public edition.

Rule numbers below are JPL's own (R1–R31), so findings can be cited as "JPL R14". This skill words them in its own terms. The official PDF is the authority.

## Shall vs should

- **shall** is mandatory and must be verified, ideally by a tool. At JPL a deviation needs a written waiver with substantial evidence, reviewed by an independent team outside the project. Here: never deviate silently. Flag it and get the user's explicit decision, then mark it in code (see *Deviations*).
- **should** is a strong default. A deviation is allowed with a recorded justification.

## Choosing a level

Levels are cumulative. Different parts of a codebase may target different levels.

| Level | Focus | Rules | Cumulative |
|---|---|---|---|
| LOC-1 | Language compliance | R1–R2 | 2 |
| LOC-2 | Predictable execution | R3–R12 | 12 |
| LOC-3 | Defensive coding | R13–R19 | 19 |
| LOC-4 | Code clarity | R20–R31 | 31 |
| LOC-5/6 | MISRA-C shall / should | (not public) | 104 / 120 |

- If the user names a level, apply exactly that level.
- If not: **LOC-4 for new code** (the standard expects negligible cost for new code); for heritage code, raise the level one step at a time.
- R6–R10 (tasks, IPC, locks, memory protection) apply only to multi-threaded or RTOS code. Say so and skip them for single-threaded programs.
- LOC-5/6 means MISRA C. Use a MISRA checker; don't reconstruct the MISRA rules from memory.
- If the target level is unclear and the code is substantial, ask once.

---

## LOC-1: Language compliance

**R1 (shall) Stay inside the language definition.**
- Conform to ISO C99 (the standard's baseline). No reliance on undefined or unspecified behavior, and no compiler extensions.
- No `#pragma`. `#error` is fine. `#warning` only if the compiler supports it.
- Know the classic UB traps: signed overflow, shifts ≥ width or of negative values, unsequenced modifications, out-of-bounds pointers (beyond one-past-end), strict-aliasing violations, uninitialized reads, misaligned access.

**R2 (shall) Zero warnings, plus static analysis.**
- Compile at the highest warning level with zero warnings, and pass a static analyzer with zero findings.
- The standard's minimum: `gcc -Wall -pedantic -std=iso9899:1999`. Recommended additions:
  `-Wextra -Wshadow -Wconversion -Wsign-conversion -Wcast-qual -Wcast-align -Wstrict-prototypes -Wmissing-prototypes -Wundef -Wpointer-arith -Wwrite-strings -Werror`
- Analyzers: `clang --analyze`/`scan-build`, `clang-tidy`, `gcc -fanalyzer`, `cppcheck`, and commercial ones (CodeSonar, Coverity, Polyspace, LDRA) where available.
- If a warning looks false, rewrite the code so it is obviously correct. Don't suppress it.
- Check flag names against the installed toolchain version.

## LOC-2: Predictable execution

**R3 (shall) Every terminating loop has a statically verifiable bound.**
- A checker must be able to see the maximum iteration count. For data-driven loops (lists, parsers, retries), add an explicit cap and treat exceeding it as an error.
- Exception: **one** intentionally non-terminating loop per task or thread, marked `/* @non-terminating@ */`.

```c
for (U32 i = 0U; (node != NULL) && (i < MAX_NODES); i++) { ... }
if (node != NULL) { return ERR_BOUND; }   /* cap hit: structure is corrupt */
```

**R4 (shall) No recursion**, direct or indirect. This keeps the call graph acyclic, so stack bounds can be derived. Use iteration with a fixed-size explicit stack instead.

**R5 (shall) No dynamic memory allocation after task initialization.** No `malloc`/`calloc`/`realloc`/`free`, `sbrk` or `alloca` once initialization is done. No VLAs either (same problem as `alloca`). Use static storage, or pools allocated once at init.

**R6 (should; single receive point is shall) Tasks communicate by IPC messages.**
- Prefer message passing over callbacks.
- A task never executes or directly touches another task's code or data.
- Each task receives all IPC messages at **one** point.
- Messages carry data, preferably no data pointers, and **never** function pointers.

**R7 (shall) Never use task delays to synchronize.** `sleep`/`taskDelay`-based "it'll be done by then" timing causes races and deadlocks. Use proper synchronization or messages.

**R8 (should) Every shared data object has a single owning task.** Only the owner writes. Ownership is transferred explicitly, preferably by IPC message. Non-owners may read. Shared objects without an owner need locks.

**R9 Semaphores and locks.**
- (should) Avoid using them to protect shared data. Prefer ownership plus IPC.
- (shall) When nesting is unavoidable, always acquire in one fixed, documented order.
- (shall) Unlock in the same function that locked.
- (should) Acquire/release and interrupt mask/unmask pairs live in the same function.
- Producer–consumer signalling is exempt: acquire and release may be in different tasks.

```c
/* Lock order (documented): g_cfg_lock -> g_log_lock */
int cfg_update(const cfg_t *in) {
    int rc = ERR;
    if (lock(&g_cfg_lock) == OK) {
        rc = cfg_apply(in);
        (void)unlock(&g_cfg_lock);      /* same function as lock */
    }
    return rc;
}
```

**R10 (shall) Use memory protection, safety margins and barrier patterns.** Use the OS/MMU/MPU protection as fully as possible. Where there is none, reserve guard areas, for example a fixed bit pattern above each task's stack limit, and check them periodically for corruption.

**R11 (shall) No `goto`, `setjmp` or `longjmp`.** Early `return` on error is fine.

**R12 (shall) Enum initializers.** Use `=` either on the first enumerator only, or on all of them. Nothing in between.

```c
typedef enum { MODE_IDLE = 0, MODE_RUN, MODE_SAFE } mode_t;          /* ok */
typedef enum { E_A = 1, E_B = 2, E_C = 4 } flags_t;                  /* ok */
typedef enum { X_A, X_B = 5, X_C } bad_t;                            /* violation */
```

## LOC-3: Defensive coding

**R13 (shall) Smallest possible scope.**
- Declare objects in the innermost scope that works. No inner declaration may shadow an outer one.
- (preferred) Use `const`/`enum` for immutable data, and `const` parameters where possible.
- Every `extern` declaration lives in one header that is included both where the object is defined and where it's used, so the compiler catches type mismatches. File-local objects are `static`.

**R14 (shall) Check every non-void return value**, or cast it to `(void)` explicitly to show it's deliberately ignored. Add a comment if the reason isn't obvious.

**R15 (shall) Check parameter validity.** Public functions (ones called from more than one task or module) validate all parameters on entry. For other calls, either the caller or the callee checks, and the choice is documented.

**R16 (shall use; should for density) Assertions as sanity checks.**
- Density: **every function longer than 10 lines should have at least one assertion.**
- Side-effect free. A failure triggers explicit recovery (typically returning an error), not just an abort.
- Don't write assertions a tool can prove always pass or always fail.
- Use static (compile-time) assertions for configuration and type assumptions.

For static assertions, don't use the common `STATIC_ASSERT` macro built on `##`, because R20 forbids token pasting. In C99, write a typedef by hand for each check. `_Static_assert` is cleaner but is C11, so it's a documented deviation from R1's C99 baseline.

```c
typedef char assert_ptr_is_32bit[(sizeof(void *) == 4U) ? 1 : -1];

#define c_assert(e) ((e) ? true : assert_report(__FILE__, __LINE__, #e))
int queue_put(queue_t *q, U32 v) {
    if (!c_assert(q != NULL))          { return ERR_PARAM; }
    if (!c_assert(q->count < Q_CAP))   { return ERR_FULL; }
    q->buf[q->tail] = v;
    q->tail = (q->tail + 1U) % Q_CAP;
    q->count++;
    return OK;
}
```

**R17 (should) Use size- and sign-specific types** (`U8`, `I16`, `U32`, …) instead of `int`, `short`, `long`. In modern code, define them over `<stdint.h>` (`typedef uint32_t U32;`) or use `uint32_t` directly if the project prefers.

**R18 (shall) Make evaluation order explicit** in compound expressions with parentheses. Don't rely on precedence for anything beyond the obvious: `(a << 2) | b`, `(x & MASK) != 0U`.

**R19 (shall) Boolean expressions have no side effects.** No `++`, assignments or impure calls inside conditions, including the right-hand side of `&&`/`||`, which may not be evaluated.

```c
if ((n > 0) && (buf[n++] == 0)) { ... }   /* violation */
```

## LOC-4: Code clarity

**R20 Limited preprocessor use.**
- (shall) Only `#include` and simple macros. No token pasting (`##`), no variadic macros (`...`), no recursive macros. Every macro expands to a complete syntactic unit (parenthesized expressions, `do { } while (0)` statements).
- (should) Limit conditional compilation (`#if`, `#ifdef`, `#elif`) to include guards. Justify every other use in a comment. N independent conditionals give up to 2^N builds to test.

**R21 (shall) No macro definitions inside a function or block.**

**R22 (shall) No `#undef`.**

**R23 (shall) `#else`, `#elif` and `#endif` are in the same file as their `#if`.**

**R24 (should) One statement or declaration per line.** Exception: the three clauses of a `for` header share a line.

**R25 (should) Functions: at most 60 lines and at most 6 parameters.** Beyond 6, pass a `const` struct pointer.

**R26 (should) At most two levels of indirection in a declaration.** `T **p` is the maximum; `T ***p` is a violation.

**R27 (should) At most two levels of dereferencing per object in a statement.** `p->q->r` is acceptable at the limit; anything deeper gets an intermediate local. (Power of Ten allows only one level; JPL allows two.)

**R28 (should) No pointer dereferences hidden in macros or typedefs.** `typedef node_t *node_ptr;` and `#define VAL(p) (*(p))` are violations.

**R29 (should) Avoid non-constant function pointers.** If they're truly needed, justify them and show by other means that control flow stays analyzable and no recursion results. A `const` table of function pointers is the acceptable form; a `switch` dispatch is usually better.

```c
static const handler_fn k_handlers[CMD_COUNT] = { cmd_noop, cmd_reset, cmd_dump };
```

**R30 (shall) Never convert a function pointer to or from any non-integral type** (for example `void *` or a different function-pointer type).

**R31 (shall) Only comments or other preprocessor directives may come before an `#include`.** Recommended file layout: includes, macros, typedefs, extern declarations, file-static declarations, functions.

---

## Deviations

Mark every deviation at the site so it can be found with grep:

```c
/* JPL-DEVIATION R29 (should): ISR vector table requires function pointers;
   table is const, all entries leaf functions, see docs/deviations.md#isr */
```
- A **shall** deviation needs the user's explicit approval and a recorded rationale, the in-project stand-in for JPL's independent waiver review.
- A **should** deviation needs a one-line justification.

## How to work

1. **Writing code:** confirm the target LOC, then write to it from the first line. Point out any user request that would break a shall rule before writing it, and offer compliant alternatives.
2. **Reviewing code:** go through the checklist level by level. Report each finding as `JPL R<n> (shall|should) – file:line – problem – fix`. Shall violations come first.
3. **Bringing heritage code up to standard:** LOC-1 first (warnings and analyzer clean), then LOC-2, LOC-3, LOC-4. Don't mix a large refactor with behavior changes.
4. **Relationship to Power of Ten:** JPL D-60411 includes and extends it. Where they differ (dereference depth, function-pointer strictness, assertion density), follow JPL when this skill applies.

## Review checklist

**LOC-1**
- [ ] R1 C99-conformant; no UB or unspecified behavior; no `#pragma`
- [ ] R2 zero compiler warnings at max level; zero analyzer findings

**LOC-2**
- [ ] R3 every terminating loop provably bounded; at most one `@non-terminating@` loop per task
- [ ] R4 no direct or indirect recursion
- [ ] R5 no heap, `alloca` or VLAs after init
- [ ] R6 tasks talk via IPC; single receive point; no function pointers in messages
- [ ] R7 no delays used for synchronization
- [ ] R8 shared data has one owning task (writer)
- [ ] R9 fixed documented lock order; unlock in the same function as lock
- [ ] R10 memory protection or stack guard patterns in place
- [ ] R11 no `goto`, `setjmp` or `longjmp`
- [ ] R12 enum initializers: first only, or all

**LOC-3**
- [ ] R13 minimal scope; no shadowing; externs in one shared header
- [ ] R14 every non-void return checked or `(void)`-cast
- [ ] R15 public functions validate parameters
- [ ] R16 at least one side-effect-free assertion per function over 10 lines, with recovery
- [ ] R17 sized types instead of `int`/`short`/`long`
- [ ] R18 explicit parentheses in compound expressions
- [ ] R19 no side effects in Boolean expressions

**LOC-4**
- [ ] R20 no `##`, varargs or recursive macros; macros are complete units; `#if` only for guards
- [ ] R21 no macros defined inside functions
- [ ] R22 no `#undef`
- [ ] R23 conditional directives balanced within one file
- [ ] R24 one statement or declaration per line
- [ ] R25 functions ≤ 60 lines and ≤ 6 parameters
- [ ] R26 at most 2 levels of indirection in declarations
- [ ] R27 at most 2 levels of dereferencing per statement
- [ ] R28 no dereferences hidden in macros or typedefs
- [ ] R29 no non-constant function pointers (or justified)
- [ ] R30 no function-pointer conversions to non-integral types
- [ ] R31 nothing but comments or directives before `#include`

*Source: JPL Institutional Coding Standard for the C Programming Language, JPL DOCID D-60411, Version 1.0, 3 March 2009 (external edition; LOC-5/6 MISRA material omitted).*
