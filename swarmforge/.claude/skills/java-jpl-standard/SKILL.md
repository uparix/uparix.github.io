---
name: java-jpl-standard
description: "Use when writing, reviewing or refactoring Java for reliability: applies the JPL Institutional Coding Standard for Java (53 rules) updated for modern Java, with tooling and a review checklist."
---

# JPL Institutional Coding Standard for Java (2009), modernized

JPL's Java standard, written by Klaus Havelund. Its main goal is to **reduce the probability of run-time errors**; its secondary goal is readability and maintainability. It has 53 rules (R01–R53). Most describe patterns to avoid; a few are process rules.

**Scope:** JPL ground software, which can still be mission critical. It's lighter than the C flight standard. Java code may create objects at any time, may use recursion, and doesn't need statically verifiable loop bounds. Don't carry the C "no heap / no recursion" rules over to Java.

**Status of the rules:** the original doesn't rank its rules. It calls them guidelines and says every rule has exceptions and shouldn't be taken to extremes. This skill keeps that spirit: deviations are fine **with a stated reason**. Silent deviations are not.

The rule numbers are JPL's. The section grouping, the modern-Java notes and the tool mappings were added by this skill. Cite findings as `JPL-J R<nn>`.

## Baseline assumptions
- Java 17+ (adjust if the project targets something else). Use records, sealed types, pattern matching, switch expressions and `var` where they make the rules easier to follow.
- Null safety via **JSpecify** (`@NullMarked` per package, `@Nullable` where needed), checked by **NullAway**.
- For security-specific rules, use the companion skill `java-cert-secure`.

---

## Process (R01–R04)

**R01 Compile with checks turned on.** Use `javac -Xlint:all -Werror` (relax specific lints only with a justification), plus **Error Prone**, which runs as a compiler plugin and fails the build on bug patterns.

**R02 Apply static analysis.** Gate CI on at least one bug-finding analyzer with zero unexplained findings:
- Error Prone + NullAway (compile time)
- SpotBugs (bytecode; add FindSecBugs for security)
- PMD (code quality); Checkstyle for style; SonarQube as an aggregator if one is already in use
- If a finding is a false positive, rewrite the code so it's obviously correct, or suppress it narrowly with a comment that says why.

**R03 Document public elements.** Every public class, interface, method and constructor gets Javadoc: the contract, parameters, return value, exceptions and nullness. Run `-Xdoclint` in the build.

**R04 Write unit tests.** JUnit 5 for every public behavior, including error paths. Measure coverage (JaCoCo) and consider mutation testing (PIT) for critical code.

## Naming (R05–R06)

**R05 Use the standard naming conventions.** `UpperCamelCase` for types, `lowerCamelCase` for methods and fields, `UPPER_SNAKE_CASE` for constants, lowercase reversed-domain package names.

**R06 Don't override field or class names.** No field that hides a superclass field, no local or parameter that shadows a field (except constructor and setter parameters assigned to `this.x`), and no class names that clash with `java.lang` or other common JDK types (`String`, `Object`, `List`, …).

## Packages, classes and interfaces (R07–R16)

**R07 Make imports explicit.** No wildcard imports (`import java.util.*`). Static imports only for well-known constants and assertion libraries.

**R08 No cyclic package or class dependencies.** Enforce this with ArchUnit, JDepend or JPMS modules (`module-info.java`).

**R09 Obey the `equals()` contract:** reflexive, symmetric, transitive, consistent, and `x.equals(null) == false`.

**R10 Define both `equals()` and `hashCode()`,** consistently. Prefer **records**, which generate both correctly.

**R11 Redefine `equals()` when a subclass adds fields that matter for equality.** Better still, avoid the problem: make value classes `final` or records, and use composition (R16).

**R12 Declare `equals` with parameter type `Object`.** `equals(MyType o)` overloads instead of overriding. Always add `@Override`.

```java
@Override public boolean equals(Object o) {
    return o instanceof Point p && x == p.x && y == p.y;     // pattern matching
}
@Override public int hashCode() { return Objects.hash(x, y); }
// or simply: public record Point(int x, int y) {}
```

**R13 Don't use finalizers.** Finalization is deprecated for removal (JEP 421). Use `AutoCloseable` with try-with-resources, and `java.lang.ref.Cleaner` as a safety net.

**R14 Don't implement `Cloneable`.** Use copy constructors or static factories (`Foo.copyOf(foo)`), or immutable types.

**R15 Don't call non-final (overridable) methods in constructors.** The subclass override runs before the subclass is initialized. Call only `private`, `static` or `final` methods.

**R16 Prefer composition to inheritance.** Make classes `final` unless they're designed for extension. Use `sealed` hierarchies when the set of subtypes is closed.

## Fields and methods (R17–R26)

