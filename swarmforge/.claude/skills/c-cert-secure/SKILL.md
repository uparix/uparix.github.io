---
name: c-cert-secure
description: "Use when writing, reviewing or hardening C code for security: applies the SEI CERT C Coding Standard rules (memory, integers, strings, I/O, signals, concurrency, POSIX) with fixes and a checklist."
---

# SEI CERT C Coding Standard: secure C

CERT C lists the coding errors that cause real-world vulnerabilities in C, organized by area. Each **rule** (IDs 30–99, for example `INT32-C`) is normative: breaking it is likely to cause a defect or vulnerability, and conformance is meant to be checkable. **Recommendations** (IDs 00–29, for example `INT04-C`) are good practice but not required. This skill covers the rules and mentions a few key recommendations.

Cite findings as CERT rule IDs. The live rule set is on the SEI's GitHub-hosted site and wiki; the 2016 PDF edition is older. Rules evolve, so check the site when an exact title or exception matters.

## When to apply

- Any C code that handles untrusted input: network, files, IPC, command-line arguments, environment, user data.
- Any C code review where security is in scope.
- It complements safety standards (Power of 10, JPL, MISRA) rather than replacing them. CERT allows the heap and recursion, but demands they be used correctly. If a safety skill also applies, follow the stricter rule and point out conflicts.

## Highest-impact areas

In practice, look at these first: **ARR30, STR31/32, MEM30/34/35, INT30/31/32, FIO30/47, EXP33/34, ENV33, ERR33, SIG30, FIO45, CON43.**

---

## Preprocessor (PRE)
- **PRE30** Don't build universal character names (`\uXXXX`) by token concatenation.
- **PRE31** No side-effecting arguments (`i++`, function calls) to macros that may evaluate them more than once. Prefer `static inline` functions.
- **PRE32** No preprocessor directives inside the argument list of a function-like macro call (for example `memcpy(a, b, #ifdef X 1 #else 2 #endif)`). `memcpy` may be a macro.

## Declarations and initialization (DCL)
- **DCL30** Never let a pointer to an automatic object outlive it, for example by returning `&local` or storing it in a global.
- **DCL31** Declare every identifier before use. No implicit `int`, no implicit function declarations.
- **DCL36** No conflicting linkage (`static` and `extern`) for the same identifier.
- **DCL37** Don't declare reserved identifiers: leading `_` plus an uppercase letter or `__`, standard library names, `errno`, and so on.
- **DCL38** Declare flexible array members as `type name[];`, not `[1]` or `[0]`.
- **DCL39** Before copying a struct across a trust boundary (to user space, a network or a file), zero it with `memset` or copy it field by field, so padding doesn't leak data.
- **DCL40** Every declaration of a function or object must be compatible. Use one shared header.
- **DCL41** No declarations between `switch (x) {` and the first `case`; they are never initialized.
- **DCL42** (C23) Only mark functions `[[unsequenced]]` or `[[reproducible]]` if they truly are.

## Expressions (EXP)
- **EXP30** Don't modify an object twice, or read and modify it, without a sequence point between: `i = i++ + 1`, `f(i++, i)`.
- **EXP32** Access a `volatile` object only through `volatile`-qualified lvalues.
- **EXP33** Never read uninitialized memory: locals, `malloc` results, struct padding, or partially filled arrays. Compile with `-Wuninitialized` and use MSan or Valgrind.
- **EXP34** Check pointers that can be NULL (allocation results, lookups, parameters) before dereferencing them.
- **EXP35** Don't modify objects with temporary lifetime, such as arrays inside struct values returned by a function.
- **EXP36** Don't cast a pointer to a type with stricter alignment, for example `char *` to `uint32_t *`. Copy with `memcpy`.
- **EXP37** Call functions with the right number and types of arguments. Use prototypes everywhere and `-Wstrict-prototypes`.
- **EXP39** No type punning through incompatible pointers (strict aliasing). Use `memcpy` or a `union`.
- **EXP40** Never modify `const` objects, including by casting `const` away.
- **EXP42** Don't compare structs with `memcmp`; padding is indeterminate. Compare field by field.
- **EXP43** Respect `restrict`: no overlapping objects through `restrict` pointers. Use `memmove`, not `memcpy`, when regions may overlap.
- **EXP44** No side effects in operands of `sizeof`, `_Alignof` or `_Generic`; they aren't evaluated.
- **EXP45** No assignments inside `if`/`while`/`switch` conditions. The exception is an idiomatic parenthesized form compared explicitly: `while ((c = getc(f)) != EOF)`.
- **EXP46** Don't use `&`, `|` or `^` on Boolean-like operands where `&&` or `||` was meant.
- **EXP47** Call `va_arg` with the promoted type that was actually passed (`int` for `char` and `short`, `double` for `float`).

