---
name: java-cert-secure
description: "Use when writing, reviewing or hardening Java for security: applies the SEI CERT Oracle Coding Standard for Java (injection, deserialization, exceptions, concurrency, I/O) updated for modern JDKs, with fixes and a checklist."
---

# SEI CERT Oracle Coding Standard for Java: secure Java

CERT's Java rules list the coding errors that lead to exploitable vulnerabilities, grouped by area. Rule IDs look like `IDS00-J`. Rules are normative; the separate recommendations (in *Java Coding Guidelines*) are good practice. This skill covers the rules (Android-only DRD rules are left out).

Cite findings by CERT ID. The live list is on the SEI's GitHub-hosted secure-coding site and wiki. The rule titles here are paraphrased; the site is authoritative.

## Read this first: the standard's age

The book edition targets **Java SE 6/7**. Adjust for modern JDKs:
- **Security Manager:** deprecated for removal (JEP 411, Java 17) and permanently disabled in Java 24 (JEP 486). Rules built on it (much of **SEC**, **ENV00/01/03**, **SER04**, parts of **LCK00/05** and **ERR09**) no longer protect anything by themselves. Read them as **trust-boundary** guidance: code from other modules or libraries, or data from users and services, is untrusted. Enforce boundaries with module encapsulation (JPMS), process and container isolation, and input validation instead.
- **Deserialization:** use JEP 290/415 **serialization filters** (`ObjectInputFilter`, `jdk.serialFilter`), and avoid Java serialization altogether where possible.
- **Finalizers:** deprecated for removal (JEP 421).
- Oracle's *Secure Coding Guidelines for Java SE* (v11.0, June 2025) is the more current companion. Prefer its advice where the two differ for modern JDKs.

## When to apply
- Any Java that handles untrusted input: HTTP, messaging, files, archives, XML/JSON, database results, environment, configuration.
- Security reviews. It complements the reliability skill `java-jpl-standard`.

## Highest-impact areas (review these first)
**IDS00 (SQLi), IDS07 (command injection), IDS16/IDS17 (XML injection/XXE), SER12 (untrusted deserialization), FIO16/IDS04 (path traversal, zip slip), IDS03/FIO13/ERR01 (leaking data through logs and exceptions), MSC02/MSC03 (randomness, hard-coded secrets), MSC00 (TLS).**

---

## Input validation and data sanitization (IDS)
- **IDS00** Prevent SQL injection: only `PreparedStatement` with bound parameters (JPA/JPQL parameters, Spring `JdbcTemplate` with `?`/named parameters). Never concatenate input into SQL, HQL or JPQL. Allow-list dynamic identifiers (column names, sort order).
- **IDS01 / IDS11** Normalize first (`Normalizer.normalize(s, NFKC)`), do any other string changes, and *then* validate. Validation before transformation can be bypassed.
- **IDS03** Don't log unsanitized input. Strip or encode CR/LF and control characters (log forging), and use structured logging with parameters (`log.info("user={}", u)`).
- **IDS04** Extract zips safely: canonicalize every entry path and check that it stays inside the target directory (zip slip); cap entry count, total uncompressed size and compression ratio (zip bombs).
- **IDS06** Keep user input out of format strings: `String.format("%s", input)`, never `String.format(input)`.
- **IDS07** No shell: never `Runtime.exec("sh -c " + input)`. Use `ProcessBuilder` with a fixed command and an argument list, and allow-list the arguments.
- **IDS08** Quote untrusted data in regexes (`Pattern.quote`), and guard against ReDoS (avoid nested quantifiers on input; bound input length).
- **IDS14** Never trust hidden form fields, cookies or any other client-side state. Re-derive or verify it on the server.
- **IDS15** Don't let sensitive data cross trust boundaries (responses, logs, error messages, URLs).
- **IDS16** Prevent XML injection: build XML with a real API (DOM/StAX/JAXB), never by string concatenation; validate against a schema.
- **IDS17** Prevent XXE: disable DTDs and external entities on every parser.