**R17 Make fields private.** Expose state through methods. Constants (`static final` immutable values) are the exception.

**R18 No static mutable fields.** Global mutable state breaks testing and thread safety. Use dependency injection, or pass the state explicitly.

**R19 Declare immutable fields `final`,** and prefer fully immutable classes (all fields `final`, no setters, defensive copies of mutable components, for example `List.copyOf`).

**R20 Initialize fields before use.** Assign every field in every constructor path. Don't rely on default `null` or `0` to mean "not set"; use `Optional` for return values, or explicit state.

**R21 Use assertions.** Use `assert` for internal invariants that "can't happen", and enable them in tests (`-ea`). Never use `assert` to validate public method arguments; use `Objects.requireNonNull` or explicit checks that throw `IllegalArgumentException`, because assertions are disabled in production by default. Assertions must have no side effects.

**R22 Use annotations:** `@Override` always, `@FunctionalInterface`, `@Deprecated(since=…, forRemoval=…)`, `@SafeVarargs` where it's valid, and JSpecify `@Nullable`/`@NullMarked`.

**R23 Restrict method overloading.** Don't overload methods with the same number of parameters where the types could be confused (especially boxing or lambda overloads). Use distinct names (`writeInt` / `writeLong`).

**R24 Don't assign to parameters.** Treat parameters as `final`. Use a local variable instead.

**R25 Don't return `null` arrays or collections.** Return empty ones (`List.of()`, `new T[0]`). For "maybe one value", return `Optional<T>`. Never return `null` from a method declared to return `Optional`.

**R26 Don't call `System.exit`** outside the application's single entry point. Libraries and services throw exceptions instead.

## Declarations and statements (R27–R43)

**R27 One concept per line:** one declaration and one statement per line.

**R28 Use braces in all control structures**, even single-statement bodies.

**R29 No empty blocks.** An intentionally empty `catch` or loop body needs a comment explaining why. (Empty catch blocks also break R42.)

**R30 Use `break` in switch statements** (no accidental fall-through). Better: use arrow-form `switch` (`case X ->`), which can't fall through. Mark intentional fall-through with a comment.

**R31 End switch statements with `default`.** For switch *expressions* over `enum` or `sealed` types, an exhaustive switch with no `default` is preferred, because the compiler then flags new cases. Note this as the modern exception.

**R32 End `if / else if` chains with `else`,** even if the `else` only throws or logs an "impossible" state.

**R33 Restrict side effects in expressions.** No assignments or `++`/`--` inside larger expressions or conditions. The one accepted idiom is `while ((line = r.readLine()) != null)`.

**R34 Use named constants for non-trivial literals.** No magic numbers or strings; 0, 1 and -1 are usually fine inline.

**R35 Make operator precedence explicit** with parentheses when mixing operator kinds (`&&` with `||`, shifts with arithmetic, `?:` inside expressions).

**R36 Don't compare object references with `==`.** Use `equals()` (`Objects.equals` when either side may be null). Exceptions: enums, `null` checks, and deliberate identity checks with a comment. Boxed numbers compared with `==` are a classic bug: `Integer` caches only −128..127.

**R37 Use only the short-circuit logical operators** `&&` and `||` on booleans, never `&` or `|`.

**R38 No octal literals** (`010` is 8). This includes zero-padded numbers in tables.

**R39 No floating-point equality.** Compare with a tolerance (`Math.abs(a - b) <= eps`), use `BigDecimal.compareTo` for money and decimals, and `Double.compare` for ordering.

**R40 Use one result type in conditional expressions.** `cond ? intVal : longVal` and mixed boxed/primitive branches silently convert, and can throw an NPE when unboxing.

**R41 Don't concatenate strings with `+` inside loops.** Use `StringBuilder`, `String.join` or `Collectors.joining`.

**R42 Don't drop exceptions.** Every `catch` handles the exception, wraps and rethrows it (preserving the cause), or logs it with context. Never swallow an exception silently. `InterruptedException`: restore the interrupt flag (`Thread.currentThread().interrupt()`) or propagate it.

**R43 Don't exit a `finally` block abruptly.** No `return`, `break`, `continue` or `throw` in `finally`; they discard the original exception. Use try-with-resources for cleanup.

## Types and numerics (R44–R48)

**R44 Use generics.** No raw types. Compile with `-Xlint:rawtypes,unchecked` and fix the warnings rather than suppressing them.

**R45 Use interfaces as types when available:** `List<T> x = new ArrayList<>()`, with parameters and return types declared as interfaces.

**R46 Prefer primitive types to boxed types** where null isn't meaningful. This avoids unboxing NPEs, `==` comparison bugs and allocation cost.

