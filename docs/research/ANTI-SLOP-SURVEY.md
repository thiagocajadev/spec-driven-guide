# Anti-slop survey: what exists, what the kit enforces, what it lacks

> Research record of 2026-12-12, epic G of the ai-driven improvements run. It informs the backlog
> and authorizes nothing: each gap below became an item in `.ai/backlog/tasks.md`, and none was
> fixed in the run that found it.

"AI slop" here means four things a coding agent produces when nothing holds it:

- a claim about the code or the world that no source backs;
- text padded past what it says;
- code outside the task it was given;
- a change that weakens security.

This survey asks what published guidance and tooling
exist against each, and which of them the kit already enforces after epics A to F.

## How the sources were chosen

Sources were fetched only from the domains the developer approved for this survey (package Q3):

`owasp.org`, `genai.owasp.org`, `nist.gov`, `airc.nist.gov`, `docs.claude.com`,
`anthropic.com/engineering`, `docs.github.com`, `openssf.org`, `scorecard.dev`, `slsa.dev`,
`agents.md`, `eslint.org` and `vale.sh`.

A page that redirected to another host was not followed,
and a document behind a download (a PDF on another host, a form) was not read. Each of those is
listed under [Unverified](#unverified-named-not-read) with what kept it out.

Every page below was
read on 2026-12-12; the date given is the one the page states.

## Sources read

| Source                                                                                                                                                                                   | Date the page states                         | What it says against slop                                                                                                                                                                                                                                                                                    |
| :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [OWASP LLM09:2025 Misinformation](https://genai.owasp.org/llmrisk/llm092025-misinformation/)                                                                                             | none (2025 edition)                          | Human fact-checking for critical output, with reviewers trained against overreliance; automatic validation of key outputs; cross-checks against trusted sources. Its scenario is a hallucinated package name an attacker then registers.                                                                     |
| [OWASP LLM06:2025 Excessive Agency](https://genai.owasp.org/llmrisk/llm062025-excessive-agency/)                                                                                         | none (2025 edition)                          | Fewest tools and permissions an agent needs; no open-ended shell where a narrow tool does; human approval for high-impact actions; authorization enforced downstream, never by asking the model; log what the agent did.                                                                                     |
| [OWASP LLM05:2025 Improper Output Handling](https://genai.owasp.org/llmrisk/llm052025-improper-output-handling/)                                                                         | none (2025 edition)                          | Model output is untrusted input: validate before use, encode by context, parameterize queries, review generated code and verify each suggested package before installing it.                                                                                                                                 |
| [OWASP LLM Top 10 index](https://genai.owasp.org/llm-top-10/)                                                                                                                            | translations dated 2025-03-12 and 2025-07-22 | The index of the ten 2025 risks; it links a 2026 edition, which was not read.                                                                                                                                                                                                                                |
| [OWASP Agentic AI, Threats and Mitigations](https://genai.owasp.org/resource/agentic-ai-threats-and-mitigations/)                                                                        | 2025-02-17                                   | Landing page only; the threats and mitigations are in a download that was not read.                                                                                                                                                                                                                          |
| [NIST, GenAI Profile of the AI RMF (AI 600-1)](https://www.nist.gov/publications/artificial-intelligence-risk-management-framework-generative-artificial-intelligence)                   | published 2024-07-26, updated 2026-04-08     | Abstract only: a voluntary profile of AI RMF 1.0 for generative AI. The controls are in the PDF, not read.                                                                                                                                                                                                   |
| [NIST SP 800-218A, SSDF profile for generative AI](https://www.nist.gov/publications/secure-software-development-practices-generative-ai-and-dual-use-foundation-models-ssdf)            | 2024-07-26                                   | Abstract only: extends the Secure Software Development Framework to AI model development. Practices in the PDF, not read.                                                                                                                                                                                    |
| [NIST, AI Risk Management Framework page](https://www.nist.gov/itl/ai-risk-management-framework)                                                                                         | none for the page                            | The page now leads with a draft framework 2.0 released 2026-12-09, comments open to 2027-02-08, and restates that AI RMF 1.0 is voluntary. No control is stated on the page.                                                                                                                                 |
| [Anthropic, Building effective agents](https://www.anthropic.com/engineering/building-effective-agents)                                                                                  | 2024-12-19                                   | An agent checks progress against ground truth from its environment at each step. Code suits agents, since tests verify it, and human review is still needed. Also: an evaluator or several reviewers voting on vulnerabilities, a stopping condition such as a turn cap, and tools hard to misuse by design. |
| [GitHub, About code owners](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners)                       | none                                         | Owners are requested on pull requests touching their paths; the review binds only under "Require review from Code Owners"; owning `CODEOWNERS` itself guards the guard. An invalid line or an unknown owner is skipped without an error, so a typo removes coverage silently.                                |
| [GitHub, About rulesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets)                                    | none                                         | Rulesets stack with branch protection and the strictest rule wins; push rulesets block a push by path, extension or size; bypass is granted to named roles.                                                                                                                                                  |
| [GitHub, Push protection](https://docs.github.com/en/code-security/secret-scanning/introduction/about-push-protection)                                                                   | none                                         | A push that contains a secret is blocked before it reaches the repository, including AI-detected patterns in preview; a bypass records a reason and leaves an open alert. Repository-level use needs GitHub Secret Protection.                                                                               |
| [OpenSSF, Navigating open source development in the generative AI era](https://openssf.org/resources/publications/navigating-open-source-software-development-in-the-generative-ai-era/) | updated 2026-10-30                           | Its summary reports about one in four incoming pull requests as low-quality AI output and about one project in three with a formal policy on AI contributions, and calls for governance and verification. The report itself is a PDF, not read.                                                              |
| [OpenSSF, Securing open source in the age of AI](https://openssf.org/resources/securing-open-source-in-the-age-of-ai-a-practical-guide/)                                                 | updated 2026-05-19                           | Names the topics: AI-generated contributions and vulnerability reports, hallucinated dependencies ("slopsquatting"), inflated severity scores. The guide is behind a form, not read.                                                                                                                         |
| [OpenSSF Scorecard](https://scorecard.dev/)                                                                                                                                              | none                                         | Automated checks a repository can run: required code review, branch protection, dangerous workflow patterns, pinned dependencies, static analysis and CI tests, read-only workflow tokens.                                                                                                                   |
| [SLSA, Security levels (v1.1)](https://slsa.dev/spec/v1.1/levels)                                                                                                                        | none; marked retired, v1.2 current           | Build provenance in three levels: recorded, signed by a hosted build platform, then produced on a hardened, isolated platform.                                                                                                                                                                               |
| [AGENTS.md](https://agents.md/)                                                                                                                                                          | none                                         | One instruction file per repository: build and test commands, code style, testing, security considerations, commit and pull request rules. Stewarded by the Agentic AI Foundation under the Linux Foundation.                                                                                                |
| [ESLint, Custom rules](https://eslint.org/docs/latest/extend/custom-rules)                                                                                                               | none (docs at v10.17.0)                      | A rule reads the syntax tree and reports by message id, with optional fixes; `RuleTester` tests it. This is the mechanism behind the kit's Form rules.                                                                                                                                                       |
| [Vale](https://vale.sh/)                                                                                                                                                                 | none                                         | A prose linter that runs rules kept as YAML in the repository: forbidden words and substitutions, aware of markup so code spans are skipped, and the page advertises an editor hook that lints what an assistant writes.                                                                                     |

## Unverified: named, not read

Each was seen on a page above or redirected from an approved address. None was fetched, so nothing
in this survey rests on it.

- Anthropic's Claude Code best practices, hooks and security pages, and the "reduce hallucinations"
  guide: the `anthropic.com/engineering` and `docs.claude.com` addresses redirect to
  `code.claude.com` and `platform.claude.com`, which the approval does not name.
- The OpenSSF "Security-Focused Guide for AI Code Assistant Instructions": not linked from
  `openssf.org`; its known home is a subdomain the approval does not name. The OpenSSF AI/ML
  Security working group page was seen and not read.
- The PDFs behind NIST AI 600-1, NIST SP 800-218A, the OWASP agentic threats paper and the two
  OpenSSF publications above; the OWASP LLM Top 10 2026 edition.
- Vale's documentation, which moved to `docs.vale.sh`.
- Tools named on the pages read: GitHub code scanning and CodeQL, Dependabot and Renovate, OSV,
  OSS-Fuzz, Sigstore, Semgrep, and the Vale styles of Microsoft, Grafana and GitLab.

## The map: each kit mechanism against the practice it answers

The map as it stood on 2026-12-12. Later releases closed several of these gaps, and the
[changelog archive](../CHANGELOG-archive.md) says which.

Status: **enforced** means a check outside the model refuses; **advisory** means text the model
reads; **partial** means enforced for part of the risk.

| Kit mechanism                                      | Slop it answers                                      | Practice it matches                                                                            | Status                                                                                                                                                           |
| :------------------------------------------------- | :--------------------------------------------------- | :--------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Evidence rule (`workflow.md`, Guardrails)          | Unbacked claims                                      | OWASP LLM09 fact-checking and validation of key outputs; Anthropic's ground truth at each step | Advisory: nothing checks that a cited `file:line` exists or says what the claim says                                                                             |
| SPEC and PLAN gates, the stop before a commit      | Every kind                                           | OWASP LLM06 human approval for high-impact actions                                             | Advisory, and enforced at the commit by the `ask` permission where wired                                                                                         |
| Scope lock and `check-scope`                       | Out-of-scope code                                    | OWASP LLM06 least agency                                                                       | Partial: enforced only during an ai-driven run; a guided cycle with an impact map has no check                                                                   |
| `Scope-Map` trailer                                | Out-of-scope code, after the fact                    | Anthropic's evaluator step; SLSA's recorded provenance, in spirit                              | Enforced as a record: tamper-evident, not tamper-proof                                                                                                           |
| Fresh-context review (`review.md`)                 | Every kind                                           | Anthropic's evaluator and voting on vulnerabilities; OWASP LLM05 review of generated code      | Advisory trigger; one reviewer, no vote                                                                                                                          |
| Form heuristics and the ESLint rules               | Padded or shapeless code                             | ESLint custom rules; Scorecard's static analysis check                                         | Enforced by `audit` Code Style (`.mjs`) and by ESLint where wired                                                                                                |
| `writing-soul.md` and the Writing Voice check      | Padded text                                          | Vale's forbidden-word and substitution rules                                                   | Partial: enforced in this repository; in a project the audit skips it and the `writing-lint` hook is the developer's to wire                                     |
| `git-guard`                                        | Weakened security; work the developer never approved | OWASP LLM06 narrow tools and downstream authorization; GitHub rulesets                         | Partial: refuses push, merge, hook bypasses and refused package scripts where wired, and history rewrites during a run; reads git, `gh` and package scripts only |
| Ceiling ratchet (`ceiling-ratchet.test.mjs`)       | Padded canon, growth nobody approved                 | None of the sources read; the kit's own rule that an agent never loosens its gates             | Enforced: a raise without `Ceiling-Approved:` fails the suite                                                                                                    |
| `.github/CODEOWNERS` (this repository)             | Weakened gates                                       | GitHub code owners                                                                             | Partial: binds only with branch protection, and a mistyped line is skipped silently                                                                              |
| `audit --strict` in CI                             | Vacuous passes                                       | Scorecard's CI tests check                                                                     | Enforced in this repository's CI                                                                                                                                 |
| A new dependency is an impediment (`ai-driven.md`) | Weakened security                                    | OWASP LLM05 and LLM09: verify each suggested package                                           | Advisory, ai-driven runs only; nothing checks that a package exists or is the one meant                                                                          |
| `AGENTS.md` router                                 | Every kind                                           | The AGENTS.md format                                                                           | Matches: the `context.md` template holds the commands under `## Commands`, and the router loads `security.md` when a task touches auth, validation or secrets    |

## Gaps, security first

The gaps as the survey found them. Each one became an item in `.ai/backlog/tasks.md`, and the
changelog records what was done about it. None was fixed here.

1. **A dependency nobody verified**: no check reads a package added in a diff (OWASP LLM05, LLM09).
2. **A secret in a commit**: nothing reads staged content for credentials (GitHub push protection).
3. **The guard reads git only**: a destructive shell command outside git passes (OWASP LLM06).
4. **The shipped workflow pins by tag**: `release-please.yml` uses `@v4` and workflow-wide write
   permissions (Scorecard).
5. **A mistyped `CODEOWNERS` line removes coverage silently** (GitHub code owners).
6. **A cited `file:line` is never checked**: the Evidence rule is advisory (OWASP LLM09).
7. **Scope lock stops at the end of the run**: a guided cycle's impact map holds no commit.
8. **Padded text in a project**: the voice check enforces only in this repository (Vale).

## What this survey does not claim

The sources are guidance and tooling, not measurements of the kit; whether a gap costs a project
anything is a hypothesis until a check or a developer backs it. The OpenSSF figures are the
summary's own, not re-derived here.