```java
DocumentBuilderFactory f = DocumentBuilderFactory.newInstance();
f.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true);
f.setFeature("http://xml.org/sax/features/external-general-entities", false);
f.setFeature("http://xml.org/sax/features/external-parameter-entities", false);
f.setXIncludeAware(false);
f.setExpandEntityReferences(false);
f.setAttribute(XMLConstants.ACCESS_EXTERNAL_DTD, "");
f.setAttribute(XMLConstants.ACCESS_EXTERNAL_SCHEMA, "");
```

## Declarations and initialization (DCL)
- **DCL00** No class-initialization cycles (static initializers that depend on each other).
- **DCL01** Don't reuse public JDK identifiers for your own classes (`List`, `Date`, `Vector`, …).
- **DCL02** Don't modify collection elements through the loop variable of an enhanced `for` expecting it to change the collection.

## Expressions (EXP)
- **EXP00** Don't ignore return values: `String.replace`, `BigDecimal.add`, `File.delete`, `Lock.tryLock`, `InputStream.read`, `Queue.offer`. Error Prone's `CheckReturnValue` catches many of these.
- **EXP01** Don't pass or dereference `null` where an object is required. Use JSpecify + NullAway and `Objects.requireNonNull` at boundaries.
- **EXP02** Compare arrays with `Arrays.equals` or `Arrays.deepEquals`, not `equals`.
- **EXP03** Don't compare boxed primitives with `==`/`!=`.
- **EXP04** Don't call collection methods (`contains`, `remove`, `get`) with arguments of the wrong type; they silently return false or null.
- **EXP05** Don't write and then read or write the same variable within one expression.
- **EXP06** Assertions must have no side effects.
- **EXP07** Don't keep needed data only in weak references (`WeakHashMap` keys, `WeakReference`).

## Numeric types and operations (NUM)
- **NUM00** Detect or prevent integer overflow in sizes, lengths, indexes, money and time: `Math.addExact`, `multiplyExact`, `toIntExact`, or `long`/`BigInteger`.
- **NUM01** Don't mix bitwise and arithmetic operations on the same data.
- **NUM02** Check divisors for zero (and `Integer.MIN_VALUE / -1`).
- **NUM03** Use types wide enough for unsigned data (`int` for unsigned bytes, `Byte.toUnsignedInt`, `Integer.toUnsignedLong`).
- **NUM04** No floating point where exact results are needed: use `BigDecimal` or integer cents for money.
- **NUM07 / NUM08** Use `Double.isNaN`/`isInfinite`, never `== NaN`. Reject NaN and Infinity in input.
- **NUM09** No floating-point loop counters.
- **NUM10** Build `BigDecimal` from strings or `BigDecimal.valueOf(double)`, not `new BigDecimal(0.1)`.
- **NUM11** Don't compare floats via their string forms.
- **NUM12 / NUM13** Range-check narrowing conversions. Know that `long` → `float`/`double` loses precision.
- **NUM14** Shifts: the amount is masked (`& 31` / `& 63`). Use `>>>` for unsigned right shifts. Watch the promotion of `byte` and `short`.

## Characters and strings (STR)
- **STR00** Don't split byte streams in the middle of a multi-byte character. Decode with a `CharsetDecoder` or `Reader`.
- **STR01** A `char` isn't a code point. Use `codePoints()`, `Character.isLetter(int)` and so on for non-BMP text.
- **STR02** Pass a locale explicitly for case conversion and comparison of identifiers: `toUpperCase(Locale.ROOT)` (the Turkish-i bug).
- **STR03** Don't store binary data in `String`. Use `byte[]` or Base64.
- **STR04** Use an explicit, shared charset between systems (UTF-8).

