import "@fontsource/montserrat/800.css";
import "@fontsource/montserrat/900.css";
import type {CSSProperties, ReactNode} from "react";
import {AbsoluteFill, Easing, Freeze, Img, interpolate, OffthreadVideo, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig} from "remotion";

export type Word = {i: number; text: string; start: number; end: number};
// `from`, `to`, `at` and `strikeAt` are word numbers from the transcript, so graphics follow the speech if the cut changes.
export type Graphic = {
  type: "title" | "callout" | "stat" | "strike" | "list" | "swatch" | "logo";
  from: number;
  to: number;
  hold?: number;
  text?: string;
  sub?: string;
  strikeAt?: number;
  items?: {at: number; text: string}[];
  colors?: [string, string];
};
export type Shot = {from: number; frames: number; src: string};
export type EditProps = {
  edit: {duration: number; words: Word[]; cuts: number[]} | null;
  graphics: Graphic[];
  broll: Shot[];
  guides: boolean;
};

// Union of the TikTok and Instagram Reels interface areas on a 1080x1920 canvas (estimated, conservative).
// Everything with text stays inside this box; it is symmetric so centred text looks centred.
export const SAFE = {top: 250, bottom: 420, side: 130};
const WIDTH = 1080 - SAFE.side * 2;
// Asyraf Sports logo colours: orange #FF914D with white.
const ACCENT = "#FF914D";
const FONT = "Montserrat, sans-serif";
const SHADOW = "0 4px 0 rgba(0,0,0,.55), 0 0 26px rgba(0,0,0,.7)";
const clamp = {extrapolateLeft: "clamp", extrapolateRight: "clamp"} as const;

// Montserrat Black capitals average about 0.76em wide; used to size single lines so they never leave the safe box.
const fit = (text: string, max: number, em = 0.76) => Math.min(max, Math.floor(WIDTH / (text.length * em)));

const clean = (s: string) => s.replace(/[.,]+$/, "");

// One-line caption pages: up to 3 words / 15 characters, broken at punctuation and before words that open a new phrase.
const STARTERS = new Set(["so", "dan", "sebab", "tapi", "and", "paling", "lagi", "lagi-lagi", "color"]);
// Whisper capitalises the first word of each phrase; these are capitalised for being names instead.
const NAMES = /^(Ortuseight|Catalyst|Vision|V[36]|K-Leather|Kangaroo|Leather|RM[\d,]+|Asyraf|Sports|Jogosala|Volta|King|TikTok|MPFL|ACL|MCL|Pahang|Rangers|Filipe|Felipe|Souza|Forte|Nexus|Forte Nexus)$/;
const opensPhrase = (s: string) => STARTERS.has(clean(s).toLowerCase()) || (/^[A-Z]/.test(s) && !NAMES.test(clean(s)));
const paginate = (words: Word[]) => {
  const pages: Word[][] = [];
  for (const w of words) {
    const p = pages[pages.length - 1];
    const last = p?.[p.length - 1];
    const len = p ? p.reduce((n, x) => n + x.text.length + 1, 0) + w.text.length : 0;
    if (!p || p.length >= 3 || len > 15 || (/[.!?,]$/.test(last!.text) && !/^so,$/i.test(last!.text)) || opensPhrase(w.text)) pages.push([w]);
    else p.push(w);
  }
  return pages;
};

const Captions = ({words}: {words: Word[]}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const at = (w: Word) => Math.round(w.start * fps);
  const pages = paginate(words);
  const i = pages.findIndex((p, n) => frame >= at(p[0]) && frame < (pages[n + 1] ? at(pages[n + 1][0]) : Infinity));
  if (i < 0) return null;
  const page = pages[i];
  const size = fit(page.map((w) => clean(w.text)).join(" "), 92);
  return (
    <div style={{position: "absolute", left: SAFE.side, right: SAFE.side, bottom: SAFE.bottom, height: 120, display: "flex", justifyContent: "center", alignItems: "center", whiteSpace: "nowrap", columnGap: size * 0.28}}>
      {page.map((w, n) => {
        const pop = spring({frame: frame - at(w), fps, config: {damping: 13, stiffness: 240, mass: 0.5}});
        const active = frame >= at(w) && (n === page.length - 1 || frame < at(page[n + 1]));
        return (
          <span key={w.i} style={{fontFamily: FONT, fontWeight: 900, fontSize: size, lineHeight: 1, textTransform: "uppercase", color: active ? ACCENT : "white", WebkitTextStroke: "12px #141414", paintOrder: "stroke fill", textShadow: "0 6px 14px rgba(0,0,0,.5)", opacity: frame >= at(w) ? 1 : 0, transform: `translateY(${(1 - pop) * 26}px) scale(${0.75 + 0.25 * pop})`}}>
            {clean(w.text)}
          </span>
        );
      })}
    </div>
  );
};

const Sub = ({children, top}: {children: ReactNode; top?: number}) => (
  <div style={{fontWeight: 800, fontSize: 42, lineHeight: 1.1, color: "white", textShadow: SHADOW, marginTop: top ?? 0}}>{children}</div>
);