**R47 Don't remove literals from collections.** `list.remove(1)` on a `List<Integer>` removes *index* 1, not the value 1. Use `remove(Integer.valueOf(1))`. Similar mismatches exist with `Set<Short>.remove(int)`; Error Prone's `CollectionIncompatibleType` catches them.

**R48 Restrict numeric conversions.** No silent narrowing. Use `Math.toIntExact`, `Math.addExact` and `Math.multiplyExact`, or range-check before casting. Beware integer overflow in sizes, indexes and time calculations.

## Concurrency (R49–R52)

**R49 Program against data races.** Every piece of shared mutable state is guarded by one lock, is `volatile` (for single reads and writes), uses `java.util.concurrent` atomics or concurrent collections, or is confined to a single thread. Best of all: make it immutable. Document the policy (`// guarded by lock`).

**R50 Program against deadlocks.** Acquire locks in a single global order, keep critical sections short, don't call unknown code (callbacks, overridable methods) while holding a lock, and prefer `tryLock` with a timeout for unusual lock combinations.

**R51 Don't rely on the scheduler for synchronization.** No `Thread.sleep`, `yield` or priorities to order threads. Use `CountDownLatch`, `CompletableFuture`, queues, and so on.

**R52 Use `wait` and `notify` safely.** Always `wait()` in a loop that rechecks the condition, hold the monitor, and prefer `notifyAll()`. Better: use higher-level `java.util.concurrent` constructs (`BlockingQueue`, `Condition`, `Semaphore`).

Modern notes:
- With **virtual threads** (Java 21+), avoid long blocking inside `synchronized` on JDKs before 24, where it pins the carrier thread; use `ReentrantLock` there. Never pool virtual threads.
- Executors: shut them down explicitly, or use try-with-resources on `ExecutorService` (Java 19+).

## Complexity (R53)

**R53 Reduce code complexity.** Keep methods short and focused. As a practical gate, flag cyclomatic complexity above about 10 per method, methods longer than about 60 lines, and nesting deeper than about 4 levels (PMD/Checkstyle metrics). These thresholds are this skill's defaults; the original doesn't specify numbers.

---

## Deviations

```java
// JPL-J R18 deviation: static cache required by framework SPI; access is
// confined to the synchronized accessor below; see ADR-012.
```
Keep deviations local, justified and searchable.

## How to work
1. **Writing code:** follow the rules from the first line. Prefer language features that make violations impossible (records, sealed types, arrow switch, try-with-resources, immutable collections).
2. **Reviewing code:** report findings as `JPL-J R<nn> – file:line – problem – fix`. Order: correctness and concurrency first (R09–R15, R36, R40, R42–R43, R47–R52), then robustness (R17–R26, R44–R48), then clarity (R27–R35, R53).
3. **When the user's request conflicts with a rule:** name the rule and the risk, give options, and let the user decide.
4. **Don't apply the C rules (no heap, no recursion, fixed loop bounds) to Java.** The standard explicitly lifts them.

## Review checklist
- [ ] R01–R02 `-Xlint:all -Werror`, Error Prone + NullAway, SpotBugs/PMD clean
- [ ] R03–R04 public API documented; unit tests cover behavior and error paths
- [ ] R05–R07 naming conventions; no shadowing or hiding; no wildcard imports
- [ ] R08 no package or class cycles
- [ ] R09–R12 equals/hashCode correct, consistent, `equals(Object)` with `@Override` (or a record)
- [ ] R13–R15 no finalizers, no `Cloneable`, no overridable calls in constructors
- [ ] R16 classes `final`/`sealed` unless designed for extension
- [ ] R17–R20 private fields, no static mutable state, `final` where possible, fields always initialized
- [ ] R21–R22 assertions for invariants only; `@Override` and nullness annotations used
- [ ] R23–R26 no confusing overloads, no parameter reassignment, no null collections, no `System.exit`
- [ ] R27–R35 one statement per line, braces, no empty blocks, safe switches, else-terminated chains, no hidden side effects, named constants, explicit precedence
- [ ] R36–R41 no reference equality on objects, no `&`/`|` on booleans, no octal, no float equality, one result type in `?:`, no `+` in loops
- [ ] R42–R43 no swallowed exceptions; `InterruptedException` handled; no abrupt `finally`
- [ ] R44–R48 no raw types, interface types, primitives where possible, `remove(int)` vs `remove(Object)` checked, exact or checked numeric conversions
- [ ] R49–R52 shared state guarded or immutable; lock order; no sleep-based synchronization; `wait` in loops or java.util.concurrent used
- [ ] R53 complexity, length and nesting within limits

*Source: JPL Institutional Coding Standard for the Java Programming Language, Jet Propulsion Laboratory, 2009 (K. Havelund). Rule titles are paraphrased; the section grouping, modern-Java notes and thresholds are this skill's additions.*
