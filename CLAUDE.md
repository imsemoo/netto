# Netto (concept)

A concept SaaS showcase for Islam's Contra and portfolio profiles. Netto shows an online store its real profit per order after product cost, ads, shipping, returns and payment fees. It has a dark landing page (direction B, `comps/b-night.html`) and a working dashboard demo at `/app`, running on deterministic sample data. Done means: both run and build clean, pass agent-qa (axe 0) at 375 and 1280, have a Contra cover plus 4 shots rendered from the real pages, and are ready to deploy to imsemoo.github.io/netto, pushed only on Islam's word.

Plan: `docs/PLAN.md`. Build order and slice boundaries live there.

## Stack

- Vite multi-page + TypeScript. The landing is plain HTML/CSS/TS; the app is Vue 3 + vue-router (web history). Charts are hand-built SVG. Vitest and Playwright are dev only.
- The landing stays framework-free for LCP. The app uses Vue because Islam ships Vue 3 + TS.

## Commands

| What | Command |
|---|---|
| Install | `npm install` |
| Dev server | session `.claude/launch.json` entry `netto-dev` (port 5230), never from Bash |
| Build | `npm run build` |
| Preview | `npm run preview` (port 5231, base `/netto/`) |
| Tests | `npm test` |
| QA (Playwright + axe) | `cd "D:/MY work/agent-qa" && QA_TARGET=targets/netto.json fnm exec --using=v24.21.0 -- npm.cmd test` |

## House rules

- Language: English only.
- Fonts: Archivo (variable, wdth 112–125) and JetBrains Mono, self-hosted. No Google Fonts request.
- No punctuation in display text (headlines, labels, nav, buttons). Digit grouping in numbers is fine.
- Line-height: headlines 1.0–1.1, body 1.55–1.6.
- No beige. No AI-generated imagery.
- Motion: CSS, IntersectionObserver and WAAPI, always gated by `prefers-reduced-motion`.
- Contrast: WCAG AA. The dim revenue numeral uses #5d6259 or lighter; small grey labels use #8b8f86 or lighter.
- Every page shows "CONCEPT WITH SAMPLE DATA".
- Grid children get `min-width: 0`. Every page holds at 375 px with no horizontal scroll.
- Data is deterministic: seeded PRNG, fixed "today" 2026-11-27, integer cents. No Math.random, no Date.now.
- No dependency that the plan does not name.

## Done means

- Build and tests pass, with the output seen.
- The QA target passes at 375 and 1280.
- The main session looked at the page itself.
- Anything unchecked is written `NOT VERIFIED` with the reason.

## Off the machine

Commit, push, deploy and publish happen only on Islam's explicit word.