const Card = ({g, length, at}: {g: Graphic; length: number; at: (word: number) => number}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const enter = (delay = 0) => spring({frame: frame - delay, fps, config: {damping: 15, stiffness: 170}});
  const inn = enter();
  const out = interpolate(frame, [length - 7, length - 1], [1, 0], {...clamp, easing: Easing.in(Easing.cubic)});
  const wipe = interpolate(frame, [5, 20], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
  const text = g.text ?? "";
  const box: CSSProperties = {position: "absolute", top: SAFE.top, height: 230, left: SAFE.side, right: SAFE.side, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", whiteSpace: "nowrap", fontFamily: FONT, opacity: Math.min(1, inn) * out};

  if (g.type === "stat") {
    // Every number in the text counts up to its value.
    const shown = text.replace(/\d+/g, (d) => String(Math.round(Number(d) * wipe)));
    return (
      <div style={{...box, transform: `scale(${0.75 + 0.25 * inn})`}}>
        <div style={{fontWeight: 900, fontSize: 158, lineHeight: 1, color: ACCENT, textShadow: SHADOW, fontVariantNumeric: "tabular-nums"}}>{shown}</div>
        <Sub top={10}>{g.sub}</Sub>
      </div>
    );
  }
  if (g.type === "strike") {
    const s = interpolate(frame, [at(g.strikeAt!), at(g.strikeAt!) + 8], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
    return (
      <div style={{...box, transform: `scale(${0.8 + 0.2 * inn})`}}>
        <Sub>{g.sub}</Sub>
        <div style={{position: "relative", fontWeight: 900, fontSize: fit(text, 86, 0.68), lineHeight: 1.2, color: "white", textShadow: SHADOW}}>
          {text}
          <div style={{position: "absolute", left: 0, top: "48%", height: 12, borderRadius: 6, width: `${s * 100}%`, background: "#FF3B30"}} />
        </div>
      </div>
    );
  }
  if (g.type === "list")
    return (
      <div style={{...box, opacity: out, gap: 10}}>
        {g.items!.map((it) => {
          const e = enter(at(it.at));
          return (
            <div key={it.at} style={{display: "flex", alignItems: "center", gap: 18, background: "rgba(16,16,16,.82)", borderRadius: 34, padding: "9px 30px 9px 14px", opacity: Math.min(1, e), transform: `translateX(${(1 - e) * -90}px)`}}>
              <svg width={46} height={46} viewBox="0 0 46 46"><circle cx={23} cy={23} r={23} fill={ACCENT} /><path d="M13 24l7 7 14-15" fill="none" stroke="#141414" strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={34} strokeDashoffset={34 * (1 - Math.min(1, e))} /></svg>
              <div style={{fontWeight: 800, fontSize: 42, lineHeight: 1.1, color: "white"}}>{it.text}</div>
            </div>
          );
        })}
      </div>
    );
  if (g.type === "swatch")
    return (
      <div style={{...box, transform: `translateY(${(1 - inn) * -50}px)`}}>
        <Sub>{g.sub}</Sub>
        <div style={{display: "flex", alignItems: "center", gap: 28, marginTop: 14}}>
          <div style={{display: "flex"}}>
            {g.colors!.map((c, n) => <div key={c} style={{width: 92, height: 92, borderRadius: 46, background: c, border: "6px solid white", boxShadow: "0 6px 20px rgba(0,0,0,.45)", marginLeft: n ? -26 : 0, transform: `scale(${enter(4 + n * 4)})`}} />)}
          </div>
          <div style={{fontWeight: 900, fontSize: 76, lineHeight: 1, color: "white", textShadow: SHADOW}}>{text}</div>
        </div>
      </div>
    );
  if (g.type === "callout")
    return (
      <div style={{...box, transform: `translateX(${(1 - inn) * -120}px)`}}>
        <div style={{background: ACCENT, color: "#141414", fontWeight: 900, fontSize: fit(text, 58, 0.72), lineHeight: 1.15, padding: "16px 32px", borderRadius: 20}}>{text}</div>
        <Sub top={16}>{g.sub}</Sub>
      </div>
    );
  return (
    <div style={{...box, transform: `translateY(${(1 - inn) * -50}px)`}}>
      <Sub>{g.sub}</Sub>
      <div style={{fontWeight: 900, fontSize: fit(text, 96, 0.66), lineHeight: 1.15, color: "white", textShadow: SHADOW, marginTop: 6}}>{text}</div>
      <div style={{height: 12, width: 460 * wipe, background: ACCENT, borderRadius: 6, marginTop: 10}} />
    </div>
  );
};

// Full-screen product shot over the talking head: a quick settle on the cut, then a slow push.
const BRoll = ({src, frames}: {src: string; frames: number}) => {
  const frame = useCurrentFrame();
  const settle = interpolate(frame, [0, 7], [0.09, 0], {...clamp, easing: Easing.out(Easing.cubic)});
  const push = /\.jpg$/.test(src) ? 0.09 : 0.04;
  const style: CSSProperties = {width: "100%", height: "100%", objectFit: "cover", transform: `scale(${1 + settle + (push * frame) / Math.max(frames, 60)})`};
  return <AbsoluteFill style={{background: "black", overflow: "hidden"}}>{/\.jpg$/.test(src) ? <Img src={staticFile(src)} style={style} /> : <OffthreadVideo muted src={staticFile(src)} style={style} />}
      <AbsoluteFill style={{background: "linear-gradient(to bottom, rgba(0,0,0,.45) 0%, rgba(0,0,0,.4) 22%, rgba(0,0,0,0) 36%)"}} />
    </AbsoluteFill>;
};

// Ending: the shop logo appears on the first word of the "logo" entry in graphics.json (or at the end if there is none), then glides to the centre over the blurred last frame.
export const OUTRO_FRAMES = 48;
const EndLogo = ({hold}: {hold: number}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const inn = spring({frame, fps, config: {damping: 15, stiffness: 150}});
  const move = interpolate(frame, [hold, hold + 16], [0, 1], {...clamp, easing: Easing.inOut(Easing.cubic)});
  const wipe = interpolate(frame, [5, 20], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
  const width = 700 + (WIDTH - 700) * move;
  return (
    <div style={{position: "absolute", left: 0, right: 0, top: 365 + (960 - 365) * move, transform: `translateY(-50%) scale(${0.8 + 0.2 * inn})`, opacity: Math.min(1, inn), display: "flex", flexDirection: "column", alignItems: "center", fontFamily: FONT}}>
      <Sub>Boleh dapatkan dekat</Sub>
      <Img src={staticFile("logo.png")} style={{width, marginTop: 22, filter: "drop-shadow(0 4px 2px rgba(0,0,0,.55)) drop-shadow(0 0 18px rgba(0,0,0,.6))"}} />
      <div style={{height: 10, width: width * 0.6 * wipe, background: ACCENT, borderRadius: 5, marginTop: 24}} />
    </div>
  );
};

export const Edit = ({edit, graphics, broll, guides}: EditProps) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  if (!edit) return null;
  const first = (id: number) => edit.words.find((w) => w.i >= id) ?? edit.words[edit.words.length - 1];
  const last = (id: number) => [...edit.words].reverse().find((w) => w.i <= id) ?? edit.words[0];
  // Alternate the framing at each cut so jump cuts read as intentional, with a slow push inside each piece.
  const n = Math.max(0, edit.cuts.filter((c) => Math.round(c * fps) <= frame).length - 1);
  const since = frame - Math.round(edit.cuts[n] * fps);
  const mainFrames = durationInFrames - OUTRO_FRAMES;
  const logo = graphics.find((g) => g.type === "logo");
  const logoAt = logo ? Math.round(first(logo.from).start * fps) : mainFrames;
  const fade = interpolate(frame, [mainFrames, mainFrames + 14], [0, 1], clamp);
  const zoom = (n % 2 ? 1.09 : 1) + Math.min(0.03, since * 0.00025);
  return (
    <AbsoluteFill style={{background: "black"}}>
      <AbsoluteFill style={{transform: `scale(${zoom})`, transformOrigin: "50% 55%"}}>
        <Sequence durationInFrames={mainFrames}>
          <OffthreadVideo src={staticFile("cut.mp4")} style={{width: "100%", height: "100%", objectFit: "cover"}} />
        </Sequence>
        <Sequence from={mainFrames}>
          <Freeze frame={0}>
            <OffthreadVideo muted startFrom={mainFrames - 1} src={staticFile("cut.mp4")} style={{width: "100%", height: "100%", objectFit: "cover", filter: `blur(${18 * fade}px) brightness(${1 - 0.6 * fade})`}} />
          </Freeze>
        </Sequence>
      </AbsoluteFill>
      {broll.map((b) => (
        <Sequence key={b.src} from={b.from} durationInFrames={b.frames}>
          <BRoll src={b.src} frames={b.frames} />
        </Sequence>
      ))}
      <AbsoluteFill style={{background: "linear-gradient(to bottom, rgba(0,0,0,.5) 0%, rgba(0,0,0,.3) 20%, rgba(0,0,0,0) 30%)"}} />
      {graphics.filter((g) => g.type !== "logo").map((g, i) => {
        const a = Math.round(first(g.from).start * fps);
        const b = Math.min(mainFrames, Math.round((last(g.to).end + (g.hold ?? 0.15)) * fps));
        const length = Math.max(1, b - a);
        return (
          <Sequence key={i} from={a} durationInFrames={length}>
            <Card g={g} length={length} at={(id) => Math.round(first(id).start * fps) - a} />
          </Sequence>
        );
      })}
      <Sequence durationInFrames={mainFrames}>
        <Captions words={edit.words} />
      </Sequence>
      <Sequence from={logoAt}>
        <EndLogo hold={mainFrames - logoAt} />
      </Sequence>
      <div style={{position: "absolute", left: 0, top: 0, height: 10, width: `${(100 * (frame + 1)) / durationInFrames}%`, background: ACCENT}} />
      {guides && <div style={{position: "absolute", top: SAFE.top, bottom: SAFE.bottom, left: SAFE.side, right: SAFE.side, border: "4px dashed cyan"}} />}
    </AbsoluteFill>
  );
};