## Integers (INT)
- **INT30** Make sure unsigned operations don't wrap, wherever the result is used for sizes, indices or allocation.
- **INT31** Integer conversions must not lose or reinterpret data: watch signed/unsigned mixing, narrowing, and `size_t` versus `int`. Range-check before converting.
- **INT32** Signed overflow is undefined behaviour. Check *before* the operation.
- **INT33** Check divisors for zero, and `INT_MIN / -1` and `INT_MIN % -1` for signed types.
- **INT34** Shift amounts must be ≥ 0 and less than the operand's width. Don't left-shift negative values.
- **INT35** Use the type's *precision* (value bits), not `sizeof * CHAR_BIT`, when reasoning about shifts and ranges.
- **INT36** Pointer↔integer conversions are implementation-defined. Use `uintptr_t`/`intptr_t` and only where unavoidable.

```c
#include <stdckdint.h>          /* C23: ckd_add / ckd_sub / ckd_mul */
size_t total;
if (ckd_mul(&total, count, sizeof(item_t))) { return ERR_OVERFLOW; }

/* Pre-C23 portable checks */
if (b > 0 && a > INT_MAX - b)  { return ERR_OVERFLOW; }      /* a + b, signed */
if (count != 0 && size > SIZE_MAX / count) { return ERR_OVERFLOW; } /* count*size */
```
GCC and Clang also provide `__builtin_add_overflow` and related builtins. Test with `-fsanitize=undefined,integer` (Clang) or `-fsanitize=undefined` (GCC).

## Floating point (FLP)
- **FLP30** No floating-point loop counters. Count with integers and compute the float value.
- **FLP32** Check inputs to math functions for domain and range errors (`sqrt(-1)`, `log(0)`, `pow` overflow), or check `errno` or `fetestexcept` afterwards, depending on `math_errhandling`.
- **FLP34** Range-check before converting float→int or double→float.
- **FLP36** Know that large integers lose precision when converted to `float` or `double`.
- **FLP37** Compare floats by value, not with `memcmp`, because of +0/−0 and NaN.
- **FLP38** Pass `<tgmath.h>` type-generic macros only arguments of supported types.

## Arrays (ARR)
- **ARR30** Never form or use an out-of-bounds pointer or index. One-past-the-end may be formed but not dereferenced. Validate every index derived from input against the *actual* array length.
- **ARR32** If VLAs are used at all, range-check the size first (it must be > 0 and fit the stack). Better: don't use VLAs (`-Wvla`).
- **ARR36** Subtract or compare pointers only within the same array.
- **ARR37** Do pointer arithmetic only on array objects.
- **ARR38** Library calls (`memcpy`, `memset`, `fread`, `strncpy`, …) must never be given a size larger than the destination or source.
- **ARR39** Don't scale twice: `p + n * sizeof(*p)` is wrong, because pointer arithmetic already scales. Write `p + n`.

## Characters and strings (STR)
- **STR30** String literals are read-only. Use `const char *` for them, or a `char[]` array if you must modify.
- **STR31** Destination buffers must fit the data **plus the NUL terminator**. `strcpy`, `strcat`, `sprintf` and `gets` are banned in new code.
- **STR32** Only pass NUL-terminated data to string functions. `strncpy` doesn't guarantee termination.
- **STR34** Cast `char` to `unsigned char` before widening it to a larger integer (sign extension).
- **STR37** `isalpha`, `toupper` and the other `<ctype.h>` functions take `unsigned char` values or `EOF`: `isdigit((unsigned char)c)`.
- **STR38** Don't mix narrow (`char`/`str*`) and wide (`wchar_t`/`wcs*`) strings and functions.

```c
/* Bounded copy that always terminates and reports truncation */
int str_copy(char *dst, size_t dst_size, const char *src) {
    if (dst == NULL || src == NULL || dst_size == 0) { return ERR_PARAM; }
    int n = snprintf(dst, dst_size, "%s", src);
    if (n < 0)                       { return ERR_ENCODING; }
    if ((size_t)n >= dst_size)       { return ERR_TRUNCATED; }
    return OK;
}
```
`strlcpy`/`strlcat` (now in POSIX 2024 and glibc 2.38+) are fine where available. C11 Annex K (`strcpy_s`) is optional and rarely implemented outside MSVC, so don't depend on it for portable code.

