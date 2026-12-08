# Job-gap checker + AI tailoring — build plan

**Status:** in progress. Done: types, input validation, text clean-up, skill and alias lists, resume reader, job post reader, matcher, skill add and undo, builder panel, public page and home link.
**Contracts:** [`JOB_MATCH_CONTRACTS.md`](JOB_MATCH_CONTRACTS.md). **Where a step below disagrees with it, the contracts win.**
**Created:** 2026-12-08
**Architecture:** [`JOB_MATCH_ARCHITECTURE.md`](JOB_MATCH_ARCHITECTURE.md)
**Read first:** [`PROJECT_CONTEXT.md`](../PROJECT_CONTEXT.md) §2 (architecture), §7 (design system),
§10 (security), §12 (risks), §13 (principles).

This file is the step-by-step order plus the prompt to paste for each step. One step per
session message. Stop after each and show the diff.

---

## 0. Recon findings (Phase 0 — already done, no code changed)

| Question | Answer |
| --- | --- |
| Framework | React 19 + TypeScript 5.8, Vite 6, Tailwind 3.4. Hand-rolled routing in `App.tsx` (no react-router). |
| Resume storage | **None.** `ResumeData` (`types.ts:97`) lives in `App.tsx` `useState` and dies on refresh. The only "save" is Export JSON. |
| Resume schema | `basics, summary, profiles, experience, education, skills, languages, certifications, projects, interests, references, sectionOrder, layout, resumeMode`. |
| Auth | Built but disabled. `AuthProvider` still mounts and still boots Google Identity Services; all three `<AuthButton/>` call sites are commented out. `window.checkUserLimit()` exists as the quota seam and always returns `true`. |
| AI calls | Client → `utils/aiClient.ts` → `POST /api/ai {operation, prompt}` → `api/index.ts` (Express 5, one Vercel function) → OpenRouter `deepseek-v3.1-nex-n1:free`, falls back to Gemini `2.5-flash-lite`. Prompts/temperature/token caps are server-owned in `api/aiPresets.ts`. Rate limited 15/10min + 60/day per IP. |
| Analytics | GA4 `G-X2S7ZJMFS6` in `index.html`. **Zero custom events.** |
| Deploy | Vercel, auto-deploy on push to `origin/main`. `vercel.json` rewrites `/api/(.*)` → `/api/index.js` and `/(.*)` → `/index.html`. No database anywhere. |

### What already exists of the two features

| Brief item | Already there? |
| --- | --- |
| JD input | Removed with the old scorer. |
| ATS checker | **Removed 2026-12-08.** Old code is in git history at commit `669e936`. |
| Skill dictionary + aliases | Removed with the scorer. Recover to seed `skills.json` / `aliases.json`: `git show 669e936:utils/ats/canonicalMap.ts` |
| "Add skill" write-back | Removed with the scorer. Reference: `git show 669e936:hooks/useAtsModal.tsx` |
| Tailoring | No. |
| Saved copies | No. Nothing is persisted at all. |

### Three conflicts between the brief and the repo — decide these before step 1

1. **The brief forbids an ATS score; the app shipped one.** *Decided 2026-12-08: the "Resume
   Score" entry points are removed (desktop and mobile), ahead of the new feature.* On test
   runs the sample web-developer resume scored 77% for a staff nurse post and 75% for a web
   developer post, because a post with no recognised skills counts as a 100% skill match.
   The scoring code, its route, its tests and `fuse.js` have been deleted. Where a step below
   reuses something from it, read it from git history at commit `669e936`.
2. **Phase 6 "save a copy per job" needs infrastructure that does not exist.** No DB, no
   login, no persistence of any kind. See §1.
3. **Analytics ordering.** The brief puts analytics at Phase 1, before any feature. The event
   *contract* does belong first (step 1), but implementing the sink before the UI exists means
   guessing payloads. Plan below: contract at step 1, sink at step 7, both before any UI ships.

---

## 1. Infrastructure: is Vercel fine, and do you need the VMs?

### Short answer

**Feature 1 (steps 1–12): Vercel is fine, and you need no backend at all.** Run the whole
match engine in the browser. The one piece of new infrastructure is somewhere to put analytics
events, and your VM is a reasonable home for it if you want one.

**Feature 2 (steps 13–19): still fits Vercel, but it needs three things the app does not have
today** — identity, a database, and a payment webhook. That is the real jump, not the hosting.

### Feature 1 in detail

`normalizeResume`, `parseJD` and `matchRequirements` are pure functions with no network calls
(the brief says so). So run them client-side:

- **No server cost, no abuse surface.** Nothing to rate limit, because there is no endpoint.
  That satisfies repo principle #8 ("any new server endpoint needs input size limits and abuse
  protection from day one") by not adding an endpoint.
