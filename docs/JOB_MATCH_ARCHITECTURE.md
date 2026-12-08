# Job-gap checker: low-level architecture

Covers Feature 1 (steps 1–12 of [the build plan](JOB_MATCH_BUILD_PLAN.md)). Types and rules:
[JOB_MATCH_CONTRACTS.md](JOB_MATCH_CONTRACTS.md). Built so far: types, validation, text clean-up, skill and alias lists, resume reader, job post reader, matcher, skill add and undo, builder panel, public page and home link.

## 1. Where it runs

```
BROWSER                                                     VERCEL (api/index.ts)
+-----------------------------------------------------+
| Entry points: builder button, landing, upload,      |
|               post-download, /match-to-a-job        |
|        | source                                     |
|        v                                            |
| JobMatchPanel ---- dynamic import() ----+           |
|        |  jdText + ResumeData           |           |
|        v                                v           |
|  +-----------------------------------------------+  |
|  | ENGINE (pure functions, no network)           |  |
|  |  parseJD  normalizeResume  matchRequirements  |  |
|  |  normalizeText   skills.json   aliases.json   |  |
|  +-----------------------------------------------+  |
|        | JobMatchResult                             |
|        v                                            |
|  Results UI --"I have this"--> onResumeChange    |
|        |                                            |
|  analytics.track() ------- counts only ------------------> POST /api/events --> event sink
|  Tailor modal ------------ email (optional) -------------> POST /api/waitlist --> store
+-----------------------------------------------------+
```

The job description and the match never leave the browser. The existing resume upload can send
low-confidence entries to `/api/parse-resume`; the guest flow must say so or turn that off.

## 2. Files

```
types/jobMatch.ts                     contract (done)
data/skills.json                      { term, type, ambiguous }
data/aliases.json                     variant -> canonical term
services/jobMatch/
  validation.ts                       checks untrusted input (done)
  normalizeText.ts                    character clean-up, one line at a time (done)
  dictionary.ts                       loads JSON, builds lookup maps once
  normalizeResume.ts                  ResumeData -> NormalizedResume
  parseJD.ts                          text -> { title, requirements, extraction }
  matchRequirements.ts                skill matches
  evaluateCredentials.ts              degree and experience
  index.ts                            runJobMatch(jdText, resume)
components/jobMatch/
  JobMatchPanel.tsx                   state machine
  JdInput.tsx  Results.tsx  SkillsTab.tsx  EligibilityTab.tsx
  LowConfidenceNotice.tsx  ResumeReading.tsx  TailorFakeDoor.tsx
utils/analytics.ts                    anon id, track()
services/jobMatch/skillLedger.ts      add / undo confirmed skills (done; App wiring comes with the panel)
api/eventSink.ts                      insertEvent()
```

## 3. Call sequence

```
runJobMatch(jdText, resume)
  1. parseJD(jdText)
       length check 200..20,000          -> JobMatchInputError
       join words hyphenated across lines
       split into lines; keep { raw, norm } for each
       per line:  heading?   -> set current priority
                  dictionary hits (word-boundary match)
                  ambiguous term? -> needs skills context (uses raw capitals)
                  phrase captures ("experience with X")
       canonicalise, de-duplicate, keep strongest priority
       build ExtractionReport
  2. normalizeResume(resume)
       one record per line { section, bulletIndex, raw, norm }
       tokenIndex: canonical 1..4-word grams -> FoundLocation[]
  3. matchRequirements(parsed, normalized)
       exact -> alias -> contextual -> related (still "missing")
       evidence: first 3 locations
       coverage: must, preferred, unspecified
  4. evaluateCredentials(parsed, normalized, asOfMonth)
```

Normalise per line, not the whole text: priority headings and bullet positions depend on line
breaks.

## 4. Panel states

```
idle --submit--> loading --> results
  ^                 |          |-- lowConfidence --> thin-reading view
  |                 |          |-- 0 requirements -> no coverage number
  +--- reset -------+--> inputError
```

The result is derived. After "I have this", update the resume and run steps 2 and 3 again
rather than editing the result by hand. The component remembers which terms it added, so that
unticking removes only those. Nothing is stored; a refresh clears it, as with the resume today.

## 5. Server

| Route | Body | Limits |
| --- | --- | --- |
| `POST /api/events` | name, anonId, ts, source, props | Allow-listed names and sources; string props <= 64 chars; **own rate policy** (the default one allows only 6 per 10 minutes) |
| `POST /api/waitlist` | email, price choice | Email format and length; low rate limit; privacy policy must cover it first |

The event sink needs a database (managed Postgres or your VM). None exists today.

## 6. Credential requirements

Degree and experience are calculated, not searched for. They appear under "Eligibility", never
in keyword coverage. The rules are in the contracts document.

## 7. Later: Feature 2

Takes `ResumeData`, `JobMatchResult` and the confirmed terms. Adds sign-in, a database, a
`tailor` operation in `api/aiPresets.ts`, a code check against invented facts, and payments.
Designed in detail after the step 12 decision.
