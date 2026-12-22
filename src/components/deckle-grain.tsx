"use client";

import { useState } from "react";

// Same idea as the app: the texture is one fixed tile and the slider only
// changes its opacity. The overlay ignores the pointer, so links under it work.
// It fills the nearest positioned ancestor (.studio). 22% matches the screenshot.
export function DeckleGrain() {
  const [intensity, setIntensity] = useState(22);
  return (
    <>
      <div className="paper-grain" style={{ opacity: intensity / 100 }} aria-hidden />
      <div className="grain-control">
        <label htmlFor="grain-intensity">
          Paper intensity<output htmlFor="grain-intensity">{intensity}%</output>
        </label>
        <input
          id="grain-intensity"
          type="range"
          min={0}
          max={100}
          value={intensity}
          aria-describedby="grain-note"
          onChange={(event) => setIntensity(Number(event.target.value))}
        />
        <p id="grain-note">
          Try it on this section. This is a browser version; the app covers your whole screen.
        </p>
      </div>
    </>
  );
}