- **Instant results**, no cold start, no 429s for a shared office NAT (a real problem today —
  the IP-keyed limiter is the only handle the app has, see PROJECT_CONTEXT §10.1).
- **Cost:** `skills.json` + `aliases.json` add roughly 30–60 KB gzip. The bundle is already one
  460 KB chunk with no code splitting, so load the dictionaries with a dynamic `import()`
  inside the panel. Only users who open the panel pay for them.
- **Downside:** the dictionary is visible in the bundle. It is a word list, not a secret.

Build a new engine in a new directory, pure and tested. Do not restore the old scorer or `fuse.js`.

### Analytics: the one real decision in Feature 1

GA4 is already loaded, and custom events cost nothing to add. But Phase 5 asks you to decide
whether to build a paid feature from these numbers, and GA4 will not give you a trustworthy
denominator: ad blockers drop a large share of events, the DebugView/report delay is up to
24–48 hours, and ratios like "confirm-have rate per completed check" are awkward to pull out.

**Recommendation: fire both.** GA4 for free trend data, plus one durable row per event so you
can run actual SQL at Phase 5. Three options for the durable sink:

| Option | Fit | Cost of getting it wrong |
| --- | --- | --- |
| **Managed Postgres on a serverless-safe HTTP driver** (Neon, Supabase, Vercel Postgres) | Best fit. One `POST /api/events` insert, free tier covers this volume easily, no connection pooling problem. | None worth naming. Adds one vendor. |
| **Postgres on your existing VM** | Works, and keeps the data yours. | Vercel functions open a new TCP connection per invocation. Without `pgbouncer` in front you will exhaust `max_connections` under any real traffic. You also have to expose Postgres publicly with TLS, and Vercel's egress IPs are not static on Hobby, so an IP allowlist either does not work or needs a Pro/Enterprise static-IP feature. Budget half a day. |
| **An ingest endpoint on your VM that the browser posts to directly** | Also works; sidesteps the connection problem entirely. | Needs a subdomain, a TLS cert (Caddy does this in one line), CORS, and its own rate limiting — because a public write endpoint with no auth is an invitation. |

So: **the VM is a fine home for the events table, but it is not less work than a free managed
tier.** Use the VM if you specifically want the data on your own box or want to avoid a vendor.
Otherwise take the managed tier for steps 1–12 and revisit at step 13.

### Feature 2 in detail — what actually has to be built

| Need | Where it goes | Note |
| --- | --- | --- |
| AI rewrite call | A new operation in `api/aiPresets.ts` + a branch in `api/index.ts` | Exactly the shape that already exists. Easy. |
| Structured JSON output from the model | Same place | Gemini supports a response schema (`api/parseResumeSupport.ts` already uses `PARSE_RESPONSE_SCHEMA`). Reuse that pattern. |
| Post-check that rejects invented facts | Pure function, client or server | Code, not the LLM. Must run server-side too, so a modified client cannot skip it. |
| **Identity** | Re-enable the Google sign-in that is already built | Un-comment three `<AuthButton/>` sites, set `VITE_GOOGLE_CLIENT_ID` in Vercel, and **verify the ID token server-side** — right now nothing does. |
| **Database** (tailored copies, credits, token log) | Postgres | First real database in this project. Tables: `users`, `tailored_resumes`, `ai_usage`, `entitlements`. |
| **Payments** | Vercel function + webhook | Razorpay or Cashfree — both need a public webhook and business KYC. Razorpay has the wider SDK/docs coverage; Cashfree is often cheaper on MDR. **Your choice, as the brief says.** |
| Shared rate limit / daily token cap | Upstash Redis, or the same Postgres | The current limiter is per-serverless-instance, so the real ceiling is (instances × limit). Fine for a free feature, not fine for one that spends money per call. |

**Can Vercel host all of that? Yes.** The one genuine argument for moving work to your VM is the
function timeout: `/api/ai` already races OpenRouter and then retries Gemini, and that chain can
approach the limit (PROJECT_CONTEXT §9.6). A tailoring call does more work than a summary
rewrite. Check your plan's `maxDuration`; if a rewrite lands near it, moving **only** the AI
route to a long-running Node process on the VM (behind Caddy, same JSON contract, `vercel.json`
proxying to it) is the clean fix. Do not move the whole app — you would be giving up the
zero-config deploy, the CDN and the SPA rewrite for nothing.

