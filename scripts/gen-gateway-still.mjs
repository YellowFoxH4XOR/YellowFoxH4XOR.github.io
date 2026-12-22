#!/usr/bin/env node
// Renders src/lib/gateway-machine.ts to the still images shown before the live
// scene starts, under reduced motion, and without WebGL or JavaScript.
// Run after changing the machine: npm run generate:gateway-still
// Uses the same optional PLAYWRIGHT_PATH setup as design-check.mjs.
// --frames <folder> also writes a strip of moments for reviewing the motion.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { stripTypeScriptTypes } from "node:module";
import path from "node:path";
import sharp from "sharp";

const { chromium } = await import(process.env.PLAYWRIGHT_PATH ?? "playwright");
const framesAt = process.argv.indexOf("--frames");
const framesDir = framesAt > 0 ? process.argv[framesAt + 1] : null;
const origin = "http://still.local";
const machine = stripTypeScriptTypes(await readFile("src/lib/gateway-machine.ts", "utf8"));
const html = `<!doctype html><canvas></canvas><script type="importmap">${JSON.stringify({
  imports: { three: "/three/build/three.module.js", "three/": "/three/" },
})}</script>`;

const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  page.on("pageerror", (error) => { throw error; });
  await page.route(`${origin}/**`, async (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === "/") return route.fulfill({ contentType: "text/html", body: html });
    if (pathname === "/machine.js") return route.fulfill({ contentType: "text/javascript", body: machine });
    return route.fulfill({ contentType: "text/javascript", body: await readFile(path.join("node_modules", pathname)) });
  });
  await page.goto(origin);
  const shoot = async (width, height, ratio, placement, time) => {
    const data = await page.evaluate(async ([w, h, r, where, t]) => {
      const { createGatewayMachine, PLACEMENT, STILL_TIME } = await import("/machine.js");
      const canvas = document.createElement("canvas");
      const scene = createGatewayMachine(canvas);
      scene.resize(w, h, r, PLACEMENT[where]);
      scene.render(t ?? STILL_TIME);
      const url = canvas.toDataURL("image/png");
      scene.dispose();
      return url;
    }, [width, height, ratio, placement, time]);
    return Buffer.from(data.split(",")[1], "base64");
  };

  // Wider than any frame that shows them, so the belt always reaches the edge.
  for (const [name, width, height, placement] of [["wide", 1300, 816, "beside"], ["narrow", 640, 430, "centred"]]) {
    const image = await sharp(await shoot(width, height, 2, placement)).webp({ quality: 82, alphaQuality: 90 }).toBuffer();
    await writeFile(`public/images/gateway-${name}.webp`, image);
    console.log(`gateway-${name}.webp ${Math.round(image.length / 1024)} KB`);
  }
  if (framesDir) {
    await mkdir(framesDir, { recursive: true });
    const tiles = [];
    for (let i = 0; i < 8; i++) {
      const tile = await sharp(await shoot(430, 408, 1, "centred", 4 + i * 0.16)).flatten({ background: "#f8c20d" }).toBuffer();
      tiles.push({ input: tile, left: (i % 4) * 434, top: Math.floor(i / 4) * 412 });
    }
    await sharp({ create: { width: 1732, height: 820, channels: 3, background: "#777" } }).composite(tiles).png().toFile(path.join(framesDir, "strip.png"));
    await sharp(await shoot(860, 816, 1, "beside")).flatten({ background: "#f8c20d" }).png().toFile(path.join(framesDir, "still.png"));
  }
} finally {
  await browser.close();
}