## Memory management (MEM)
- **MEM30** No use after free. Set pointers to NULL after `free` when they outlive it, and never free twice.
- **MEM31** Free all dynamically allocated memory on every path, error paths included. Define ownership clearly.
- **MEM33** Allocate structs with flexible array members dynamically, and copy them with `memcpy` of the full size, not by struct assignment.
- **MEM34** Only `free` what `malloc`/`calloc`/`realloc`/`aligned_alloc` returned: no stack or static memory, and no interior pointers.
- **MEM35** Allocate enough: `malloc(n * sizeof *p)` with an overflow check (or `calloc(n, sizeof *p)`), and `+1` for string terminators.
- **MEM36** `realloc` doesn't preserve extended alignment. Use `aligned_alloc` plus a copy instead.

```c
void *tmp = realloc(buf, new_size);       /* never assign realloc straight back to buf */
if (tmp == NULL) { free(buf); return ERR_NOMEM; }
buf = tmp;
```
Test with `-fsanitize=address` (ASan) and Valgrind.

## Input/output (FIO)
- **FIO30** Never pass input as a format string: `printf("%s", s)`, never `printf(s)`. Enable `-Wformat=2 -Werror=format-security`.
- **FIO32** Don't open device paths (`/dev/...`, `CON`, FIFOs) where only regular files make sense. Check with `fstat` after opening, use `O_NONBLOCK` and `O_NOFOLLOW` as appropriate.
- **FIO34** Store `getc`/`fgetc` results in an `int` and compare with `EOF` (also check `feof`/`ferror` where `char` and `int` have the same width).
- **FIO37** After `fgets` succeeds, the string can still be empty or lack a `'\n'`. Check before indexing `buf[strlen(buf)-1]`.
- **FIO38** Never copy a `FILE` object. Use `FILE *` only.
- **FIO39** Between reading and writing the same stream, call `fflush`, `fseek`, `fsetpos` or `rewind`.
- **FIO40** If `fgets` fails, the buffer contents are indeterminate. Reset it, for example `buf[0] = '\0'`.
- **FIO41** No side-effecting stream arguments to `getc` or `putc`; they may be macros.
- **FIO42** Close every file you open, on every path.
- **FIO44** Only pass `fsetpos` values that came from `fgetpos`.
- **FIO45** Avoid check-then-use races (TOCTOU) on files. Open first, then `fstat` the descriptor. Create files with `O_CREAT | O_EXCL`. Use `openat` and `O_NOFOLLOW`. Never `access()` then `open()`.
- **FIO46** Don't use a `FILE *` after `fclose`.
- **FIO47** Format specifiers must match argument types (`%zu` for `size_t`, `%" PRIu32 "` for `uint32_t`).

## Environment (ENV)
- **ENV30** Don't modify the strings returned by `getenv`, `setlocale`, `localeconv`, `asctime` or `strerror`.
- **ENV31** Don't keep an environment pointer (`envp`, `environ`) across `setenv`, `putenv` or `unsetenv`.
- **ENV32** `atexit` handlers must return normally: no `exit`, `longjmp` or abort-style escapes.
- **ENV33** **Don't call `system()`** (shell injection). Use `execve`/`posix_spawn` with an explicit argument vector and a sanitized environment.
- **ENV34** Copy the result of `getenv`/`strerror`/`asctime` and similar before calling them again; the next call may overwrite it.

## Signals (SIG)
- **SIG30** Signal handlers may call only async-signal-safe functions. No `printf`, `malloc` or `exit`; `_Exit` and `write` are allowed.
- **SIG31** Handlers may touch only `volatile sig_atomic_t` or lock-free atomics. Set a flag and handle it in the main loop.
- **SIG34** Don't call `signal()` inside interruptible handlers. Use `sigaction`, which doesn't reset handlers on delivery.
- **SIG35** Don't return from handlers for `SIGFPE`, `SIGILL` or `SIGSEGV` caused by computation. Terminate instead.

```c
static volatile sig_atomic_t g_stop = 0;
static void on_term(int sig) { (void)sig; g_stop = 1; }
/* main loop: while (!g_stop) { ... }  installed via sigaction() */
```

