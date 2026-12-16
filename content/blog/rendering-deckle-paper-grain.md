---
title: "How Deckle Renders Paper Grain with FFT Spectral Synthesis"
date: "2026-12-16"
excerpt: "Deckle builds seamless macOS paper grain with an inverse FFT, fibre strands that only darken, and one baked tile that repeats across every display."
tags: ["macos", "swift", "graphics", "performance", "systems", "deckle"]
---

[Deckle](https://kelvanic.com/products/deckle/) is a free, open-source macOS menu bar app
that lays a faint paper texture over every display. The interesting engineering is not the
window — it's the texture. A grain that is going to sit over someone's text all day has four
requirements that pull against each other:

- **Seamless.** It repeats across the screen, so the tile's left edge must continue into its
  right edge, and top into bottom.
- **Cheap.** It sits over every display, so memory and CPU cannot scale with resolution.
- **Deterministic.** The same paper must look identical on every launch and every machine,
  and a paper someone saved last month must not change when the app updates.
- **Not noise-flat.** Uniform per-pixel noise reads as TV static, not paper. Real paper has
  structure at several scales, plus fibres.

This post walks through how the renderer meets those. Everything here is taken from the
published source at the [`v2.0.0` tag](https://github.com/Kelvanic/deckle/blob/v2.0.0/Sources/Deckle/TextureRenderer.swift)
(the latest published release when I'm writing this), which is a single ~1,200-line Swift
file with no dependencies beyond Apple's frameworks. I'll flag where I'm paraphrasing the code
and keep the snippets abridged.

## Start from the first engine, because you can never delete it

Deckle's original generator is plain tileable value noise: random values on a coarse grid,
smoothly interpolated, with grid indices wrapping at the edges, summed over a few octaves. To
keep the tile seamless, each octave's cell size is snapped to a power of two — the source
comment explains why: only divisors of the tile size wrap cleanly, and anything else shows a
seam.

That engine still ships, byte for byte. Any custom paper saved before later engines existed
has no version field in its JSON, so it decodes as `.legacy` and must render the same pixels
forever. I'll come back to how that is enforced, because it shapes the whole design. The
newer engines — v2 (spectral), v3 and v4 (spectral plus fibres) — are additions, not
replacements. Built-in papers and newly created papers use v4.

## Spectral synthesis: design the spectrum, let the FFT make the pixels

Value noise looks blocky because its structure is tied to a grid. The newer engines build
the field the other way round: describe *which spatial frequencies are present*, give each a
random phase, and inverse-transform.

For each noise octave in a paper's recipe, the renderer adds a Gaussian bump of energy
centred on the radial frequency its cell size implies. A coarser cell sits at a lower
frequency. In words, for a field of `n × n` samples:

- the bump is centred on `k0 = n / (2 · cell)` cycles per tile, capped at Nyquist (`n / 2`);
- its width is `sigma = max(1, 0.6 · k0)`;
- a bin at radial frequency `r` gets amplitude `sqrt(Σ weight · exp(−½ ((r − k0) / sigma)²))`;
- its phase is drawn uniformly from `[0, 2π)`.

Two details make this correct rather than approximately right.

**The spectrum has to be Hermitian.** The Fourier transform of a real-valued signal has
conjugate symmetry: the value at frequency `(u, v)` is the complex conjugate of the value at
`(−u, −v)` ([Hermitian function](https://en.wikipedia.org/wiki/Hermitian_function)). If you
fill a spectrum with independent random phases, the inverse transform is complex, and you'd
have to throw the imaginary half away. Deckle instead draws one half of the spectrum and
sets each mirror bin to the exact conjugate, so the inverse is real by construction. Four bins
are their own mirror — DC and, because the size is always even, the three Nyquist bins — and
must be purely real; the code gives them a random sign and zero imaginary part. DC itself is
left at zero rather than drawn from the band profile, so a very coarse, heavily scaled octave
can't inject a large constant offset.

```swift
// Abridged from spectralField(): draw one bin, mirror its conjugate.
func assignRandom(_ u: Int, _ v: Int) {
    let amp = amplitude(u, v)
    let phase = rng.unitFloat() * 2 * Float.pi
    realp[v * n + u] = amp * cos(phase)
    imagp[v * n + u] = amp * sin(phase)
}
func mirrorConjugate(_ u: Int, _ v: Int) {
    let midx = ((n - v) % n) * n + (n - u) % n
    realp[midx] =  realp[v * n + u]
    imagp[midx] = -imagp[v * n + u]
}
```

**The inverse transform isn't normalized.** Deckle uses Accelerate's complex 2D transform,
[`vDSP_fft2d_zip`](https://developer.apple.com/documentation/accelerate/vdsp_fft2d_zip), in
the inverse direction. Apple documents that vDSP's Fourier routines don't scale their output
for speed, and that a complex inverse transform needs dividing by the element count
([scaling table](https://developer.apple.com/documentation/accelerate/understanding-data-packing-for-fourier-transforms)).
The renderer divides by `n · n`, then does its own empirical normalization anyway: subtract
the field's mean, divide by its largest absolute deviation, map to `[0, 1]`. That second step
is what keeps visible contrast consistent however the octave weights distribute energy.

The payoff for working in the frequency domain is that **seamlessness is free**. A discrete
Fourier transform is periodic, so its output wraps. No stitching pass, no blending near the
edges.

## Retina is synthesized, not upsampled

The logical tile is always 256 × 256 *points*. At 1× that is 256 pixels square; at 2× it is
512. The spectral engines synthesize the field *directly at the backing-pixel resolution*, and
scale cell sizes, weave periods and fibre dimensions by the backing factor so the logical
structure — cycles per tile — is identical at both scales. Only the sampling density
changes. A test in the repository, `testSpectralTileAt2xIsNotNearestNeighborReplicationOf1x`,
asserts that the 2× raster is not simply the 1× raster with each pixel repeated 2 × 2.

## Layers that make it paper

The spectrum gives broadband grain. Paper needs more, and each layer is built to preserve
the seamless property:

- **Weave.** A crosshatch of two sines, `(sin(kx·x) + sin(ky·y)) · 0.5 · amplitude`, where
  the number of cycles across the tile is rounded to a whole number. A fractional cycle count
  would leave a seam.
- **Splats.** Short elongated fibres and sparse flecks are stamped as small Gaussian bumps,
  with their coordinates wrapped modulo the tile size, so a splat near one edge continues from
  the opposite one.
- **v3/v4 fibres and roughness.** The newer engines add oriented fibres plus a four-octave
  value-noise roughness layer.

The v4 fibres are worth a closer look. Each strand is a Gabor-style patch: a Gaussian
cross-profile bounds its width, a raised-cosine taper fades it to zero at both ends, and
fine parallel fibrils run along the fibre's angle (the carrier varies *across* the strand).
This is the same family of idea as Lagae et al.'s [Gabor noise](https://doi.org/10.1145/1531326.1531360),
though Deckle stamps a small, seeded handful of strands rather than doing sparse convolution.
Strand length is capped at 90% of the tile so a strand never overlaps itself across the wrap.

Both the fibre pass and the roughness pass share one rule: **they only darken.** The roughness
layer keeps just the non-positive half of its signed noise, scaled by `roughness · 0.35`. The
project's README gives the reason in physical terms — fibres absorb light, they don't emit it.
I'd stop there and not read more into it: the same README is explicit that a software overlay
doesn't change a glass panel's physical reflectivity.

Why v4 exists at all is a nice example of the compatibility constraint. The v3 fibre
bundles "render as clipped patches striped across the fiber", per the repository's `AGENTS.md`
guide, and the instruction is not to fix them in place — saved v3 papers must keep their
pixels. So v4 is a new engine that keeps the v3 recipe but draws proper strands.

## From field to pixels to one tile

The `[0, 1]` field becomes translucent speckle with a simple rule. Values below 0.5 are dark
speckle; above 0.5, light speckle:

```text
delta = field − 0.5
alpha = min(1, 2·|delta|) · (darkStrength | lightStrength) · grainVisibility
```

Pixels are written as premultiplied RGBA8, directly into the buffer Core Graphics owns,
rather than into a Swift array that gets copied. Then one composite step lays the paper's tint
wash under the grain, producing a single image that carries the whole texture. The
Matte-finish control only touches the tint part of that composite.

At 2× that tile is 512 × 512 × 4 bytes — exactly 1 MiB, the same as the 512 × 512 `Float`
field it came from.

## One tile for any display size

The overlay window uses the tile as a pattern colour:
`NSColor(patternImage:)` on a layer's background. Apple's documentation says the image is
tiled and not scaled
([`init(patternImage:)`](https://developer.apple.com/documentation/appkit/nscolor/init%28patternimage:%29)),
and Deckle's source comment says the Core Animation render server does the tiling from one
logical tile. The reason is recorded in the project's history. The commit that introduced it
says the earlier drawn view forced window-sized backing stores, about 115 MB of Core Animation
buffers on a Retina display, and that switching to a pattern colour took Core Animation dirty
memory from 115 MB to 0.5 MB and the physical footprint from 131 MB to 18 MB
([commit `75cea4c`](https://github.com/Kelvanic/deckle/commit/75cea4c)). Those are the
author's measurements from that commit message, on that machine and build; the point is the
shape of the win — cost independent of screen size.

The intensity slider never re-renders anything. It sets the overlay window's `alphaValue`.
That's why the tile bakes in "full design strength" and the slider is just opacity.

## Determinism is a compatibility boundary

Deckle's grain comes from `SplitMix64`, a small seeded generator in the family described by
Steele, Lea and Flood in [Fast splittable pseudorandom number generators](https://doi.org/10.1145/2660193.2660195).
Every preset stores a seed. Two rules fall out:

- **Never seed from `hashValue`.** Swift documents that hash values aren't guaranteed to be
  equal across executions and shouldn't be saved
  ([`hashValue`](https://developer.apple.com/documentation/swift/hashable/hashvalue)); `Hasher`
  is usually randomly seeded per run. A paper seeded from it would look different on every
  launch. `AGENTS.md` states the rule outright. For the legacy engine
  the seed is the original id's djb2 hash, stored explicitly, so importing a paper under a
  fresh id keeps its grain.
- **Pin the bytes.** The tests include SHA-256 hashes of raw pixel output for a version-less
  legacy paper and for a saved v3 paper. If a refactor changes a single byte, those tests
  fail. This is the same logic as a golden-file test, and it's the reason the renderer can
  keep evolving: old engines are frozen artefacts, new behaviour ships as a new engine
  version. (The pinned-output instinct is the same one I wrote about for
  [evals in CI](/blog/evals-as-ci), applied to pixels rather than model answers.)

Seeds also have to be *distinct*. The history records that three built-in papers once shared
the same seed and octave recipe and so rendered identical grain; the fix
([commit `dcfa518`](https://github.com/Kelvanic/deckle/commit/dcfa518)) gave every built-in
its own seed, and `testEveryBuiltInHasItsOwnSeed` now enforces it.

## Caches that know their budget

Rendering is deterministic, so results can be cached — but a 2× field, tile and composite are
1 MiB each. The renderer keeps small bounded LRU caches: two entries each for the field, grain
tile and composite (enough for a slider drag to reuse its work and for two displays at
different backing scales), and a larger one for the small finished library swatches. Cache
keys include every render-relevant input. For the fibre parameters they use exact `Float` bit
patterns, because decimal rounding would let a tiny change collide with a stale tile. Colour
and strength changes reuse the same field because they aren't part of its key.

The caches are deliberately main-thread-only, with no locking, and `AGENTS.md` says not to call
them concurrently without redesigning synchronization.

There's a memory lesson in the history too. Browsing the library used to leave one 1 MiB
field and tile per paper in cache — about 37 MB, according to a test comment — and the fix
added a diagnostic (`cachedByteCount`) and a test that holds cached bytes under 8 MiB after
opening the library. The same change removed hidden copy-on-write duplicates when an array was
passed to vDSP as both input and output, because, as the commit message puts it, freed
megabyte-sized malloc buffers stay in the process footprint
([commit `fdd7096`](https://github.com/Kelvanic/deckle/commit/fdd7096)).

## What this does and doesn't claim

The renderer produces a deterministic, seamless, low-memory grain. It doesn't produce a
medical benefit. The project's [research notes](https://github.com/Kelvanic/deckle/blob/v2.0.0/docs/reading-presets-research.md)
say the reading presets are appearance presets, not clinically validated treatments, and
report a narrow engineering measure: the luminance standard deviation of the rendered grain.
For Soft Wove that is 2.5566%, against 0.1652% for Book Cream, measured on production
tiles at 22% intensity. That says one paper has much less pattern variation than another. It
says nothing about eye strain, and the notes say so.

## Takeaways

- Specify the spectrum, not the pixels. Frequency-domain synthesis gives seamless, multi-scale
  grain, and periodicity does the tiling for you.
- Treat every renderer version as a persistence format. Pin its bytes in tests and add a new
  version rather than editing an old one.
- Make cost independent of the screen: one baked tile, one pattern fill, opacity for the
  slider.

The same discipline shows up outside the renderer. I collected the wider list of things that
bit this project — updater security, MenuBarExtra sizing, release toolchains — in
[lessons from shipping a native macOS app](/blog/lessons-shipping-native-macos-app-deckle).
If you want to see the output rather than read about it, Deckle is at
[kelvanic.com/products/deckle](https://kelvanic.com/products/deckle/), and the source is on
[GitHub](https://github.com/Kelvanic/deckle).
