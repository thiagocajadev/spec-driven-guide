# Delivery Contracts: BFF + UI Execution System

> Load in Phase CODE. The two halves are **self-gated**: apply the section whose discriminator matches the task. A task that touches both sides (e.g. endpoint + its consumer) applies both.

## Backend (load if the task is server-side)

> **BFF (Backend for Frontend) is default.** Endpoints serve UI needs, not generic data.

### 1. Response Envelope (SSOT)

> Canonical definition. Referenced by `code-style.md` and `api-design.md`; do not redefine elsewhere.

- **Discriminator**: `ok` literal (`true` / `false`). TypeScript narrows on it. Never `success` / `isSuccess`.
- **Key order (fixed)**: `ok → meta → payload`. The irrelevant branch is omitted. Never `error: null` nor `data: null`.
- **Success (2xx)**: `{ ok: true, meta: { action, traceId }, data: T }`.
- **Error (4xx/5xx)** (RFC 9457 Problem Details): `{ ok: false, meta: { action, traceId, timestamp }, error: { type, title, status, detail, instance, code, errors } }`.
- **HTTP status is the authority**: 2xx ⇔ `ok: true`. Never echo the status code in a success body.
- **`error.status` equals the real HTTP status** (invariant). RFC 9457 keeps status in the body so it survives proxy, log, and replay.
- **Error fields**: `code` = stable machine id (extension member); `type` = `/problems/<code-kebab>`; `errors` = validation issues (400 only).
- **`meta.timestamp`** (UTC, RFC 3339 `Z`) on errors only. Omitting it on success keeps the body deterministic for ETag / idempotency; the `Date` header covers success. Never a local offset. Business time the user reads is domain data, so it goes in `data`.
- **Meta**: `action`, `traceId`, `requestId`, pagination fields only. No business data.
- **Pagination**: default Cursor (`nextCursor`, `hasMore`). Offset exception (`page`, `total`).
- **Error codes**: 400 INVALID_INPUT · 401 UNAUTHORIZED · 403 FORBIDDEN · 404 NOT_FOUND · 409 CONFLICT · 409 BUSINESS_RULE_VIOLATION · 500 INTERNAL.
- **Boundary**: `Result<T>` / `IsSuccess` is an internal domain pattern, never the wire format. The Adapter converts it to the envelope at the controller edge.

**Reference norms**: RFC 9457 (Problem Details, supersedes 7807); JSON:API (`data` / `errors` mutually exclusive); aligned with Stripe and GitHub error objects.

### 2. Execution Flow

1. **Contract-First**: Define SPEC I/O/errors before code.
2. **Sequence**: Validate → Load Dep → Business Rules → Core Logic → Persist → Filter → Envelope.
3. **Use Cases**: One operation per file. No logic in controllers. Entities enforce invariants.
4. **Result Pattern**: `Result<T>` for domain happy/fail paths.

### 3. Boundaries & Insulation

- **Typed Layer Results**: Named types for all inter-layer returns. No anonymous objects.
- **Entry point**: `code-style.md`, `Clean entry point`, owns the shape. What this layer adds is the conversion `Result<T> → HttpEnvelope` through the Adapter at that edge, and nothing else happening there.
- **OutputFilter**: Entities → Response DTOs. Mask PII/password/internal IDs.
- **Insulation**: Cache as decorator. Repositories hide SQL/NoSQL details.

---

## Frontend (load if the task is UI)

> Load `.ai/kit/skills/ui-ux.md` first. It owns direction, color, space, type and states; this section owns the order of the work and the seams with the server.

### 1. Execution Flow

0. **Design Contract**: `ui-ux.md`, `Direction`. New screens and new identities declare it in the SPEC; a change inside an existing design names the tokens and components it reuses.
1. **Structure**: semantic HTML with the real content, in reading order. No styles.
2. **Contracts**: the sections and the states (loading, empty, error, disabled) the SPEC names.
3. **Design System**: the project's tokens in both themes, then layout, type and space.
4. **Evidence**: the `ScreenshotLoop` of `ui-ux.md`, at desktop and phone width, in light and dark.

### 2. Visual Layers & Scale

`ui-ux.md` owns each of these, and this file does not restate the values:

- **Surfaces and color**: `Color`. Both themes ship, every role is declared in both, and components never hold a raw color.
- **Spacing and radius**: `Space`, levels L1 to L4, read from the column of the surface's register. No value outside the scale, and `gap` instead of margin between siblings.

### 3. HTTP Integration

- **Architecture**: `Component → useApi hook → Service → apiClient`.
- **apiClient**: Only file importing `fetch`. Returns `Result<T>`.
- **Service**: Fetch + transform domain data to `View` type.
- **UI State**: Three fields: `data`, `error`, `isLoading`.
- **Boundaries**: `Result` stops at Service. Component receives pure View data.

### 4. Component Discipline

- **Hierarchy**: Entry point first. Named variable for JSX (`const view = ...`).
- **Wrappers**: `AppButton` etc. project-wrappers over base shadcn.
- **Rules**: Guard clauses. No logic in `useEffect`. No `try/catch` in UI.
- **Formatting**: Max 2 font-weights per section. No bold-pollution.