## Error handling (ERR)
- **ERR30** Set `errno = 0` before calling a library function that reports errors only through `errno` (for example `strtol`). Read `errno` only when the function signalled failure.
- **ERR32** Don't rely on `errno` after functions that don't specify it, or after a signal handler.
- **ERR33** Detect and handle *every* standard library error return: `malloc`, `fopen`, `fclose`, `fwrite`, `snprintf`, `time`, and so on.
- **ERR34** Convert strings to numbers with `strtol`/`strtoul`/`strtod` and check `errno`, the end pointer and the range. Never use `atoi`, `atol`, `atof` or `sscanf("%d")` on untrusted input.

```c
int parse_u16(const char *s, uint16_t *out) {
    char *end = NULL;
    errno = 0;
    unsigned long v = strtoul(s, &end, 10);
    if (end == s || *end != '\0')     { return ERR_FORMAT; }
    if (errno == ERANGE || v > UINT16_MAX) { return ERR_RANGE; }
    if (s[0] == '-')                  { return ERR_RANGE; }   /* strtoul accepts "-1" */
    *out = (uint16_t)v;
    return OK;
}
```

## Concurrency (CON)
- **CON30** Free thread-specific storage (`tss_delete` and destructors).
- **CON31** Don't destroy a locked mutex.
- **CON32** Adjacent bit-fields share memory. Protect them with one lock, or don't share them between threads.
- **CON33** Use reentrant variants of non-thread-safe library functions: `strtok_r`, `localtime_r`, `strerror_r`, and no `rand()` across threads.
- **CON34** Objects shared with threads must outlive them: no pointers to a thread-creator's locals unless it joins first.
- **CON35** Acquire locks in one global, documented order.
- **CON36 / CON41** Wrap `cnd_wait`/`pthread_cond_wait` and `atomic_compare_exchange_weak` in loops that re-check the condition (spurious wake-ups and failures).
- **CON37** Don't call `signal()` in multithreaded programs.
- **CON38** Use `cnd_broadcast`, or a unique condition variable per predicate, so threads aren't starved.
- **CON39** Join or detach each thread exactly once.
- **CON40** Read an atomic variable once per expression. Load it into a local, then compute.
- **CON43** No data races. All shared mutable data is protected by a mutex or accessed atomically. Test with `-fsanitize=thread`.

## Miscellaneous (MSC)
- **MSC30 / MSC32** No `rand()` for anything security-relevant. Use a CSPRNG: `getrandom()`, `arc4random_buf()` (BSD, macOS, glibc 2.36+) or `BCryptGenRandom`. Seed non-crypto PRNGs properly.
- **MSC33** Don't pass out-of-range `struct tm` values to `asctime`. Use `strftime`.
- **MSC37** Every path through a non-void function returns a value (`-Wreturn-type`).
- **MSC38** Don't take the address of, or redefine, library identifiers that may be macros (`assert`, `errno`, `setjmp`, …).
- **MSC39** Don't use a `va_list` after passing it to a function that called `va_arg` on it. Use `va_copy`.
- **MSC40** Don't violate constraints of the C standard, even if the compiler accepts it.
- **MSC41** **Never hard-code secrets** (passwords, keys, tokens) in source or binaries.

## POSIX (POS)
- **POS30** `readlink` doesn't NUL-terminate. Pass `size - 1` and terminate yourself.
- **POS34** `putenv` stores the pointer itself: never pass an automatic buffer. Prefer `setenv`.
- **POS35** Don't `lstat`-then-`open` to detect symlinks. Open with `O_NOFOLLOW` and `fstat`.
- **POS36 / POS37** Drop privileges in the right order (supplementary groups, then GID, then UID) and verify each step succeeded (`setuid`/`setgid` return values, then try to regain).
- **POS38** After `fork`, close inherited descriptors you don't need. Open files with `O_CLOEXEC`.
- **POS39** Convert byte order (`htonl`/`ntohl`, …) for data crossing systems or networks.
- **POS44 / POS47** Don't kill threads with signals or asynchronous cancellation.
- **POS48** Only the owning thread unlocks or destroys its mutex.
- **POS49** Data shared between threads needs a mutex, and no adjacent unprotected data in the same memory location (bit-fields, packed fields).
- **POS50** Shared objects must outlive the threads that use them.
- **POS51** Lock POSIX mutexes in a predefined order.
- **POS52** Don't block (I/O, `sleep`, waiting on another lock) while holding a lock.
- **POS53** Use one mutex per condition variable for concurrent waits.
- **POS54** Check POSIX return values. Many return an error number instead of setting `errno` (all `pthread_*` functions).

