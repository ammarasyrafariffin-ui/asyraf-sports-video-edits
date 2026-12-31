// Quick check before a full render: one still per graphic and per B-roll shot, with the safe zone drawn, in work/stills/.
// Usage: node scripts/stills.mjs
import {execSync} from "child_process";
import fs from "fs";
import {bundle} from "@remotion/bundler";
import {openBrowser, renderStill, selectComposition} from "@remotion/renderer";

const read = (f) => JSON.parse(fs.readFileSync(`public/${f}`));
const edit = read("edit.json");
const end = (id) => (edit.words.findLast((w) => w.i <= id) ?? edit.words[0]).end;
const seconds = [
  ...read("graphics.json").map((g) => (g.type === "logo" ? edit.duration + 1 : end(g.to) - 0.1)),
  ...read("broll-shots.json").map((b) => (b.from + b.frames / 2) / 30),
].sort((a, b) => a - b);

const found = execSync("find /opt/pw-browsers -type f -name chrome-headless-shell 2>/dev/null || true").toString().trim().split("\n")[0];
const browserExecutable = found || null;
const inputProps = {guides: true};
const serveUrl = await bundle({entryPoint: `${process.cwd()}/src/index.ts`});
const browser = await openBrowser("chrome", {browserExecutable});
const composition = await selectComposition({serveUrl, id: "Edit", inputProps, puppeteerInstance: browser, browserExecutable});
fs.rmSync("work/stills", {recursive: true, force: true});
fs.mkdirSync("work/stills", {recursive: true});
await Promise.all([0, 1, 2].map(async (k) => {
  for (let i = k; i < seconds.length; i += 3)
    await renderStill({composition, serveUrl, inputProps, frame: Math.round(seconds[i] * 30), scale: 0.3, output: `work/stills/${String(i).padStart(2, "0")}.png`, puppeteerInstance: browser, browserExecutable});
}));
await browser.close({silent: true});
execSync(`ffmpeg -y -v error -i work/stills/%02d.png -vf "tile=10x${Math.ceil(seconds.length / 10)}" -frames:v 1 work/stills.png`);
console.log(`${seconds.length} stills -> work/stills.png`);