## Object orientation (OBJ)
- **OBJ01** Limit field accessibility: `private` by default.
- **OBJ02** When changing a superclass, keep subclasses' invariants and security checks intact.
- **OBJ03** Prevent heap pollution: no raw types; `@SafeVarargs` only on methods that are truly safe.
- **OBJ04 / OBJ05 / OBJ06 / OBJ13** Don't leak references to internal mutable state, and copy mutable inputs defensively: `List.copyOf`, `new Date(d.getTime())`, `array.clone()` on input and output. Prefer immutable types (records with immutable components, `java.time`).
- **OBJ07** Sensitive classes must not be copyable: no `Cloneable`, no copy constructors, and not `Serializable`.
- **OBJ08** Nested classes must not expose the outer class's private members.
- **OBJ09** Compare `Class` objects, not class names (class loaders can make names collide).
- **OBJ10** No `public static` non-final fields.
- **OBJ11** Constructors that throw can leave partially built objects reachable (finalizer attacks). Make classes `final`, validate in a static factory before calling the constructor, or check in a private constructor.
- **OBJ12** Honor annotations that are part of the object's contract (for example `@ThreadSafe`, `@Immutable`).
- **OBJ14** Don't use an object after it has been released or closed.

## Methods (MET)
- **MET00** Validate arguments of public and protected methods (null, range, format), throwing `IllegalArgumentException` or `NullPointerException`.
- **MET01** Never validate arguments with `assert`; assertions are disabled in production.
- **MET02** Don't use deprecated or obsolete APIs (`Date`/`Calendar` → `java.time`, `Vector`/`Hashtable`, `Thread.stop`). Build with `-Xlint:deprecation,removal`.
- **MET03** Methods that perform security checks are `private` or `final`.
- **MET04** Don't widen the accessibility of overridden methods.
- **MET05 / MET06** No overridable method calls in constructors or `clone()`.
- **MET07** Don't hide superclass static methods.
- **MET08 / MET09 / MET10** Follow the `equals`/`hashCode`/`compareTo` contracts. Records generate correct `equals` and `hashCode`.
- **MET11** Keys in hash- or tree-based collections must be immutable.
- **MET12** No finalizers. Use `AutoCloseable` and `Cleaner`.
- **MET13** Reassigning a parameter doesn't change the caller's variable. Don't write code that relies on it.

## Exceptional behavior (ERR)
- **ERR00** Don't suppress or ignore checked exceptions. Handle them, or wrap and rethrow them with the cause.
- **ERR01** Exceptions must not leak sensitive data to clients: file paths, SQL, stack traces, internal hostnames. Send generic messages outward and log details internally.
- **ERR02** Logging must not throw. Guard against `toString()` failures and unavailable log sinks.
- **ERR03** Restore object state when a method fails (failure atomicity): validate first, mutate last, or use copy-and-swap.
- **ERR04 / ERR05** No `return`, `throw`, `break` or `continue` out of `finally`, and don't let checked exceptions escape it. Use try-with-resources.
- **ERR06** Don't throw undeclared checked exceptions (sneaky throws, `Class.newInstance`).
- **ERR07** Don't throw the generic `RuntimeException`, `Exception` or `Throwable`. Use specific types.
- **ERR08** Don't catch `NullPointerException` (or `RuntimeException`/`Exception`/`Throwable` broadly) to hide bugs.
- **ERR09** Untrusted code mustn't be able to terminate the JVM. In libraries, never call `System.exit`.

## Visibility and atomicity (VNA)
- **VNA00 / VNA01** Make shared variables and references to immutable objects visible: `volatile`, `final`, or properly synchronized.
- **VNA02** Compound operations (`count++`, check-then-act) need atomics (`AtomicInteger`, `LongAdder`) or locks.
- **VNA03 / VNA04** A sequence of individually atomic calls isn't atomic as a whole. Use `ConcurrentHashMap.compute`/`merge`/`putIfAbsent`, or one lock.
- **VNA05** `long` and `double` reads and writes aren't guaranteed atomic unless they're `volatile`.

