---
title: "Lessons from Shipping a Native macOS App: Deckle's Commit History"
date: "2026-12-16"
excerpt: "Eight lessons from Deckle's public history: memory, window quirks, a self-updater, release toolchains, MenuBarExtra sizing and untrusted input."
tags: ["macos", "swift", "systems", "deckle", "architecture", "testing"]
---

[Deckle](https://kelvanic.com/products/deckle/) is a free, open-source macOS menu bar app,
from my studio Kelvanic, that overlays a paper texture on every display. It's written in Swift
with no dependencies outside Apple's frameworks. Its public repository went from a first commit
on 15 July 2026 to the 2.0.0 release on 30 September 2026: 96 commits, 20 tagged releases and
roughly 9,300 lines of Swift under `Sources/`.

I'd rather not write "lessons learned" from memory, because memory flatters. So this post reads
them off the record instead. Each lesson below points at a commit, a test or a documented rule
in [the repository](https://github.com/Kelvanic/deckle), at the `v2.0.0` tag. Commit messages
are quoted or paraphrased closely; where I'm adding an opinion, I say so. For the rendering side
of the app, see [how Deckle renders paper grain](/blog/rendering-deckle-paper-grain).

## 1. Make cost independent of the screen

The overlay is one borderless, click-through window per display. An early version drew the
texture in a view, and the commit that replaced it records why: a drawn view forced
window-sized backing stores, about 115 MB of Core Animation buffers on a Retina display.
Setting the layer's background to a pattern colour built from one 256 × 256-point tile let the
Core Animation render server do the tiling; the commit reports Core Animation dirty memory
dropping from 115 MB to 0.5 MB and the physical footprint from 131 MB to 18 MB
([`75cea4c`](https://github.com/Kelvanic/deckle/commit/75cea4c)). Those figures are the
author's measurement of one build, not a benchmark, but the design principle generalises: when
something has to cover the whole screen, find the representation whose cost doesn't scale with
the screen.

A related rule is written into the repository's `AGENTS.md` guide: don't allocate display-sized
bitmaps; keep using a small tiled layer pattern. A written rule like that outlasts the memory
of why it exists.

## 2. Trust the window server, not the property setter

Deckle can optionally hide its texture from screenshots and recordings. The obvious
implementation toggles `NSWindow.sharingType`. The fix that followed says otherwise: changes to
`sharingType` on an onscreen window "don't reliably reach the window server" (reproduced with
CI-built binaries), so the app now sets it only when a window is created and rebuilds overlay
windows when the setting changes
([`dfc5207`](https://github.com/Kelvanic/deckle/commit/dfc5207)).

The honest part is in the copy. Apple's current documentation describes the `.none` case of
`NSWindow.SharingType` as ["A legacy constant that macOS no longer uses"](https://developer.apple.com/documentation/appkit/nswindow/sharingtype-swift.enum),
and Deckle's README says macOS provides no guaranteed opt-out, so some screen-sharing and
recording apps may still capture the texture. A later hardening pass reworded the setting so
its wording matches what macOS can guarantee. The lesson: when an OS API's guarantee is softer
than its name, the interface wording should carry the softer promise.

## 3. A self-updater is a security feature, so test its decisions

Deckle checks GitHub Releases shortly after launch and then roughly daily, and can install an
update in place. The history shows the updater tightening step by step:

- **Pin where updates come from.** The download URL must be HTTPS, on `github.com`, under the
  project's release path. The signature seal and bundle ID are verified before the swap
  ([`adc4250`](https://github.com/Kelvanic/deckle/commit/adc4250)).
- **Pin who signed.** A later pass requires a Developer ID certificate issued to Deckle's own
  team. The code comment explains why: a valid ad-hoc or foreign signature proves integrity,
  not origin. The release workflow can publish an ad-hoc build when signing secrets aren't
  configured, and the guide notes the in-app updater refuses to install those.
- **Swap atomically.** `FileManager.replaceItemAt` on one volume replaces a remove-then-move that
  "could delete the app then fail to move the new one in"
  ([`d404907`](https://github.com/Kelvanic/deckle/commit/d404907)).
- **Don't freeze the UI.** `hdiutil`, `codesign` and `ditto` run off the main actor, because
  on it they'd freeze the menu bar and the overlay for the whole install.
- **Explain failure.** A blocked update (for instance running from macOS's randomized
  App Translocation path, or from a read-only folder) used to bounce silently to the releases page.
  The fix turned the classification into a pure, testable function, surfaced a message, and
  pinned the behaviour with ten tests. The commit message notes that the failure payload had been
  dropped by every view
  ([`4060071`](https://github.com/Kelvanic/deckle/commit/4060071)).

My opinion: that last item is the pattern to copy. Pull the "should we, and if not, why not?"
decision out of the side-effecting code into a nonisolated function with injected facts (bundle
path, is-writable, has-download). Then every branch is a one-line test.

## 4. Your CI has to be the release toolchain

The 2.0.0 release run failed its verification step. Xcode 15 rejects a `self?` reference from an
outer `[weak self]` closure inside `Task { @MainActor in … }`, and, in the commit's words, five
of the offending sites predated the pets feature, so `main` hadn't built on the release
toolchain for a while. The fix gave each hop its own capture and added a workflow that runs the
release verification (plist lint, tests, universal build) on Xcode 15.4 for every pull request
([`f86395c`](https://github.com/Kelvanic/deckle/commit/f86395c)). The workflow's own comment
states the goal: catch what the release compiler rejects "in review instead of at tag time".

The same instinct appears in `AGENTS.md`: a universal release build can expose
actor-isolation errors a single-architecture local build misses, so run it for release-sensitive
changes. It also records an Xcode 15 quirk worth knowing: long literal `CGFloat` expressions can
make the type-checker time out, so the pet-posture code keeps its arithmetic in short typed
terms.

## 5. When a platform control misbehaves, replace the approach, not the symptom

`MenuBarExtra`, SwiftUI's menu-bar scene, doesn't shrink its window when content gets shorter.
Over three consecutive days the history has three popover-resizing fixes, in patch releases
1.7.1, 1.7.2 and 1.7.5. The last one describes the root cause: switching modes or filtering
left "a blank frosted-glass tail below the footer". It replaced the approach with a
`MenuPopover` view that measures the content and synchronizes the native window's height while
anchoring the top edge, and paints the whole background so bare material is never exposed
([`05c1dac`](https://github.com/Kelvanic/deckle/commit/05c1dac)).

The design document turned the scar into rules: give every vertical `ScrollView` in the popover a
deterministic viewport height, and don't use `.frame(maxHeight:)` alone for a flexible grid,
because it may collapse while the window keeps empty space. Platform quirks you hit once should
become written constraints, or you'll hit them again.

## 6. Treat every external input as hostile, including your own files

Deckle exposes `deckle://` URL commands and imports shareable paper files, and it parses
GitHub release JSON. The review notes in the repo document two real bugs from this surface:

- Automation accepted `nan` and infinities as intensity and grain values, and `nan` reached state
  that integer-formatted controls read. Numeric URL inputs now require finite values, and old
  invalid stored preferences are normalized on launch.
- An imported out-of-range tint was clamped for colour rendering but not for the dark/light
  classification, so the paper got the wrong grain strength and library category. Classification
  now uses the same clamped tint.

Both have tests that failed before the fix and pass after. The rule is now explicit in
`AGENTS.md`: imported paper JSON and release metadata are untrusted, so keep numeric
clamping and fixed-host HTTPS restrictions. Persistence follows the same suspicion in the other
direction: settings load element by element, and unreadable data is preserved under a side key,
so a paper can be restored by a later version instead of being silently lost.

## 7. Persisted formats outlive refactors

The renderer's versioned engines, the stored seeds, and the pinned SHA-256 test hashes exist
because saved papers must keep their pixels forever. The details are in
[the rendering post](/blog/rendering-deckle-paper-grain). The general lesson for any app that
stores user-created content: decide early what "unchanged" means, encode it in a test, and
make new behaviour a new version rather than an edit. If that sounds like a regression suite
for generated output, it is; it's the same logic as [running evals in CI](/blog/evals-as-ci).

## 8. Write down the invariants, then let agents work inside them

Nine of the 96 commits up to 2.0.0 carry a `Co-Authored-By: Claude` trailer, so AI assistance is
part of this project's visible history. What made that workable is not the tool but the
guardrails the repo records: an `AGENTS.md` that lists architectural invariants (single source of
truth for state, overlay-window rules, renderer compatibility, caches confined to the main
thread), testing expectations, and a release checklist, plus tests that pin the compatibility
promises. A reviewer, human or not, can check a change against a written rule instead of
against taste. I wrote about the workflow side in
[two AI coding agents, not one](/blog/ai-coding-agents-workflow); the repository is the concrete
version of the "you own every line" argument there.

## Honest copy is engineering too

Two smaller habits run through the history and are easy to miss.

**Claims match the code.** The README states that Deckle is "not a calibrated blue-light filter"
and that Paper Mill's comfort numbers are design guidance, not a medical claim. The reading
presets come with a research note that cites its sources and reports a narrow engineering
measure, grain luminance variation, with the caveat that this isn't a measured reduction in eye
strain. A docs-accuracy pass ([#54](https://github.com/Kelvanic/deckle/pull/54)) made the README
and docs match the code exactly. UI state follows reality too: the ⌥⌘P hint reflects whether the
global shortcut actually registered.

**Say what verification covered.** The 2.0.0 release plan records `swift test` (129 tests
passing, six opt-in rendering tests skipped) and a universal build, and `AGENTS.md`
admits that AppKit window behaviour often lacks a unit-test seam, so changes there are verified in
the bundled app. The review notes say plainly that the review images are native view renders, not
screenshots of the running menu, and that live multi-display geometry and menu dismissal still
need testing in the real app. Writing the limit down is what makes the rest of the claims
believable.

## Distribution is part of the product

Looking across the timeline, the shipping pipeline is as deliberate as the code: a tag-driven
workflow that builds a universal DMG, signs it with a Developer ID, notarizes and staples it,
generates a SHA-256 checksum and publishes both. Apple describes
[notarization](https://developer.apple.com/documentation/security/notarizing-macos-software-before-distribution)
as an automated scan that issues a ticket Gatekeeper can find, and not as App Review. The README's
early steps for launching an unnotarized app were dropped right after version 1.3.3, labelled
"first notarized release", shipped. Installs also work through a Homebrew tap, with the README
warning that the cask can lag the latest release; the in-app updater covers that gap.

## What I'd carry into the next menu bar app

1. Find the representation whose cost doesn't scale with the screen.
2. Verify platform behaviour in a real bundled build, and write the OS's limits into your copy.
3. Make the updater's decisions pure functions with tests; pin source, signer and failure
   messages.
4. Run CI on the release toolchain from the first pull request.
5. Turn each platform surprise into a written rule.
6. Treat URLs, imported files and network metadata as untrusted.
7. Pin persisted output with tests and add versions instead of editing old ones.
8. Keep the invariants in a file that humans and agents both read.

If you'd like to see what the shipped app looks like, it's at
[kelvanic.com/products/deckle](https://kelvanic.com/products/deckle/); the code is on
[GitHub](https://github.com/Kelvanic/deckle).
