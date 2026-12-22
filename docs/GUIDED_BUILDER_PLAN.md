# Guided step-by-step builder: implementation plan

Status: design approved (technical architect sign-off, all three decisions accepted). Nothing is built yet.
Rules this plan obeys: the 16 architecture-hardening rules. In particular: no new dependency, no new persistence, no new ResumeData properties, no change to the matching engine, no analytics (Phase 5 stays off limits), one small PR per step, every PR gated on `npm test`, `npx tsc --noEmit`, `npm run typecheck:jobmatch`, `npm run build`.

## 1. Decisions (final)

| # | Decision | Choice | Reason |
|---|---|---|---|
| 1 | Starting content | Blank, but only when the visitor still has the untouched sample ("John Doe"). Anyone with their own data (uploaded, edited) keeps it. | Sample text in a step-by-step flow looks like the visitor's own details and gets left in. Never overwrite real data (rule 9). |
| 2 | Uploaded resumes | Land on the last step (Finish); every step stays one click away. | The data is already filled in. |
| 3 | Where it lives | The "Simple Resume" card on `/resume-builder` starts the guided flow. "Custom Resume" is unchanged. Today's single-page Simple editor stays at `/build-resume` and is linked from the Finish step ("Edit everything on one page"). | Keeps existing links, bookmarks and the import flow working, and lets us compare the two flows. |

## 2. What we reuse and what we add

Reuse unchanged (do not edit these files):
- `components/editor/BasicsSection.tsx`, `SummarySection.tsx`, `ExperienceSection.tsx`, `EducationSection.tsx`, `SkillsSection.tsx`. Each takes its slice of `ResumeData` and an `onUpdate`, exactly as `EditorPanel.tsx` calls them. This keeps the AI undo (`hooks/useAiUndo.ts`) and the no-invented-facts behaviour for free.
- `hooks/usePdfExport.ts` and `utils/printConfig.ts` (`resumePrintConfig(resumeData, customization)`) for the PDF.
- `onResumeChange` from `App.tsx` (`handleResumeChange`), which also syncs the cover letter. `onResumeImport` stays the only path for a replaced resume (it calls `forgetAddedSkills`).
- The data model. No new `ResumeData` properties. The guided flow's own state (current step) is local React state and never saved.