## Locking (LCK)
- **LCK00** Synchronize on `private final Object lock = new Object()`, not on `this`, when outside code could hold the monitor.
- **LCK01** Don't lock on objects that may be shared or reused: interned `String`s, boxed values, `Boolean.TRUE`.
- **LCK02** Don't lock on `getClass()`; subclasses get a different object. Use `Foo.class`.
- **LCK03** Don't use the intrinsic lock of `Lock` or `Condition` objects (`synchronized (reentrantLock)`).
- **LCK04** Synchronize on the backing collection, not on a view of it.
- **LCK05 / LCK06** Protect static shared state with a static lock, never an instance lock.
- **LCK07** Acquire and release locks in a consistent global order.
- **LCK08** Release explicit locks in `finally`: `lock(); try { … } finally { unlock(); }`.
- **LCK09** Don't block (I/O, network, `sleep`, waiting for other locks) while holding a lock.
- **LCK10** If double-checked locking is unavoidable, use a `volatile` field. Better: the holder-class idiom or an `enum` singleton.
- **LCK11** Don't rely on client-side locking with classes that don't document their locking policy.

## Thread APIs (THI)
- **THI00** Call `start()`, never `run()` directly.
- **THI01** Don't use `ThreadGroup` methods.
- **THI02 / THI03** Prefer `notifyAll`/`signalAll`. Always `wait()`/`await()` in a loop that rechecks the condition.
- **THI04** Threads blocked on I/O or waits must be cancellable (interruptible APIs, timeouts, closing the resource).
- **THI05** No `Thread.stop` (removed in recent JDKs anyway). Use interruption.

## Thread pools (TPS)
- **TPS00** Use bounded executors and queues so the service degrades gracefully under load, rather than creating a thread per request. Virtual threads (Java 21+) change the cost model; still bound the *downstream* resources (connection pools, semaphores).
- **TPS01** Don't run interdependent tasks in a bounded pool (thread-starvation deadlock).
- **TPS02** Tasks must respond to interruption, so `shutdownNow()` and `cancel(true)` work.
- **TPS03** Don't let pool tasks fail silently. Check `Future.get()`, attach an `UncaughtExceptionHandler`, or log inside the task.
- **TPS04** Reset or remove `ThreadLocal` values after each task in pooled threads, or they leak across requests and users. Consider `ScopedValue` on newer JDKs.

## Thread-safety miscellaneous (TSM)
- **TSM00** Don't override thread-safe methods with non-thread-safe ones.
- **TSM01 / TSM03** Don't let `this` escape during construction (registering listeners, starting threads), and don't publish partially initialized objects. Use factory methods and `final` fields.
- **TSM02** Don't start background threads during class initialization.

