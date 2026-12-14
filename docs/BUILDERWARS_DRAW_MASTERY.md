# Four-stage tic-tac-toe practice

The existing `/hold-the-draw` puzzle now leads into one complete tactical
progression. Its original shared position, drawing alternatives, replay link
and full Oracle challenge remain available. The new practice section stays on
that route and makes no model or provider request.

## Declared challenges

Every stage uses standard 3 × 3 tic-tac-toe, O to play, fixed positions and no
timer. Players may select any stage and revisit it. Coaching can be hidden;
that choice never changes the board, accepted moves or completion rule.

| Stage | Skill and objective | Fixed setup, in move order | Accepted move |
| --- | --- | --- | --- |
| Learn | Block the immediate row threat and preserve a draw | a1, b2, b1 | c1 |
| Practice | Recognize the same threat on a diagonal | a1, c1, b2 | c3 |
| Combine | Take an immediate win before defending | c3, b3, a3, b2, c2 | b1 |
| Master, first position | Prevent a future fork and preserve a draw | a1, b1, b3 | a3 or c3 |
| Master, second position | Apply the same skill after a fixed rotation | c1, c2, a2 | a1 or a3 |

The mastery stage requires both answers in one attempt. A miss ends that
attempt. Retry restores its first board while keeping prior stage completions.
The second position requires a separate Continue action so a queued second tap
cannot answer a newly displayed board. No result is timed, ranked, rewarded or
published.

The first mastery position is the existing retained Launch Circuit puzzle.
The second is its fixed clockwise rotation. The other stages are authored
tutorial positions, not claims about additional historical matches. Tests
replay every setup through the retained referee, check every legal choice
against the perfect-play Oracle, and independently qualify that Oracle against
all 5,478 reachable standard tic-tac-toe states. Each rejected move's coaching
names either an actual immediate win or a checked continuation that forces a
win. The Combine objective explicitly requires winning this turn: merely
holding a draw does not pass it.

## Recovery and evidence limits

Progress uses `builderwars.draw-mastery.v1` in the current browser's local
storage. It retains the challenge version, referee build digest, selected
stage, coaching preference, current attempt, a first successful attempt per
stage and up to 24 recent terminal attempts. An attempt contains a bounded ID,
stage, chosen moves and result. Stage rules and skill tags derive from the
versioned challenge definition. No names, keys, model responses or analytics
requests are added.

Reload restores completed and partial progress without starting a position.
The player chooses Continue. A new attempt records a replaced unfinished
attempt as left early. Completed stages survive history pruning and later
failed retries. Stored completion flags are never accepted without checking
their actual moves. These are local practice records, not attestations of who
played or remote competitive submissions.

Missing or denied storage leaves practice usable in the tab and shows that
saving is unavailable or unconfirmed. Unfamiliar versions/builds and malformed
records remain untouched until explicit clearing. Each normal write checks the saved
value against the one read by this tab. An observed change from another tab
stops further writes and offers explicit adoption of the saved version. This
is conflict detection, not atomic multi-tab synchronization. There is no
account merge or cross-device recovery contract. Clear is a separately
confirmed reset of the current saved practice key. It can remove progress
saved by another tab since this tab last read it; it has no stale-reset guard.
Other matches and model practice memory are separate. Failed removal never
claims successful deletion.

## Verification on 2026-12-14

Source base: `66e849b7924de878f17346107a320257fba9b40e`.
Referee build: `f2e3187ba13ac6faf66d3c45653c00ef72b0c118ca759a334d09c4364a4562a5`.
Referee implementation and retained circuit bytes are unchanged.

- Ten new source tests plus the two existing puzzle tests passed. Coverage
  includes all legal answers, forcing replies, completion, restart, reload,
  optional coaching, pruned history, invalid saves, old builds, denied writes
  and observed cross-tab conflicts.
- TypeScript validation and the complete production Vite build passed after
  `npm ci --ignore-scripts`, on Node 22.24.0.
- The complete direct-loader TypeScript suite ran 322 tests: 321 passed; one
  existing CLI subprocess test was blocked by this runner's `EPERM` on the
  `tsx` IPC pipe. The unchanged source had the same failure (311 passed of
  312). The normal `npm test` wrapper also stops at that environment error;
  this is not recorded as a clean full-suite pass.
- The Python portions of `npm test` passed: native-frontier ran ten cases
  with one expected skip; eval-refresh ran four cases.
- Actual Chromium browser acceptance completed all four stages, loss/retry,
  first-position double-tap protection, partial-stage refresh, stage revisits,
  storage denial, old-build preservation, explicit clearing and observed
  cross-tab conflict. It checked 390px touch input, 360px overflow, 1280px
  keyboard input and forced colors. No page errors or external requests were
  observed. The local run used the installed Chromium headless shell revision
  1194 through Python Playwright 1.62.0; it does not replace the hosted pinned
  browser matrix or physical-device testing.

The independent review follow-up registers page-error monitoring on every
browser context before any page is created, including the second tab,
desktop/forced-colors page and denied-storage page. Repeating the same browser
acceptance after this test-only change passed with zero page errors or external
requests. The follow-up also clarifies the deliberately confirmed Clear
behavior above; runtime game and persistence behavior are unchanged.

Reproduce the focused checks from `live-arena`:

```sh
npm ci --ignore-scripts
npm run referee
node --import tsx --test tests/draw-mastery.test.ts tests/hold-the-draw.test.ts
npm run build
python tests/draw_mastery_browser.py
```

The browser command needs a running preview at `BUILDERWARS_TEST_URL` and an
installed Chromium. `BUILDERWARS_BROWSER_EXECUTABLE` optionally selects an
available executable. The journey is included in `tests/run_browser_ci.py`.

## Release and next observations

This is a source candidate. The existing release procedure still owns exact
candidate review, Linux/Windows, browser, native, PeerJS and integrity gates,
Vercel preview identity, compiled asset hashes and the serving
`builderwars-web` Cloudflare Worker version. No release or deployed-route
verification is claimed by these local results. The source rollback is to
revert the added practice section, modules and tests; the original puzzle and
immutable retained matches remain independent.

Completable fixed challenges are established. Difficulty balance, player
learning, voluntary return behavior and perceived usefulness need observed
player sessions. Recent-attempt counts are bounded local summaries, not
lifetime analytics or proof of improved skill.