New files:
```
utils/guided/blankResume.ts          blankResumeData(), isSampleResume()
hooks/useGuidedSteps.ts              step list + index + visited, pure logic
components/guided/GuidedBuilder.tsx  the page: shell, progress, steps, nav
components/guided/GuidedStepFrame.tsx  title, subtitle, "skippable" hint
components/guided/FinishStep.tsx     download, match link, edit-all link
__tests__/guided/*.test.ts(x)
```
Edited files (small): `App.tsx` (one view, one route, three handlers), `components/ResumeBuilderPage.tsx` (the Simple card's handler).

## 3. Steps

Each step is one PR into `main`, small enough to review in minutes. Order matters: each only depends on earlier ones. Steps G0 to G4 add code nobody can reach yet (safe to merge any time). G5 and G6 are the only ones that change what visitors see.

### G0. Blank resume helper (about 1 hour)
Files: `utils/guided/blankResume.ts`, `__tests__/guided/blankResume.test.ts`.

```ts
import { ResumeData, initialResumeData } from '../../types';

/** Same shape as initialResumeData; empty content, same layout and order. */
export const blankResumeData = (): ResumeData => ({
  ...initialResumeData,
  basics: { name: '', headline: '', photo: '', email: '', phone: '', website: '', location: '' },
  summary: '',
  profiles: [], experience: [], education: [], skills: [],
  languages: [], certifications: [], projects: [], interests: [],
  references: '',
  resumeMode: 'simple',
});

/** True while the visitor still has the built-in sample. */
export const isSampleResume = (d: ResumeData): boolean =>
  d.basics.name === initialResumeData.basics.name &&
  d.basics.email === initialResumeData.basics.email &&
  d.summary === initialResumeData.summary;
```
Why a function and not a constant: nobody can mutate a shared object by accident. Why `...initialResumeData` first: `sectionOrder` and `layout` come along, so we never copy layout data by hand and cannot drift from the real shape.

Tests: (1) blank has exactly the same top-level keys as `initialResumeData` (guards "no invented properties"); (2) no string field contains "John Doe" or "johndoe" anywhere (`JSON.stringify` check); (3) `isSampleResume(initialResumeData)` true, `isSampleResume(blankResumeData())` false, and false once name or summary is edited; (4) two calls return different objects.
Done when: 4 tests pass, `tsc` clean. No UI change.

### G1. Step engine (about 2 hours)
Files: `hooks/useGuidedSteps.ts`, `__tests__/guided/useGuidedSteps.test.ts`.

```ts
export type GuidedStepKey = 'about' | 'summary' | 'experience' | 'education' | 'skills' | 'finish';
export const GUIDED_STEPS: { key: GuidedStepKey; label: string; title: string; hint: string; skippable: boolean }[] = [...];
// about: label 'You', title 'About you', skippable false (name needed)
// summary, experience, education, skills: skippable true
// finish: skippable false

export const useGuidedSteps = (initial: GuidedStepKey = 'about') => ({
  index, step, total, isFirst, isLast,
  visited,          // Set of indexes already seen, drives the tick on the pill
  next(), back(), goTo(i),   // all clamped to [0, total-1]
});
```
`visited` marks a step done when the user leaves it forward, or when they jump past it. A tick means "you've been through here", not "valid". We do not validate content (rule 9: don't turn unknowns into errors).
Tests: starts at the given step; next and back clamp at both ends; `goTo` out of range is ignored; `visited` fills as expected when jumping forward then back.
Done when: tests pass. No UI.

### G2. Shell and frame, no step content yet (about 3 hours)
Files: `components/guided/GuidedStepFrame.tsx`, `components/guided/GuidedBuilder.tsx` (shell only), `__tests__/guided/GuidedBuilder.test.tsx`.

`GuidedBuilder` props (final, all later steps keep it):
```ts
interface GuidedBuilderProps {
  resumeData: ResumeData;
  customization: CustomizationSettings;
  onResumeChange: (d: ResumeData) => void;
  onResumeImport: (d: ResumeData) => void;   // for "Upload resume" in the header menu
  initialStep?: GuidedStepKey;
  onBack: () => void;                         // to /resume-builder
  onOpenEditor: () => void;                   // to /build-resume
  onMatchJob: () => void;                     // to /match-to-a-job
  onBuildCoverLetter: () => void;
}
```
Layout (Tailwind, same palette and dark classes as `ResumeBuilderPage.tsx`):
- Outer: `min-h-screen bg-gray-100 dark:bg-gray-900`, reuse `<Header/>` only if its props fit; otherwise a slim bar with the same Back button size as `ResumeBuilderPage` (copy that button's classes; the match page fix in PR 35 did the same).
- Centre column: `max-w-xl mx-auto px-4 py-6`; card `bg-white dark:bg-gray-800 rounded-xl shadow-md p-5`.
- Progress: `role="progressbar" aria-valuemin=1 aria-valuemax={total} aria-valuenow={index+1}`; fill width `(index+1)/total`.
- Step pills (desktop and tablet only, `hidden md:flex`): buttons with `aria-current="step"` on the active one; visited ones show a check icon from `lucide-react` (already a dependency; `ResumeBuilderPage` imports it).
- Heading `<h2 ref tabIndex={-1}>` that receives focus on every step change, plus `window.scrollTo(0,0)`, so keyboard and screen-reader users land at the top of the new step.
- Nav row: Back (hidden on first step), centre hint text (e.g. "Skip if you like"), Next (hidden on Finish). Phone (`< md`): the row is `sticky bottom-0` with a top border so Back and Next stay on screen while the keyboard is open. Use `pb-[env(safe-area-inset-bottom)]`.
- Next never uses `disabled`. On the first step with an empty name, Next shows inline text under the name field ("Add your name to continue") and focuses the field. That is the one hard rule; everything else is skippable.
Children for steps are placeholders in this PR (`<p>Step content goes here</p>`).
Tests: renders step 1 of 6; Next moves and updates `aria-valuenow`; Back hidden on step 1; clicking a pill jumps; heading gets focus after Next; Next on step 1 with empty name does not advance and shows the message.
Done when: tests pass; not routed yet, so no visible change.

### G3. Real step content (about 4 hours)
Files: edit `GuidedBuilder.tsx`; add `__tests__/guided/guidedSteps.test.tsx`.

Map each step to the existing section, mirroring `EditorPanel.tsx` lines for the same sections:
```tsx
about:      <BasicsSection basics={resumeData.basics} onUpdate={basics => onResumeChange({ ...resumeData, basics })} />
summary:    <SummarySection summary={resumeData.summary} onUpdate={summary => onResumeChange({ ...resumeData, summary })} />
experience: <ExperienceSection experience={resumeData.experience} onUpdate={experience => onResumeChange({ ...resumeData, experience })} />
education:  <EducationSection education={resumeData.education} onUpdate={education => onResumeChange({ ...resumeData, education })} />
skills:     <SkillsSection skills={resumeData.skills} onUpdate={skills => onResumeChange({ ...resumeData, skills })} />
```
Every update spreads the latest `resumeData` prop. Do not hold a copy in local state (the old bug where edits made during an AI wait were reverted was exactly a stale copy).
Known deviations from the mock, accepted for v1: the About step shows all of `BasicsSection`'s fields (including website and photo), and Skills uses the existing category and comma-separated input, not the chip editor. Both are follow-ups, not blockers.
Tests: typing a name calls `onResumeChange` with the same `resumeData` plus the new name; adding a job from the Experience step calls it with a longer `experience`; the AI undo notice still appears after a faked rewrite (smoke).
Done when: tests pass.

### G4. Finish step (about 3 hours)
Files: `components/guided/FinishStep.tsx`, edit `GuidedBuilder.tsx`, `__tests__/guided/FinishStep.test.tsx`.

Content:
- Primary button "Download PDF": `usePdfExport({ getConfig: () => resumePrintConfig(resumeData, customization) }).downloadPdf`. The export already handles the quota gate and double taps.
- Secondary "Check against a job post": calls `onMatchJob`.
- Text links: "Build a cover letter" (`onBuildCoverLetter`), "Edit everything on one page" (`onOpenEditor`).
- Template stays `Professional`: Simple mode forces it today (`App.tsx` sets it on every Simple entry), so the Classic/Modern/Compact cards in the mock are not built. Changing templates is the Custom builder's job.
- Empty resume guard: if `basics.name` is empty (possible when jumping straight to Finish), show a gentle line "Your resume has no name yet" with a "Go to About you" link. Do not block the download.
Tests: download button calls the export once (mock `usePdfExport`); match and cover-letter buttons call their props; the empty-name hint shows and its link goes to step 1.
Done when: tests pass.

### G5. Route and view in App (about 3 hours)
Files: `App.tsx`; tests in `__tests__/guided/guidedRoute.test.tsx`.

- Extend `AppView` with `'resumeGuidedTool'`.
- In `handleRouteChange`: `else if (path === '/build-resume/guided') { setResumeData(prev => ({ ...prev, resumeMode: 'simple' })); setCustomization(prev => ({ ...prev, template: 'Professional' })); setCurrentView('resumeGuidedTool'); }`. Put it before `/build-resume`, which is an exact match so there is no clash.
- Also add the path to the link-click handler's list near line 123, the same way `/build-resume` is handled, so internal links work.
- Render branch near the Simple tool view, lazy-loaded (`lazy(() => import('./components/guided/GuidedBuilder'))` inside `Suspense`, same fallback as the match page) so the main bundle does not grow.
- State: `const [guidedStart, setGuidedStart] = useState<GuidedStepKey>('about');` passed as `initialStep`.
- Handlers: `onBack` pushes `/resume-builder`; `onOpenEditor` pushes `/build-resume` with `resumeMode: 'simple'`; `onMatchJob` pushes `/match-to-a-job` and sets `matchJob`; `onBuildCoverLetter` as in the existing tool view.
- History rule: entering the flow pushes one entry. Moving between steps never touches history. So the browser Back button leaves the flow (to `/resume-builder`), not to the previous step.
- Reload on `/build-resume/guided` starts at step 1 with the sample replaced by blank (see G6). There is no persistence, so a reload loses data exactly like today.
Tests: visiting the path renders the guided heading; the back handler goes to `/resume-builder`; `resumeMode` is `simple` on entry.
Done when: tests pass, and the URL works by hand. Still not linked from anywhere.

### G6. Entry points and the blank rule (about 3 hours)
Files: `App.tsx`, `components/ResumeBuilderPage.tsx`, tests in `__tests__/guided/entryPoints.test.tsx`.

- New `startGuided(from: 'blank-or-keep' | 'imported')` in App:
  - `'blank-or-keep'`: `setResumeData(prev => isSampleResume(prev) ? blankResumeData() : { ...prev, resumeMode: 'simple' })`; `setGuidedStart('about')`. (Use `handleResumeChange`-equivalent so the cover letter sync still runs; since the cover letter is synced from the resume, blank must flow through `handleResumeChange`.)
  - `'imported'`: after `handleResumeImport(...)`, `setGuidedStart('finish')`.
  - Both: `setCustomization(prev => ({ ...prev, template: 'Professional' }))`, `pushState('/build-resume/guided')`, `setCurrentView('resumeGuidedTool')`.
- `ResumeBuilderPage`'s `onBuildSimple` prop now calls `startGuided('blank-or-keep')`. Prop names stay; only App's handler changes. Card copy: keep "Simple Resume / Recommended"; change the description to mention steps ("Answer a few questions, one step at a time. Auto-formatted for best ATS results."). Keep the "Start Simple Build" button text unchanged.
- `handleImportResume` (upload on the builder page): replace the push to `/build-resume` with the `'imported'` path. `handleMatchPageImport` is unchanged (the visitor stays on the match page).
- Match page's "Open builder" (`onOpenBuilder`) stays as is, going to the single-page editor with their data.
Tests: sample data + Simple card, then blank resume and step 1; edited data + Simple card keeps their data; upload lands on Finish with data intact; Custom card still goes to `/build-custom-resume`.
Done when: tests pass. This is the PR that makes the feature visible. Merge only after G2 to G5 are on `main`.

### G7. Polish and accessibility (about 3 hours)
- Dark mode check on every step; focus rings on pills and nav buttons; `aria-live="polite"` region announcing "Step 3 of 6: Work experience".
- Keyboard: Enter in a single-line field must not submit anything or jump steps (no `<form>` wrapper).
- Phone: verify the sticky nav sits above the keyboard on a 375 px viewport; step pills collapse into the "Step 3 of 6" text plus bar.
- `usePageSEO` title for the route if other builder views set one (check `hooks/usePageSEO.ts` and mirror them). Add the path to the sitemap only if `/build-resume` is listed there (check `public/`).
Done when: manual desktop and phone checks pass with screenshots.

### G8. Release checks (about 2 hours)
- Full gate: `npm test`, `npx tsc --noEmit`, `npm run typecheck:jobmatch`, `npm run build`, run in parallel.
- Browser check of all six steps on desktop and 375 px phone, with the AI reply faked as before (no AI keys on the dev machine).
- Edge cases to try by hand: reload mid-flow; browser Back from step 4; jump to Finish with nothing filled; upload then edit a step then download; Custom card unaffected; cover letter shows the name typed in step 1.
- After deploy: confirm the live bundle contains the new route strings, as we did for PR 37.

### Optional G9. A one-time preview on Finish (needs your OK)
You asked for no live preview while editing, and this plan respects that. But the visitor would download a resume they have never seen. Option: a "See your resume" button on Finish that opens the existing `PreviewPanel variant="bare"` in a modal, read-only. It reuses existing code (about 2 hours) and is not part of the approved design, so I will not build it unless you say so.

## 4. Order and effort

| Step | PR title (suggested) | Visible to visitors? | Effort |
|---|---|---|---|
| G0 | Add a blank resume helper | No | 1 h |
| G1 | Add the guided step logic | No | 2 h |
| G2 | Add the guided builder shell | No | 3 h |
| G3 | Wire the five sections into the steps | No | 4 h |
| G4 | Add the Finish step | No | 3 h |
| G5 | Add the guided route | Only by typing the URL | 3 h |
| G6 | Make Simple Resume start the guided flow | Yes | 3 h |
| G7 | Polish and accessibility | Yes | 3 h |
| G8 | Release checks | n/a | 2 h |
| Total | | | about 24 h, about 3 working days |

G0 to G5 can be merged at any time without changing anything for visitors, which is the main safety net. G6 is the switch. To roll back after G6, revert that one PR: the Simple card goes back to `/build-resume`, and everything else is inert.

## 5. Risks

1. **No persistence.** A reload or a closed tab loses the resume, as today. A guided flow makes people spend more minutes before downloading, so this will hurt more. Not solved here (rule 6 forbids adding storage unasked). Follow-up worth deciding on: a "leave this page?" prompt while there are unsaved edits.
2. **Blank start vs the cover-letter sync.** `syncResumeToLetter` copies fields into the cover letter; blank values must flow through `handleResumeChange` so the letter does not keep "John Doe". G6 has a test for it.
3. **Hidden coupling to `resumeMode`.** Simple mode hides the design panel and forces `Professional`. The guided route sets both on entry, as the existing Simple route does. A visitor who goes guided, then to Custom, gets Custom's own handlers.
4. **Two flows to maintain.** The old Simple editor and the guided flow share section components, so a fix to a section lands in both. Keep it that way; never fork a section component for the guided flow.
5. **Mock vs v1.** Template cards, the chip skills editor, and the trimmed About fields are out of v1 (see G3 and G4). If you want any of them, each is a separate small PR after G6.
6. **Matching engine, API and privacy.** Untouched. No JD or resume text goes anywhere new. No analytics are added.