## Windows (WIN)
- **WIN30** Pair allocators and deallocators: `HeapAlloc`/`HeapFree`, `LocalAlloc`/`LocalFree`, `CoTaskMemAlloc`/`CoTaskMemFree`, and never mix with `malloc`/`free`.

---

## Toolchain support

Rules are enforced by tools plus review. A baseline:

```
-Wall -Wextra -Wpedantic -Werror -Wformat=2 -Werror=format-security
-Wconversion -Wsign-conversion -Wshadow -Wvla -Wstrict-prototypes
-Wimplicit-fallthrough -Wnull-dereference
-D_FORTIFY_SOURCE=3 -O2 -fstack-protector-strong -fstack-clash-protection
-fPIE -pie -Wl,-z,relro,-z,now          (Linux; GCC 14+: -fhardened)
```
- Static: `clang-tidy` (`cert-*`, `bugprone-*`, `clang-analyzer-security.*`), `gcc -fanalyzer`, `cppcheck` (with the CERT addon), and commercial tools with CERT C coverage (CodeSonar, Coverity, Polyspace, Parasoft, Helix QAC).
- Dynamic: ASan, UBSan, TSan and MSan in tests; fuzz every input parser with libFuzzer or AFL++.
- Check flag availability for the installed compiler. Follow the OpenSSF Compiler Options Hardening Guide for the current recommended set.

## How to work

1. **Writing code:** treat every byte from outside the process as hostile. Validate length, range and format at the trust boundary, then keep sizes in `size_t` with checked arithmetic.
2. **Reviewing code:** trace untrusted data from where it enters to where it's used (buffers, sizes, indices, format strings, paths, commands). Report each finding as `CERT <ID> – file:line – how it's exploitable – fix`, ordered by impact: memory corruption and injection first, then information leaks, then denial of service and robustness.
3. Give a concrete fix, not just the rule. If a fix changes behavior or an API, present options and let the user decide.
4. Don't claim the code is "CERT compliant" from review alone. Say which rules were checked and recommend tool-based verification.

## Review checklist
- [ ] Every index and size from input is range-checked against real buffer sizes (ARR30, ARR38, STR31)
- [ ] All arithmetic feeding allocation, sizes or indices is overflow-checked (INT30, INT32, MEM35)
- [ ] No narrowing or sign-confused conversions on sizes (INT31)
- [ ] No `gets`, `strcpy`, `strcat` or `sprintf`; all strings terminated (STR31, STR32)
- [ ] No user-controlled format strings; specifiers match types (FIO30, FIO47)
- [ ] No use-after-free, double free or invalid free; every path frees (MEM30, MEM31, MEM34)
- [ ] `realloc` result assigned to a temporary first (MEM30, MEM31)
- [ ] No uninitialized reads; NULL checked before dereference (EXP33, EXP34)
- [ ] No strict-aliasing, alignment or `const` violations (EXP36, EXP39, EXP40)
- [ ] Every library and POSIX error return handled; `errno` used correctly (ERR30, ERR33, POS54)
- [ ] No `atoi`/`atol`; `strto*` fully checked (ERR34)
- [ ] No `system()`; exec with argument vectors (ENV33)
- [ ] Files opened safely: no TOCTOU, `O_EXCL`/`O_NOFOLLOW`/`O_CLOEXEC` (FIO45, POS35, POS38)
- [ ] Signal handlers only set `volatile sig_atomic_t` and call async-safe functions (SIG30, SIG31)
- [ ] No data races; lock order defined; condition waits in loops (CON43, CON35, CON36)
- [ ] Struct padding zeroed before crossing trust boundaries (DCL39)
- [ ] CSPRNG for security-relevant randomness; no hard-coded secrets (MSC30, MSC41)
- [ ] Privilege drop ordered and verified (POS36, POS37)
- [ ] Builds clean with hardening flags; ASan/UBSan/TSan and fuzzing run in CI

*Source: SEI CERT C Coding Standard (Carnegie Mellon University Software Engineering Institute), rules as listed on the SEI secure-coding-standards site, December 2026. Rule titles here are summarized; the SEI site is authoritative.*