## Input/output (FIO)
- **FIO00** Don't operate on files in shared, world-writable directories without safe APIs. Create temp files with `Files.createTempFile` (which uses secure permissions) or in a private directory.
- **FIO01** Create files with restrictive permissions (`PosixFilePermissions`, `Files.createFile(path, attrs)`).
- **FIO02** Check the results of file operations: `File.delete`/`mkdir`/`renameTo` return booleans. Prefer `java.nio.file.Files`, which throws.
- **FIO03 / FIO14** Remove temp files and clean up on termination (don't rely on `deleteOnExit` in long-running services).
- **FIO04** Release every resource with try-with-resources: streams, sockets, JDBC connections, statements, result sets.
- **FIO05** Don't hand out `ByteBuffer`s or their backing arrays to untrusted code. Use `asReadOnlyBuffer()` or copies.
- **FIO06** Don't stack several buffered wrappers on one stream.
- **FIO07** Drain a child process's stdout and stderr (or redirect them) so the process can't block.
- **FIO08** Store `read()` results in an `int` and compare with `-1` before casting to `byte` or `char`.
- **FIO09** `OutputStream.write(int)` writes only the low 8 bits. Use `DataOutputStream` for wider values.
- **FIO10** `read(byte[])` may fill the array only partly. Loop, or use `readNBytes`/`readFully`.
- **FIO11** Always specify the charset when converting bytes to and from strings (`StandardCharsets.UTF_8`).
- **FIO12** Handle byte order explicitly (`ByteBuffer.order(LITTLE_ENDIAN)`).
- **FIO13** Don't log secrets or personal data (passwords, tokens, session IDs, card numbers, personal identifiers).
- **FIO15** Don't reset a servlet response after it's been committed.
- **FIO16** Canonicalize paths before validating them, then check containment:

```java
Path base = Paths.get("/srv/uploads").toRealPath();
Path p = base.resolve(userName).normalize();
if (!p.startsWith(base)) { throw new SecurityException("path traversal"); }
```

## Serialization (SER)
- **SER12** **Don't deserialize untrusted data** with Java serialization. Use JSON or Protobuf with explicit schemas. If you can't avoid it, install an allow-list `ObjectInputFilter`. Also lock down polymorphic typing in JSON libraries: no Jackson default typing, and allow-list subtypes.
- **SER00 / SER01** Declare `serialVersionUID`. Use the exact signatures for `readObject`/`writeObject`/`readResolve` (annotate with `@Serial`, Java 14+).
- **SER02 / SER03** Sign and encrypt serialized data that crosses trust boundaries, and never serialize sensitive fields unencrypted (mark them `transient`).
- **SER04 / SER08** Don't let deserialization bypass security checks; apply the same validation as the constructors. Drop privileges before deserializing.
- **SER05** Don't serialize inner (non-static nested) classes.
- **SER06** Copy private mutable components defensively in `readObject`, then validate invariants.
- **SER07** Use a custom serialized form (or a serialization proxy) for classes with invariants.
- **SER09** Don't call overridable methods from `readObject`.
- **SER10 / SER11** Avoid leaks during serialization (reset `ObjectOutputStream` in long-lived streams), and prevent `Externalizable` objects from being overwritten by a second `readExternal` call.

## Platform security (SEC) and runtime environment (ENV)
Many of these depend on the Security Manager (see *Read this first*). What still applies:
- **SEC02** Don't base security decisions on values the caller or client controls (hostnames from headers, client-supplied roles, `Referer`).
- **SEC05** Don't use reflection (`setAccessible(true)`) to get around access control. Keep `--add-opens` minimal.
- **SEC06 / SEC07** Don't trust default JAR signature checks; verify signatures and certificates explicitly if you rely on them. Custom class loaders must honor parent permissions.
- **SEC08 / SEC09 / SEC10** Treat arguments from less-trusted code or modules as tainted. Don't leak caller-sensitive API results (class loaders, `MethodHandles.Lookup`), and don't let untrusted code drive reflection.
- **ENV02** Don't trust environment variables or system properties for security decisions; validate configuration.
- **ENV04** Never disable bytecode verification (`-Xverify:none`, `-noverify`).
- **ENV05** Don't expose JMX, JDWP or remote debugging in production (no `-agentlib:jdwp` or unauthenticated JMX ports).
- **ENV06** No debug back doors: test endpoints, `main` methods in production classes used for maintenance, hidden admin flags, or open Spring Boot actuators.

## JNI
- **JNI00** Wrap native methods in Java methods that validate arguments; keep `native` methods private.
- **JNI01** Load native libraries carefully (fixed paths, no user-controlled library names).
- **JNI02 / JNI03** Don't assume object references are constant or unique, and don't keep raw pointers to Java objects across calls.
- **JNI04** Java strings aren't NUL-terminated. Use `GetStringUTFChars`/`GetStringUTFLength` correctly. For the native side, apply the `c-cert-secure` skill. On Java 22+, prefer the FFM API (`java.lang.foreign`) to JNI.

## Miscellaneous (MSC)
- **MSC00** Use TLS for sensitive traffic (`SSLSocket`, HTTPS). Never disable certificate or hostname verification (no trust-all `TrustManager`). Allow only TLS 1.2+.
- **MSC01** No empty infinite loops (busy-waiting).
- **MSC02** Use `SecureRandom` for anything security-relevant (tokens, IDs, keys, salts), never `Random`/`Math.random`.
- **MSC03** Never hard-code secrets. Load them from a secret store or environment at runtime, and keep them out of source control and logs.
- **MSC04 / MSC05** Don't leak memory (unbounded caches or static collections, unremoved listeners, `ThreadLocal`s), and don't let input size the heap without limits (cap request bodies, collection sizes, decompression).
- **MSC06** Don't modify a collection while iterating over it. Use `Iterator.remove`, `removeIf`, or concurrent collections.
- **MSC07** Prevent multiple instantiations of singletons (enum singleton; guard against reflection and serialization).
- **MSC08** Store only serializable objects in HTTP sessions (clustering and failover).
- **MSC09 / MSC10** OAuth: validate audience and client binding (check the token was issued for *your* client), and don't use the implicit grant. Use the authorization code flow with PKCE.
- **MSC11** Don't keep request or session data in servlet instance fields (shared across requests).

---

## Toolchain
- **Compile:** `javac -Xlint:all -Werror` plus **Error Prone** (with NullAway).
- **Bytecode:** **SpotBugs + FindSecBugs** (injection, XXE, crypto misuse, path traversal, unsafe deserialization).
- **Taint and SAST:** Semgrep, CodeQL, or a commercial tool with CERT Java mapping (Klocwork, Parasoft, Fortify, SonarQube security rules).
- **Dependencies:** OWASP Dependency-Check or another software-composition scanner (most Java vulnerabilities come from libraries).
- **Runtime:** a global JVM serialization filter (`-Djdk.serialFilter=…`); actuators and JMX locked down; TLS configuration verified.

## How to work
1. **Writing code:** at each trust boundary, validate (allow-list, length, range, format), then canonicalize-and-check paths. Use parameterized APIs for SQL, commands, XML and logging. Default to immutability and least privilege.
2. **Reviewing code:** trace untrusted data from where it enters (controllers, listeners, file and stream readers, deserializers, environment) to where it's used (SQL, `exec`, file paths, XML parsers, reflection, logs, responses). Report each finding as `CERT <ID> – file:line – how it's exploitable – fix`. Order: injection, deserialization and path traversal first, then information leaks, then denial of service and robustness.
3. Point out when a CERT rule depends on the Security Manager, and give the modern equivalent instead.
4. Don't claim CERT compliance from review alone. State which rules were checked, and recommend tool-based verification.

## Review checklist
- [ ] SQL/JPQL parameterized; no string-built queries (IDS00)
- [ ] No shell or `Runtime.exec` with input; `ProcessBuilder` with arguments (IDS07)
- [ ] XML parsers have DTDs and external entities disabled; XML built with APIs (IDS16, IDS17)
- [ ] No Java deserialization of untrusted data; serialization filter set; JSON polymorphism allow-listed (SER12)
- [ ] Paths canonicalized and contained; zip extraction checked for slip and bombs (FIO16, IDS04)
- [ ] Input normalized before validation; regex input quoted and bounded (IDS01, IDS08, IDS11)
- [ ] No sensitive data in logs, exceptions or responses; log input sanitized (IDS03, FIO13, ERR01, IDS15)
- [ ] Return values checked; nulls handled (NullAway); no boxed `==` (EXP00, EXP01, EXP03)
- [ ] Overflow-safe arithmetic on sizes, money and time; `BigDecimal` from strings (NUM00, NUM04, NUM10)
- [ ] Explicit charsets and locales (FIO11, STR02, STR04)
- [ ] Defensive copies; no leaked mutable internals; immutable keys (OBJ05, OBJ06, OBJ13, MET11)
- [ ] Exceptions not swallowed; no abrupt `finally`; specific exception types (ERR00, ERR04, ERR07, ERR08)
- [ ] Shared state visible and atomic; private final locks; consistent lock order; unlock in `finally` (VNA, LCK)
- [ ] Bounded pools; interruptible tasks; `ThreadLocal`s cleared (TPS)
- [ ] Resources closed with try-with-resources; temp files secure (FIO00, FIO01, FIO04)
- [ ] TLS enforced and verified; `SecureRandom`; no hard-coded secrets (MSC00, MSC02, MSC03)
- [ ] OAuth via authorization code + PKCE with audience checks (MSC09, MSC10)
- [ ] No debug or monitoring entry points in production (ENV05, ENV06)
- [ ] SpotBugs+FindSecBugs, Error Prone and dependency scan clean in CI

*Source: SEI CERT Oracle Coding Standard for Java (Carnegie Mellon University Software Engineering Institute), rules as listed on the SEI secure-coding-standards site, December 2026; modern-JDK notes added by this skill. Rule titles are paraphrased; the SEI site is authoritative.*