**Where your VMs are genuinely the better answer:**
- Postgres + Redis, self-hosted, if you already pay for the box and want to avoid managed cost.
- Keeping tailored resume copies (real PII, unlike today's zero-persistence app) on your own
  infrastructure.
- A long-running AI route if rewrites turn out to exceed the function timeout.

**Where they are not:**
- Anything in steps 1–12. Feature 1 needs no server.
- The payment webhook. A serverless function is the better shape for that.

---

## 2. Discovery, and what stays free

### Feature 1 stays free through step 12. Not negotiable before the gate.

The brief already gives the reason: "Free users see the full requirement list in Phase 3,
because the aim now is to measure demand." A paywall in front of the gap check measures
willingness to pay for the free half and never collects the signal the gate needs, which is
whether anyone wants the **rewrite**. Three more reasons it is the right call:

- **It costs nothing to run.** Deterministic matching, client-side, zero marginal cost per
  check. The AI rewrite costs real tokens per call. Charging for the free half while giving
  away the expensive half is backwards.
- **The free check is what creates the sale.** Nobody buys "fix my resume for this job" in the
  abstract. They buy after seeing four amber rows. Charging at the gap step deletes the moment
  that makes the rewrite worth money.
- **It is the acquisition surface.** `/match-to-a-job` as a free, no-login tool page is what
  ranks and gets linked — "does my resume match this job description", "resume keyword
  checker". A paywalled page does none of that.

Charging for Feature 1 would also mean building sign-in, a database and payments (steps 13, 14
and 19) *before* the first data point — a 12-step ship becomes 19 before you learn anything.

**At the gate, pick between three shapes with data in hand:** (a) Feature 1 free forever, pay
for the rewrite; (b) free but metered — N checks a day, sign in for more, pay for the rewrite;
(c) free for one job, paid beyond. These are three different businesses and the step 12 numbers
will tell them apart.

### Four entry points, in order of value

The builder menu alone would sink the measurement: it is only reachable by someone who
already built a resume. A buried test measures burial.

| # | Placement | Why | Step |
| --- | --- | --- | --- |
| 1 | **Landing hero** — one added clause in the subhead plus a secondary "Already have a resume? Check it against a job" link | Highest-traffic text on the site, and the only one that reaches a visitor who does not want to build a resume. Today that person bounces. | 11 |
| 2 | **Builder** — a "Match to a job" button in the header, and an item in the mobile More menu | Where people are while editing. The old Resume Score slot was removed, and Download PDF is now a direct button. | 8 |
| 3 | **After an upload completes** | Matched intent: someone uploading an existing resume is already asking "is this good enough?". A follow-on step on the card that exists, not a fourth card beside it — and the resume is in state, so it is not a dead end. | 11 |
| 4 | **After the PDF download** | Highest-intent moment in the app: finished resume, about to apply. One dismissible inline card in the builder, once per session. Not a modal over the thing they just made. | 11 |

**Not** a fourth card on `/resume-builder`. `ResumeBuilderPage.tsx:137` is `md:grid-cols-3` and
all three cards resolve to the same action — how do I get a resume into this app. A match card
answers a different question, breaks the grid, and dead-ends anyone who arrives without a
resume. No tour, no nag modal, no banner stack either.

**Consequences for the plan, both already folded in below:**

1. Step 11's guest flow is now **mandatory**, not conditional. Three of the four placements
   reach people with no resume in state; without a paste-or-upload path on the standalone page
   they all dead-end.
2. Every placement sends a `source` on `jd_pasted`. Without it, step 12 yields one
   undifferentiated number and no way to separate demand from placement.

Designs for all four: <https://claude.ai/artifact/9B5PrgQLFsXqG595GCQydU>

---

## 3. Step order

Steps 1–12 are Feature 1 and the fake door. **Stop at step 12** and read the numbers before
step 13. Each step is one message; each ends with tests passing and `npm run build` clean.

| # | Step | Touches |
| --- | --- | --- |
| 1 | Data contract + event contract (types only, no logic) | `types/jobMatch.ts` |
| 2 | Dictionaries seeded from the old skill list | `data/skills.json`, `data/aliases.json` |
| 3 | `normalizeResume` + tests | `services/jobMatch/normalizeResume.ts` |
| 4 | `parseJD` + tests | `services/jobMatch/parseJD.ts` |
| 5 | `matchRequirements` + coverage + tests | `services/jobMatch/matchRequirements.ts` |
| 6 | 10-JD fixture suite, precision/recall report | `__tests__/jobMatch/fixtures/` |
| 7 | Analytics: GA4 events + `POST /api/events` + sink | `utils/analytics.ts`, `api/index.ts` |
| 8 | `JobMatchPanel` — paste + results, desktop/tablet/mobile; builder entry point | `components/jobMatch/`, `Header.tsx` |
| 9 | "I do have this" write-back + "how we read your resume" | same |
| 10 | Fake-door modal + pricing choice | `components/jobMatch/TailorFakeDoor.tsx` |
| 11 | Standalone `/match-to-a-job` **with a guest flow**, + the other three entry points | `App.tsx`, `LandingPage.tsx`, `public/sitemap.xml` |
| 12 | Ship, then the Phase 5 report | — |
| — | **DECISION GATE — your call** | — |
| 13 | Google sign-in re-enabled + server-side token verification | `contexts/AuthContext.tsx`, `api/index.ts` |
| 14 | Postgres schema + migrations | `db/` |
| 15 | `tailor` AI operation + hard prompt constraints | `api/aiPresets.ts`, `api/index.ts` |
| 16 | Fact-invention post-check (code, both sides) + rejection log | `services/jobMatch/verifyEdits.ts` |
| 17 | Accept/reject review UI | `components/jobMatch/TailorReview.tsx` |
| 18 | Saved copies list + reuse existing PDF export | `components/jobMatch/SavedCopies.tsx` |
| 19 | Paywall + Razorpay/Cashfree + per-user daily token cap | `api/`, `db/` |

---

## 4. The prompts

Paste one at a time. Each already carries the repo rules it needs.

### Step 1 — data contract

> **Done.** `types/jobMatch.ts` follows `JOB_MATCH_CONTRACTS.md`.

### Step 2 — dictionaries

> Create `data/skills.json` and `data/aliases.json`, seeded from the deleted skill list
> (`git show 669e936:utils/ats/canonicalMap.ts`). Do not restore that file.
>
> `skills.json`: `{ "version": 1, "terms": [{ "term": "...", "type": "skill|tool|certification|title|domain|soft-skill", "ambiguous": false }] }`.
> `ambiguous` marks terms that are also ordinary English words (see step 4).
> Start from `standardSkills` (~400 tech terms), typing each one. Then add the non-tech families
> the brief needs, because `standardSkills` is tech-only: marketing (seo, sem, google ads, meta
> ads, hubspot, marketo, content marketing, email marketing, crm), finance (ifrs, gaap, tally,
> sap fico, financial modelling, variance analysis, accounts payable, reconciliation, cfa, frm),
> operations (supply chain, inventory management, six sigma, lean, erp, warehouse management,
> vendor management), and soft skills (stakeholder management, cross-functional collaboration,
> mentoring). Aim for about 150 added terms.
>
> `aliases.json`: `{ "version": 1, "aliases": { "js": "javascript", ... } }`. Start from
> `canonicalMap`, then add about 100 more across the same four families — `ms excel`→`excel`,
> `powerbi`→`power bi`, `ai/ml`→`machine learning`, `g ads`→`google ads`, `a/p`→`accounts
> payable`, `sixsigma`→`six sigma`. Every value must exist as a `term` in `skills.json`; add a
> unit test that asserts it.
>
> Both files are hand-editable by a human: two-space indent, one entry per line, grouped by
> family with a comment line above each group where JSON allows it (use a `_comment` key or
> keep groups in insertion order with a sibling `groups` map — your call, say which and why).

### Step 3 — text normalization, then normalizeResume

*Part A and input validation are done (`services/jobMatch/normalizeText.ts`, `validation.ts`).
Remaining: Part B.*

> **Part A.** Add `services/jobMatch/normalizeText.ts` exporting `normalizeText(s: string): string`.
> Both `normalizeResume` and `parseJD` use it, so the two sides of the comparison can never
> disagree about what a character is. The old scorer normalised with
> `toLowerCase().trim()` and nothing else — that is the gap this closes, and it matters because
> most job posts are pasted out of a PDF or Word.
>
> It normalises **one line**. Callers join hyphenated line breaks and split into lines first,
> because headings and bullet positions depend on them.
>
> In order: Unicode NFKC (folds ligatures like `ﬁnance` and full-width characters), strip
> zero-width characters (`\u200B-\u200D`, `\uFEFF`) and soft hyphens (`\u00AD`), map curly
> quotes and apostrophes to straight ones, map en/em dashes and bullet glyphs (`•·▪–—`) to a
> space, join words broken by a hyphen at a line break (`Kuber-\nnetes` → `kubernetes`),
> collapse all whitespace including non-breaking spaces to a single space, lowercase, trim.
>
> Do **not** strip `+ # . / -` inside a token — `c++`, `c#`, `.net`, `node.js`, `ci/cd` and
> `a/b` depend on them, and `mentions()` in step 4 treats them as word characters.
>
> Tests, one per transformation, each with the real-world string it comes from: a curly
> apostrophe in "Bachelor's", a non-breaking space between "Power" and "BI", a PDF ligature,
> a bullet-prefixed requirement line, a hyphen split across a line break, and a case asserting
> `c++`, `c#`, `.net` and `ci/cd` survive intact.
>
> **Part B.** Add `services/jobMatch/normalizeResume.ts` exporting
> `normalizeResume(resume: ResumeData): NormalizedResume`. Pure. No network, no new dependencies.
>
> - `text`: every user-visible string, passed through `normalizeText`.
> - `skills`: flattened `skills[].name` + `skills[].keywords`.
> - `titles`: `basics.headline` + every `experience[].position`.
> - `sections`: one key per resume section, value = the lines in it.
> - `tokenIndex`: every token in the resume mapped to the `FoundLocation[]` where it occurs, so
>   the UI can say *where* a match came from. `bulletIndex` is the index within the section's
>   lines, or `null` for a one-line field. `excerpt` is at most 120 characters of the containing
>   line.
>
> Handle multi-word terms: index 1- to 4-grams (phrase captures can be 4 words), so "power bi" and "machine learning" are
> findable.
>
> Tests in `__tests__/jobMatch/normalizeResume.test.ts`: the seeded `initialResumeData`, an
> empty resume, a resume with no skills section, a resume with markdown bullets in
> `experience[].summary`, and one with the same term in two sections (both locations must land
> in `tokenIndex`).

### Step 4 — parseJD

> Add `services/jobMatch/parseJD.ts` exporting `parseJD(text: string): { title: string; requirements: Requirement[] }`.
> Pure. Loads the dictionaries by static import for now (step 8 switches the panel to a dynamic
> import).
>
> - Reject text shorter than 200 or longer than 20,000 characters by throwing a
>   `JobMatchInputError` with a message fit to show a user verbatim. Export the class.
> - `title`: first line that looks like a job title, or the best match against the `title`-typed
>   dictionary terms. Empty string if nothing is confident.
> - Requirement extraction, in this order: (a) dictionary term appearing as a standalone token,
>   (b) phrase patterns — `experience (with|in) X`, `proficiency in X`, `proficient (with|in) X`,
>   `knowledge of X`, `familiarity with X`, `hands-on X`, `strong X`, `X skills`, `expertise in X`.
> - Run the JD through `normalizeText` (step 3) before anything else, so the resume and the JD
>   are compared on the same character set.
> - Reuse the word-boundary idiom from the old `mentions()` helper
>   (`git show 669e936:services/atsService.ts`)
>   (`(?<![a-z0-9+#.])…(?![a-z0-9+#.])`, needle escaped) so `r`, `go`, `c#` and `.net` are not
>   pulled out of ordinary words. This bug was already fixed once in this repo — do not
>   reintroduce it. Copy only the helper.
> - `priority`: walk the JD line by line tracking the current heading.
>   `must` under `required | requirements | must have | minimum qualifications | basic qualifications | essential`;
>   `preferred` under `preferred | nice to have | bonus | good to have | desirable | plus`;
>   otherwise `unspecified`. An inline "(required)" or "preferred" on the same line beats the heading.
> - De-duplicate by canonical term, keeping the strongest priority (`must` > `preferred` > `unspecified`).
>
> **Ambiguous words.** Word boundaries stop `go` matching inside "going", but not the ordinary
> word "go". The existing engine read "go", "spark" and "safe" as required skills from a sales
> post. Mark such terms `"ambiguous": true` in `skills.json` (at least: go, r, c, safe, spark,
> lean, express, rest, less, echo, fiber, rocket, gin, chef, puppet, play, swift, dart, sketch,
> linear, notion, bun, helm; review the whole list for more). An ambiguous term counts only
> with skills context:
>
> - it is written in an unambiguous form (`golang`, `apache spark`, `express.js`, `rest api`,
>   `lean manufacturing`), or
> - it is an item in a comma, slash or bullet list that also holds a non-ambiguous dictionary
>   term ("Python, Go, Kubernetes"), or
> - it follows a skill phrase **and** is capitalised in the original text ("experience with
>   Go"). Keep the original text alongside the normalised one for this check.
>
> The same rule applies on the resume side in step 5; a term in the resume's skills section
> always counts. When unsure, drop the term. Tests: the sales sentence "go the extra mile,
> keep a safe, lean pipeline, we spark growth" must yield none of them, and "Python, Go, Spark"
> must yield all three.
>
> **No requirements, no number.** If nothing is extracted, show no coverage count at all. Never
> treat an empty list as a full match.
>
> **Phrase patterns capture, they do not look up** — `experience with X` yields X even when X is
> not in the dictionary. That is the main source of recall on marketing, finance, ops and
> fresher posts, where most requirements are not tool names. It is also the main source of false
> positives ("experience with our enterprise customers" → "our enterprise customers"), so guard
> the captured span: at most 4 words, reject it if it starts with a determiner or possessive
> (`our`, `the`, `a`, `your`, `their`), reject it if every word is a stop word, and strip a
> trailing verb phrase. Mark a dictionary-matched requirement and a phrase-captured one
> differently in the tests so the step 6 numbers can be read per source.
>
> **Set `lowConfidence`.** Return the `ExtractionReport` from step 1. `lowConfidence` is true
> when fewer than 5 requirements were found, or when `requirementsFound / jdWordCount` falls
> below a threshold you pick and state — a 900-word post yielding 3 requirements is the case
> that matters. Step 8 renders a different UI for it. Do not silently return a thin list.
>
> Also extract the two things that are not skills but drive most non-tech posts: a degree
> requirement, and a years-of-experience range — the old scorer had working
> `rangeRegex`/`plusRegex` for the latter, copy them. Type them `title` and `domain`
> respectively, or add a `credential` type if that reads better; say which you chose.
>
> Tests: a JD with both heading styles, one with no headings at all, one with inline markers,
> one at 199 characters and one at 20,001 (both must throw), one containing the word "going"
> (must not yield `go`), one responsibilities-only sales post (must set `lowConfidence`), and
> one where a phrase pattern wraps a determiner (must not yield "our enterprise customers").
>
> Do **not** add the LLM fallback yet.

### Step 5 — matchRequirements

> Add `services/jobMatch/matchRequirements.ts` exporting
> `matchRequirements(jd: { title: string; requirements: Requirement[] }, resume: NormalizedResume): JobMatchResult`.
> Pure.
>
> Follow the matching, coverage and confidence rules in `JOB_MATCH_CONTRACTS.md`: exact, alias,
> contextual, related. **No stemming and no fuzzy matching.** Credentials are evaluated by a
> separate `evaluateCredentials.ts` and never counted in coverage.
>
> `foundIn` comes straight from `resume.tokenIndex`, capped at 3 locations per requirement.
> `coverage` counts `must` and `preferred` separately; `unspecified` requirements are returned
> in `requirements` but counted in neither bucket. Document that in a comment.
>
> Tests: an exact match, an alias-only match (`js` in the JD, `javascript` in the resume), a near-miss that must stay `missing` (`java` in the JD
> must not match `javascript` in the resume), a requirement found in two sections, and a
> coverage count with `unspecified` requirements present.

### Step 6 — fixtures and the honest accuracy number

> Add `__tests__/jobMatch/fixtures/` with 20 real job descriptions (50 before launch), each paired with a resume as `.txt`, plus a sibling
> `.expected.json` per JD listing the requirements a careful human reader would extract, each
> with its `type` and `priority`. Cover at least four families: software (3), marketing (2),
> finance (2), operations (2), fresher/graduate (1). Use real postings, trimmed of company
> names and contact details.
>
> Add `__tests__/jobMatch/accuracy.test.ts` that runs `parseJD` over all of them, compares against
> the expected sets, and prints per-family and overall precision and recall. Assert only a
> floor (precision ≥ 0.70, recall ≥ 0.60) so the suite fails on a regression rather than
> encoding today's numbers as the target.
>
> Report precision and recall **split by requirement source** (dictionary hit vs phrase
> capture) as well as by family, since those two have very different error profiles and the
> fix for each is different — dictionary misses are a `skills.json` edit, phrase misses are a
> pattern change.
>
> Then report the actual numbers to me in the message. State plainly that they describe these
> cases and nothing more. Do not write an accuracy claim into any user-facing copy.
>
> **This step is the decision point for the LLM fallback.** Deterministic matching is strong on
> software and data posts, workable on marketing/finance/ops, and weak on sales, HR, customer
> success and fresher posts, where requirements are responsibilities rather than nameable
> skills. Tune for **precision, never recall**: a false "you already have this" sends someone
> off believing a gap is covered, while a missed requirement is recoverable because they can
> read the post themselves. That is also why step 5 bans fuzzy matching.
>
> So: if a family's recall comes back unusable, tell me the number and stop. Do not reach for
> the LLM fallback on your own. Switching it on reintroduces a server call — rate limiting,
> token cost and an abuse surface — for exactly the roles where the free engine is weakest, and
> it is my call whether that trade is worth making. Build the flag, leave it off.

### Step 7 — analytics

*Payloads are `AnalyticsEvent` in the contracts: the server adds the timestamp, and props are a
fixed set of keys. Register small body limits before the global parser, and log only the error
type from the API error handler.*

> Two parts.
>
> **Client** — `utils/analytics.ts`:
> - `getAnonId()`: a UUID in `localStorage` under `brn_anon_id`, created on first use.
>   Wrap every `localStorage` access in try/catch — a private window throws.
> - `track(event: JobMatchEvent['name'], source: EntryPoint, props?)`: sends to GA4 via `window.gtag('event', …)`
>   when it exists, **and** `fetch('/api/events', { keepalive: true })`. Never throws, never
>   blocks the UI, never awaits in a render path.
> - A dev-mode `console.debug` of what would be sent.
> - A guard that strips any prop whose value is a string longer than 64 characters, so a stray
>   JD snippet can never leave the browser. Test it.
>
> **Server** — `POST /api/events` in `api/index.ts` (the live API; do not touch `api/ai.ts`):
> - Validate against the six allowed event names and the five allowed `source` values; reject
>   anything else with 400. `source` is required on every event, not just `jd_pasted`, so the
>   later funnel steps can be read per placement too.
> - Enforce the same 64-character prop ceiling server-side.
> - Rate limit with key `events:<ip>` and its **own `RateLimitPolicy`**. The default policy of
>   `checkRateLimit` is the resume-parse one (6 per 10 minutes), which would drop real events.
> - Log `{ name, propKeys }` only. Never prop values.
> - Write to the sink behind a one-function interface `insertEvent(event)` in
>   `api/eventSink.ts`, so swapping Postgres for the VM later touches one file. If no sink is
>   configured, log and return 204 — the endpoint must never 500 and must never block the UI.
>
> New env vars go in the step summary. Tests for the validator and the prop-stripping, both sides.

### Step 8 — the panel

> Build `components/jobMatch/JobMatchPanel.tsx` and the pieces under `components/jobMatch/`.
> Read PROJECT_CONTEXT §7 first and reuse the existing classes — do not invent styling.
>
> - Load the engine and dictionaries with a dynamic `import()` on first open, so the 460 KB
>   main chunk does not grow for everyone. Show the existing spinner idiom while it loads.
> - States: empty (paste box, character counter, the 200/20,000 bounds shown before submit),
>   loading, results, input error.
> - Results: requirements grouped **Must-have** then **Preferred**, each row marked Matched or
>   Missing. A matched row discloses its `foundIn` locations. A missing row carries the
>   "I do have this" checkbox (step 9 wires it).
> - Show what was read, not only what matched: a line under the coverage count giving
>   `extraction.requirementsFound` — "Read 17 requirements from this post". Coverage alone
>   implies the parser understood the whole post.
> - **Low-confidence state.** When `extraction.lowConfidence` is true, lead with it instead of
>   the coverage number: "We found only 3 clear requirements in this post. This works best for
>   roles that name specific tools and skills — a post written as responsibilities may give us
>   little to go on." Then show the requirements found, de-emphasised, and keep the coverage
>   count secondary. Never present a thin reading as a complete one.
> - The headline number is **"Keyword coverage: X of Y must-haves"**. Never a percentage out of
>   100, never the word "score", never a claim about passing an ATS. Directly under it, in
>   `text-xs text-gray-500 dark:text-gray-400`: "This shows how well your resume wording matches
>   this job post. It does not predict whether you'll get an interview."
> - Fire `jd_pasted` on submit with `source: 'builder_menu'`, and `gap_check_completed` on a
>   result, with counts only.
> - Entry point: add a **"Match to a job"** button in `Header.tsx` beside "Build Cover Letter",
>   and an item with the same label in `ResumeBuilder.tsx`'s `menuActions` (mobile and tablet),
>   not a fourth tab in the mode switch. "Resume Score" has already been removed; do not bring
>   it back.
> - Home in the builder: it belongs in **one** of the three surfaces the shell arranges
>   (PROJECT_CONTEXT §7 — no fourth floating element). Propose which, with a reason, and wait
>   for my answer before writing the shell wiring. It must work in all three viewport buckets
>   and in light and dark.
> - Use `ui/Toast`, not `alert()`.

### Step 9 — confirm-have and the parse view

*Follow the ledger rules and the reset behaviour in `JOB_MATCH_CONTRACTS.md`, including the
separate import handler in `App.tsx`.*

> - Ticking "I do have this" adds that term to the resume's skills — and only then. Reuse the
>   insertion logic from the old `handleAddSkill`
>   (`git show 669e936:hooks/useAtsModal.tsx`): append to the first skill
>   group, or create `{ id: `skill-${Date.now()}`, name: 'Key Skills', keywords }`. Put it in a
>   shared helper. Fire `gap_confirmed_have`. The row moves
>   to Matched with `foundIn` showing the skills section.
> - Un-ticking must remove only what the tick added. Keep the added terms in component state so
>   this is exact; never diff the resume to guess.
> - Add a "Show how we read your resume" disclosure rendering `NormalizedResume.text` and the
>   section breakdown in a monospace block, so a user can see why something was missed. Collapsed
>   by default.

### Step 10 — fake door

> `components/jobMatch/TailorFakeDoor.tsx`. Build no rewriting.
>
> - A "Tailor to this job" button at the end of the results. On click, fire
>   `tailor_button_clicked` and open a modal using the `ImportResumeModal.tsx` pattern
>   (`fixed inset-0 z-50`, `bg-gray-500 bg-opacity-75`, backdrop click closes, inner
>   `stopPropagation`, `sm:max-w-4xl`, body `max-h-[80vh] overflow-y-auto`).
> - Copy: "AI tailoring is coming soon. Want early access?" One optional email field. One
>   price-choice group fired as `tailor_price_choice`.
> - The options come from a config object at the top of the file — `{ id, label, priceLabel }`
>   — so I can edit prices without touching the component. Ship with placeholder labels and say
>   in the summary that I must set the real ones.
> - `tailor_waitlist_submitted` on submit, with `{ hasEmail: boolean, choice: <id> }` — never
>   the email address itself in the event. The email goes only to the sink, and only if I have
>   confirmed where it is stored and said so in the privacy policy. **Flag that to me as a
>   blocker before shipping step 10** if the privacy policy does not cover it yet.

> **Where the email goes.** Add `POST /api/waitlist` (email + price choice) with format and
> length checks and its own low rate limit. Events never carry the address.

### Step 11 — standalone page and the other three entry points

> **Part A — the page.** Add `/match-to-a-job`. It **must** work for a visitor with no resume in
> state: offer paste-your-resume-as-text and reuse the existing import path for a PDF/DOCX
> upload. This is a hard requirement, not the brief's conditional "if the builder supports a
> guest flow" — three of the four entry points send people who have never opened the builder,
> and without this they all dead-end. Fire `jd_pasted` with `source: 'direct'`.
>
> Routing changes touch **four** places (PROJECT_CONTEXT §13.9): the `popstate` handler, the
> global click handler, the `AppView` union, and `public/sitemap.xml`. Add SEO via the same
> mechanism the neighbouring page uses; do not introduce the second idiom. The page is the
> site's acquisition surface for this feature (§2), so the SEO copy targets what people
> actually search — "does my resume match this job description", "resume keyword checker" —
> and never claims an ATS prediction.
>
> **Part B — three placements**, all linking to Part A. Designs:
> <https://claude.ai/artifact/9B5PrgQLFsXqG595GCQydU>
>
> 1. **Landing hero** (`LandingPage.tsx:65`): one added clause in the subhead — "…AI-powered
>    resume builder — then check it against the job you're applying for." — plus a secondary
>    text link under the primary CTA: "Already have a resume? Check it against a job", with
>    "Free · no account" beneath. `source: 'landing'`.
> 2. **After an upload completes**: a follow-on step on the existing Upload card —
>    "Resume loaded — N sections, N skills", then *Check it against a job* / *Keep editing*.
>    Not a fourth card on `ResumeBuilderPage.tsx`; that grid is `md:grid-cols-3` and all three
>    cards answer a different question. `source: 'upload_followup'`.
> 3. **After the PDF download**: a dismissible inline card in the builder with a blue left rule
>    — "Resume downloaded. Before you apply…". **Once per session**, remembered in
>    `sessionStorage` inside try/catch. Inline, never a modal over the resume they just made,
>    and it must not interfere with the `afterprint` cleanup in `utils/printDocument.ts`.
>    `source: 'post_download'`.
>
> No paywall, no sign-in prompt and no quota on any of these — see §2.

### Step 12 — ship and report

> Deploy, then give me a plain report from the events: JDs pasted, checks completed,
> confirm-have rate per completed check, tailor-button clicks per completed check, waitlist
> submissions, and the price-option split. Raw counts next to every ratio.
>
> Break **every** line down by `source` as well as giving the total, so I can see which
> placement earned the demand — a funnel that converts only from `post_download` means
> something different from one that converts from `landing`. Also report, per source, how many
> pastes came from a visitor with no saved resume (the guest flow), since that decides whether
> sign-in can be required at the tailoring step.
>
> No recommendation unless I ask. **Stop. Do not start step 13.**

### Steps 13–19 — after the gate

Written out after you approve Feature 2, because the shape depends on your answers to:

- **What stays free** — the three shapes in §2: free forever, free but metered, or free for one
  job. The step 12 numbers decide this; do not pick before them.
- **The payment provider** — Razorpay or Cashfree.
- **The pricing model** — credits or a time-based pass.
- **Where the database lives** — managed or your VM (§1).
- **Whether sign-in becomes mandatory for Feature 1.** The brief says free users keep the full
  Feature 1 flow, which argues for anonymous Feature 1 and sign-in only at the tailoring step.
  The guest-flow numbers from step 12 are the evidence either way.

---

## 5. Not building

Straight from the brief, repeated here so it does not drift:

- No version management, no version history, no side-by-side comparison.
- No single "ATS score" number and no claim about passing an ATS.
- No auto-applied edits. Every edit is accepted or rejected by the user.
- No auto-renewing subscription without a clear cancel path.

## 6. Done, per step

- `npm test` green, `npm run build` clean, `npx tsc --noEmit` no new errors in app code.
- No regression in the resume builder or the cover-letter builder.
- A short summary: files touched, new env vars, new tables, how to run the new tests.
- Light and dark, and all three viewport buckets, for anything with a UI.
