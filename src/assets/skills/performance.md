---
name: performance
description: Complexity budget, hot paths and profiling. Load in Phase CODE when touching request handlers, list iteration, queries or render loops, or when the SPEC sets latency or throughput targets.
---

# Performance: Complexity Budget & Hot Paths

<ruleset name="Performance">

---

## Big-O Discipline

| Operation              | Acceptable             | Red flag                        |
| :--------------------- | :--------------------- | :------------------------------ |
| Single-record CRUD     | O(1)                   | O(n) lookup (full scan)         |
| List rendering         | O(n)                   | Nested loops over the same list |
| Aggregation            | O(n) with index        | O(n²) without index             |
| Cross-collection match | O(n + m) via Map / Set | O(n × m) nested filter          |
| Sort then paginate     | O(n log n) + O(k)      | Sort whole set per page request |

State the complexity of any new function on hot paths in a one-line docstring (`O(n) where n = orders`). Without it, complexity is invisible until prod.

---

## Hot Path Rules

- **No N+1**: detect via test asserting query count; eager-load or batch (see `data-access.md`).
- **No allocation in tight loops**: hoist constant objects / arrays / regexes outside the loop body.
- **No regex compilation in tight loops**: pre-compile module-level.
- **Avoid `JSON.parse(JSON.stringify(...))`** for cloning: use `structuredClone` or a per-shape mapper.
- **Stream over buffer** for large I/O (>1 MB): never load the whole payload into memory.
- **Memoize pure expensive functions**: Rule of Three: memoize on the third hot-path call site, not sooner.
- **Avoid synchronous CPU-bound work** on the request thread: offload to workers / queues.
- **A limit belongs to the resource, not to the call.** Everything that uses a service or a pool shares one cap, created once for the process. A cap created inside the function gives each caller its own, and two callers together can pass the limit. With several instances, split the limit among them or enforce it in one place they share.
- **Test parallel code with company**: three calls at once, then one right after a call that failed.

---

## Budget Declaration

For latency-sensitive code, declare the target in SPEC:

```
Latency budget: p95 < 150ms (cold), p95 < 50ms (cached)
Throughput:     100 req/s sustained
Memory:         < 50MB per request
```

Without a budget, "fast enough" becomes whatever it happens to be in prod.

---

## Profiling Discipline

- **Measure first, optimize second.** Speculative optimization without a profile is waste.
- **Profile in prod-like data.** Toy fixtures hide N+1 and tail latency.
- **Track regressions in CI.** Benchmark gate on hot endpoints (delta > 10% blocks merge).
- **Read the flame graph before guessing.** "It's slow" is not a diagnosis.

| Stack   | Tools                                      |
| :------ | :----------------------------------------- |
| Node.js | `0x`, `clinic`, built-in `--prof`          |
| Python  | `py-spy`, `cProfile`, `scalene`            |
| Go      | `pprof`, `go test -bench`                  |
| Rust    | `perf`, `cargo flamegraph`, `criterion`    |
| .NET    | `dotnet-trace`, `BenchmarkDotNet`          |
| JVM     | async-profiler, JFR (Java Flight Recorder) |

---

## Ambitious Target, Measured Gain

Asked only to "optimize this", an agent tunes one loop, calls the code already efficient and stops. A high target moves the search to the structure; a measurement keeps the result honest.

- **Assume the headroom exists.** Set the target high, 10x on the measured path, and search like someone sure it is there: the algorithm, the data structure, batched I/O, work that need not run at all. Local tuning comes last.
- **Keep the premise true.** A request never claims that someone already found the gain, and an agent never invents one. A false premise pushes the search to deliver something anyway, and that something tends to be a dropped edge case or a gamed benchmark.
- **Measure every hypothesis** with the stack's bench tool on prod-like data (Profiling Discipline). A gain nobody measured is not reported.
- **Quality is the gate, not the trade.** The tests stay green, the same input gives the same output, and the benchmark covers more than the case being tuned. A gain that breaks a test, skips a validation or caches only the measured case is a regression.
- **Report the measured gain and what blocks the rest.** Falling short of the target is a valid result; inflating it is not.

The request, ready to adapt:

```
Assume this path has a 10x gain and search for it as someone sure it exists.
Consider changing the algorithm and the structure, not only local tuning.
Measure each hypothesis with <benchmark>. <test suite> stays green.
If you reach less than 10x, report the measured gain and what blocks the rest.
```

---

## Anti-Patterns

- **"Premature optimization"** used as an excuse to skip profiling on a known hot path.
- **Caching without invalidation strategy** (see `data-access.md` Caching). Cache + no TTL = bug factory.
- **Adding parallelism** (`Promise.all`, goroutines) without a shared cap → cascade failure (Hot Path Rules).
- **Hand-rolled microbenchmarks** ignoring JIT warmup or GC noise. Use the language's bench tool.
- **Optimizing the wrong layer**: 90% of the time the bottleneck is I/O, not CPU. Profile before micro-tuning loops.

</ruleset>
