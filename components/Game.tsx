"use client";
import { useEffect, useReducer, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleDot,
  CircleHelp,
  CircleStar,
  Club,
  Diamond,
  Feather,
  Flower2,
  Hand,
  Joystick,
  LoaderCircle,
  Mail,
  Megaphone,
  Menu,
  Navigation,
  Play,
  RotateCcw,
  Spade,
  Sparkle,
  Utensils,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { Letter } from "./Letter";
import {
  goal,
  cleanItems,
  catchId,
  locations,
  prizes,
  route,
  things,
  type Story,
  type Controls,
  type Phase,
  type Quality,
} from "@/game/course";
import { Effects } from "@/game/sound";
type Engine = NonNullable<
  Awaited<ReturnType<typeof import("@/game/engine").start>>
>;
const icons = [Joystick, CircleDot, CircleStar];
const seats = [Sparkle, Diamond, Club, Flower2, Crescent, Spade];
const pictures = ["garage", "market", "wheel", "arcade"];
const keys = [
  [["W", "A", "S", "D"], "Setir"],
  [["H"], "Klakson"],
  [["R"], "Kembali ke jalan"],
] as const;
const controls = [
  "Cari tuas merah",
  "Cari tombol kuning",
  "Cari koin terakhir",
  "Parkir di arcade",
];
const clues = [
  "Cari bebek yang antenanya terlalu niat.",
  "Klakson sekali buat manggil penjaga.",
  "Hentikan kursi bergambar bulan sabit.",
];
const ducks = [
  ["Sendok", Utensils],
  ["Tuas merah", Joystick],
  ["Bulu", Feather],
] as const;
export default function Game({ story }: { story: Story }) {
  const [, redraw] = useReducer((x) => x + 1, 0);
  const [light, setLight] = useState(false),
    [ready, setReady] = useState(false),
    [sound, setSound] = useState(false),
    [help, setHelp] = useState(false),
    [msg, setMsg] = useState(""),
    [progress] = useState(() => {
      try {
        return !!localStorage.getItem("planet-piko.2." + story.progress);
      } catch {
        return false;
      }
    });
  const [answered, setAnswered] = useState(story.alreadyReplied),
    [ending, setEnding] = useState(""),
    [short, setShort] = useState(false);
  const [replied, respond] = useState(false),
    [stopped, stop] = useState(false),
    [tip, setTip] = useState(false),
    [assist, setAssist] = useState(false),
    [fails, fail] = useState(0);
  const [photos, setPhotos] = useState<Record<number, string>>({}),
    [flash, setFlash] = useState("");

  const canvas = useRef<HTMLCanvasElement>(null),
    arrow = useRef<HTMLDivElement>(null),
    engine = useRef<Engine | null>(null),
    timer = useRef(0),
    snapTimer = useRef(0);
  // The engine owns continuous inputs. React redraws only on phase changes.
  const [game] = useState(() => {
    const fx = new Effects();
    const controls: Controls = {
      throttle: 0,
      turn: 0,
      autoGas: false,
      keys: new Set(),
      pause: false,
      zone: -1,
      phase: "intro",
      items: [],
      focus: 0,
      stage: 0,
      x: 0,
      z: 0,
      drop: 0,
      winner: -1,

      horn: 0,
      quality: "auto",
      reduce: false,
      checkpoint: 0,
      point() {},
      notice(message) {
        setMsg(message);
        clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setMsg(""), 3200);
      },
    };
    return {
      controls,
      fx,
      update: (values: Partial<Controls>) => Object.assign(controls, values),
      volume: (v: number) => {
        fx.volume = v;
      },
    };
  });
  const { controls: s, fx, update } = game;
  const { phase, zone, items } = s;
  const key = "planet-piko.2." + story.progress;
  const target = goal(items);
  const finding = phase === "find",
    driving = phase === "drive",
    claw = phase === "claw",
    intro = phase === "intro";
  function save() {
    try {
      localStorage.setItem(
        key,
        JSON.stringify({
          items: s.items,
          checkpoint: s.checkpoint,
          prize: s.phase === "prize",
        }),
      );
    } catch {}
  }
  function release() {
    s.keys.clear();
    update({ turn: 0, throttle: 0 });
  }
  function go(p: Phase) {
    release();
    update({ phase: p, pause: false });
    setHelp(false);
    stop(false);
    respond(false);
    setTip(false);
    setAssist(false);
    fail(0);
    setMsg("");
    redraw();
  }
  function begin(resume = false) {
    fx.play("clack");
    let keepPrize = false;
    update({
      items: [],
      checkpoint: 0,
      zone: -1,
      horn: 0,
      winner: -1,
      drop: 0,
    });
    if (resume) {
      try {
        const last = JSON.parse(localStorage.getItem(key) || "{}");
        update({
          items: cleanItems(last.items),
          checkpoint:
            Number.isInteger(last.checkpoint) && route[last.checkpoint]
              ? last.checkpoint
              : 0,
        });
        keepPrize = last.prize && s.items.length === 3;
      } catch {}
    } else setPhotos({});
    if (keepPrize) update({ zone: 3 });
    engine.current?.park(-1);
    go(keepPrize ? "prize" : "drive");
    save();
    if (!keepPrize)
      s.notice(
        resume
          ? "Yuk, lanjut lagi!"
          : "Waduh! Tiga bagian mesin jatuh di jalan. Bantu cari, yuk!",
      );
  }
  function pause(value: boolean) {
    if (s.drop && claw) return;
    release();
    update({ pause: value });
    setHelp(value);
    if (value) fx.engine(-1, false);
  }
  function letter(quick: boolean) {
    setShort(quick);
    go("letter");
    fx.play("paper");
    fx.engine(-1, false);
  }
  function collect() {
    const i = s.zone;
    if (i < 0 || i > 2 || s.items.includes(i)) return;
    const src = light ? "" : engine.current?.snap();
    if (src) {
      setPhotos((o) => ({ ...o, [i]: src }));
      setFlash(src);
      clearTimeout(snapTimer.current);
      snapTimer.current = window.setTimeout(() => setFlash(""), 1300);
    }
    fx.play("coin");
    update({ items: [...s.items, i], zone: -1 });
    go("drive");
    save();
    s.notice(
      s.items.length === 3
        ? "Lengkap! Yuk, nyalakan mesin capit."
        : things[i] + " ketemu! Lanjut ke " + locations[goal(s.items)] + ".",
    );
  }
  function enter(i: number) {
    if (i < 0 || s.items.includes(i)) return;
    if (i === 3 && s.items.length < 3) {
      s.notice("Masih perlu " + things[goal(s.items)].toLowerCase() + ".");
      return;
    }
    update({
      zone: i,
      focus: i === 2 ? 0 : -1,
      stage: 0,
      x: 0,
      z: 0,
      winner: -1,
      drop: 0,
    });
    fx.play("clack");
    go(i === 3 ? "claw" : "find");
    if (i === 3) fx.play("coin");
  }
  function horn() {
    fx.play("horn");
    if (s.zone === 1 && s.phase === "find") {
      respond(true);
      window.setTimeout(() => fx.play("reply"), 430);
    } else {
      update({ horn: s.horn + 1 });
      if (s.horn === 3) s.notice("Piko pasang kacamata hitam!");
    }
  }
  function miss(t: string) {
    fx.play("clack");
    fail((v) => v + 1);
    s.notice(t);
  }
  function solve(i: number) {
    if (i < 0 && (s.zone === 0 || replied)) {
      s.notice("Pilih salah satu dulu, ya.");
      return;
    }
    if (s.zone === 0) {
      if (i === 1) collect();
      else miss(i === 0 ? "Itu sendok, Bos." : "Itu bulu, bikin geli!");
    } else if (s.zone === 1) {
      if (!replied) horn();
      else if (i === 2) collect();
      else miss("Dengar lagi. Yang paling kanan!");
    } else if (s.zone === 2) {
      if (!stopped) {
        stop(true);
        fx.play("clack");
      } else if (s.focus === 4) collect();
      else {
        fx.play("click");
        update({ focus: (s.focus + 1) % 6 });
        redraw();
      }
    }
  }
  function nudge(k: number) {
    if (s.drop) return;
    const axis = s.stage === 0 ? "x" : "z";
    update({ [axis]: Math.max(-1.08, Math.min(1.08, s[axis] + k * 0.18)) });
    fx.play("servo");
    redraw();
  }
  function tryClaw() {
    if (s.drop) return;
    if (s.stage === 0) {
      update({ stage: 1 });
      fx.play("clack");
      redraw();
      return;
    }
    const winner = catchId(s.x, s.z);
    update({ winner, drop: 0.001 });
    fx.play("servo");
    redraw();
    let since = 0;
    let last = 0;
    const run = (t: number) => {
      if (s.phase !== "claw") return;
      if (!since) since = t;
      update({
        drop: Math.max(
          0.001,
          Math.min(1, (t - since) / (s.reduce ? 610 : 2960)),
        ),
      });
      if (winner >= 0 && s.drop >= 0.7 && last < 0.7) s.notice("1 hadiah…");
      if (winner >= 0 && s.drop >= 0.87 && last < 0.87) s.notice("3 hadiah?!");
      if (s.drop >= 0.42 && last < 0.42) fx.play("clack");
      if (s.drop > 0.74 && last <= 0.74 && winner >= 0) fx.play("coin");
      last = s.drop;
      if (s.drop < 1) requestAnimationFrame(run);
      else if (winner === -1) {
        update({ drop: 0, stage: 0 });
        miss("Mesinnya lupa ngitung. Coba lagi!");
        redraw();
      } else {
        go("prize");
        save();
        fx.play("paper");
      }
    };
    requestAnimationFrame(run);
  }
  function action() {
    if (s.phase === "drive") {
      if (s.zone >= 0) enter(s.zone);
    } else if (finding) solve(s.focus);
    else if (claw) tryClaw();
  }
  function helpMe() {
    pause(false);
    if (driving) {
      if (light) enter(target);
      else {
        engine.current?.park(target, true);
        update({ zone: target });
        redraw();
      }
    } else if (finding) {
      if (zone === 2) {
        update({ focus: 4 });
        stop(true);
        redraw();
      } else if (zone === 1) {
        horn();
        update({ focus: 2 });
        redraw();
      } else {
        update({ focus: 1 });
        s.notice("Bebek tengah membawa tuas.");
        redraw();
      }
    } else if (claw) {
      update({ x: prizes[1][0], z: prizes[1][1], stage: 1 });
      redraw();
    }
  }
  useEffect(() => {
    let mounted = true;
    update({
      reduce: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    });
    try {
      update({
        quality: (localStorage.getItem("piko.quality") || "auto") as Quality,
      });
    } catch {}
    const el = canvas.current;
    function fallback() {
      if (mounted) {
        setLight(true);
        setReady(true);
      }
    }
    if (el && !light) {
      el.addEventListener("webglcontextlost", fallback);
      import("@/game/engine")
        .then(async (m) => {
          if (!mounted || !arrow.current) return;
          const inst = await m.start(el, arrow.current, s, story, fx);
          if (!mounted) {
            inst?.dispose();
            return;
          }
          engine.current = inst || null;
          setReady(true);
        })
        .catch((e) => {
          console.error("Renderer", e);
          fallback();
        });
    } else queueMicrotask(fallback);
    function hide() {
      release();
      if (document.hidden) {
        if (s.phase !== "intro") save();
        void fx.ctx?.suspend();
      } else if (fx.active) void fx.ctx?.resume();
    }
    const saveTimer = window.setInterval(() => {
      if (s.phase === "drive") save();
    }, 3500);
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("blur", release);
    return () => {
      mounted = false;
      engine.current?.dispose();
      engine.current = null;
      el?.removeEventListener("webglcontextlost", fallback);
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("blur", release);
      clearInterval(saveTimer);
    };
    // The renderer owns a single mutable simulation for this invitation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [light]);
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      clearTimeout(snapTimer.current);
      fx.dispose();
    },
    [fx],
  );
  useEffect(() => {
    if (help || !["drive", "find", "claw"].includes(phase)) return;
    const a = window.setTimeout(() => setTip(true), 15000),
      b = window.setTimeout(() => setAssist(true), 30000);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [phase, help, zone]);
  useEffect(() => {
    if (!finding || zone !== 2 || stopped || help) return;
    const id = window.setInterval(
      () => {
        update({ focus: (s.focus + 1) % 6 });
        redraw();
      },
      s.reduce ? 1600 : 690,
    );
    return () => clearInterval(id);
  }, [finding, zone, stopped, help, s, update]);
  useEffect(() => {
    update({
      point: (i) => {
        if (i === -1 && s.phase === "intro" && !s.pause) begin(progress);
        else redraw();
      },
    });
    function keydown(e: KeyboardEvent) {
      const k = e.key.toLowerCase();
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      )
        return;
      if (k === "escape") {
        if (!["letter", "end", "prize"].includes(s.phase)) pause(!help);
        return;
      }
      if (help || intro || e.altKey || e.metaKey || e.ctrlKey) return;
      if (k.startsWith("arrow")) e.preventDefault();
      if (k === "enter" && e.target instanceof HTMLButtonElement) return;
      s.keys.add(k);
      if (e.repeat && !claw) return;
      if ((k === "enter" || k === "e") && !e.repeat) {
        e.preventDefault();
        action();
      }
      if (k === "h" && (driving || finding)) horn();
      if (k === "r" && driving) engine.current?.park(-1);
      if (claw && k.startsWith("arrow"))
        nudge(k === "arrowleft" || k === "arrowup" ? -1 : 1);
      if (finding && zone !== 2 && k.startsWith("arrow")) {
        const back = k === "arrowleft" || k === "arrowup";
        update({
          focus: s.focus < 0 ? (back ? 2 : 0) : (s.focus + (back ? 2 : 1)) % 3,
        });
        redraw();
      }
    }
    function keyup(e: KeyboardEvent) {
      s.keys.delete(e.key.toLowerCase());
    }
    window.addEventListener("keydown", keydown);
    window.addEventListener("keyup", keyup);
    return () => {
      window.removeEventListener("keydown", keydown);
      window.removeEventListener("keyup", keyup);
    };
  });
  useEffect(() => {
    document
      .querySelector<HTMLElement>("[data-focus]")
      ?.focus({ preventScroll: true });
  }, [phase, help]);
  function steer(e: React.PointerEvent<HTMLButtonElement>) {
    const b = e.currentTarget,
      r = b.getBoundingClientRect();
    if (e.type === "pointerdown") b.setPointerCapture(e.pointerId);
    if (!b.hasPointerCapture(e.pointerId)) return;
    update({
      turn: Math.min(1, Math.max(-1, (e.clientX - r.left - r.width / 2) / 34)),
    });
    b.style.setProperty("--turn", s.turn * 26 + "px");
  }
  function pedal(amount: number) {
    return {
      onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        update({ throttle: amount });
      },
      onLostPointerCapture: () => {
        update({ throttle: 0 });
      },
    };
  }
  const dragStart = useRef<number | null>(null);
  function rail(e: React.PointerEvent<HTMLDivElement>) {
    if (!claw || s.drop) return;
    const axis = s.stage === 0 ? e.clientX : e.clientY;
    if (e.type === "pointerdown") {
      e.currentTarget.setPointerCapture(e.pointerId);
      dragStart.current = axis;
    }
    if (
      dragStart.current === null ||
      !e.currentTarget.hasPointerCapture(e.pointerId)
    )
      return;
    if (Math.abs(axis - dragStart.current) > 12) {
      nudge(Math.sign(axis - dragStart.current));
      dragStart.current = axis;
    }
  }
  const arrowKeys =
    s.stage === 0 ? [ArrowLeft, ArrowRight] : [ArrowUp, ArrowDown];
  const above = s.x < -0.4 ? 0 : s.x > 0.4 ? 2 : 1;
  const active = driving || finding || claw;
  return (
    <main
      className={
        "sky is-" + phase + (light ? " light" : "") + (s.reduce ? " calm" : "")
      }
    >
      {!light && <canvas ref={canvas} aria-label="Planet Piko 3D" />}
      <div ref={arrow} hidden className="guide" aria-hidden="true">
        <Navigation size={34} fill="#ffc93c" strokeWidth={2.2} />
      </div>
      {(intro || active) && !help && (
        <nav className="tools" aria-label="Menu">
          <button
            className="round"
            aria-label={sound ? "Matikan suara" : "Aktifkan suara"}
            onClick={() => {
              fx.enable(!sound);
              setSound(!sound);
              if (!sound) fx.play("click");
            }}
          >
            {sound ? <Volume2 /> : <VolumeX />}
          </button>
          <button
            className="round"
            aria-label="Panduan dan pengaturan"
            onClick={() => pause(true)}
          >
            {intro ? <CircleHelp /> : <Menu />}
          </button>
        </nav>
      )}
      {intro && (
        <>
          <div className="brand">
            <h1 className="wordmark">
              <span>Planet</span> <b>Piko</b>
              <Sparkle aria-hidden fill="currentColor" />
              <Sparkle aria-hidden fill="currentColor" />
            </h1>
            <p className="ticket">Satu Koin Lagi</p>
            <div className="begin">
              <button
                className="primary start"
                disabled={!ready}
                onClick={() => begin(progress)}
              >
                {ready ? (
                  <Play size={24} fill="currentColor" />
                ) : (
                  <LoaderCircle size={24} className="spin" />
                )}
                {ready
                  ? progress
                    ? "Lanjut main"
                    : "Mulai main"
                  : "Menyiapkan…"}
              </button>
              {progress && (
                <button
                  className="sub"
                  disabled={!ready}
                  onClick={() => begin(false)}
                >
                  Mulai lagi
                </button>
              )}
            </div>
          </div>
          {light && (
            <img
              alt="Piko mengendarai mobil kuning"
              className="poster"
              src="/piko.webp"
            />
          )}
          {ready && (
            <div className="hint">
              {light ? (
                "Mode ringan"
              ) : (
                <>
                  <Hand size={18} /> Geser untuk memutar planet
                </>
              )}
            </div>
          )}
        </>
      )}
      {driving && (
        <>
          <div className="sign task" aria-live="polite">
            <b>{controls[target]}</b>
            <div className="slots" aria-hidden="true">
              {icons.map((Icon, i) => (
                <span
                  key={i}
                  className={
                    items.includes(i) ? "found" : i === target ? "next" : ""
                  }
                  title={things[i]}
                >
                  <Icon size={19} />
                  {items.includes(i) && <Check size={12} strokeWidth={4} />}
                </span>
              ))}
            </div>
            <span className="sr-only">
              {items.length} dari 3 barang sudah ketemu
            </span>
          </div>
          {light ? (
            <section className="map">
              <h2>Pilih tujuan</h2>
              {locations.map((name, i) => (
                <button
                  key={i}
                  className={i === target ? "next" : ""}
                  disabled={items.includes(i)}
                  onClick={() => enter(i)}
                >
                  <img src={"/" + pictures[i] + ".webp"} alt="" />
                  {name}
                  {items.includes(i) && (
                    <Check aria-label="sudah selesai" strokeWidth={4} />
                  )}
                </button>
              ))}
            </section>
          ) : (
            <>
              <div className="drivebar">
                <button
                  className="stick"
                  aria-label="Setir"
                  onPointerMove={steer}
                  onPointerDown={steer}
                  onLostPointerCapture={(e) => {
                    update({ turn: 0 });
                    e.currentTarget.style.removeProperty("--turn");
                  }}
                >
                  <ChevronLeft />
                  <i />
                  <ChevronRight />
                </button>
                <div>
                  <button className="round" aria-label="Klakson" onClick={horn}>
                    <Megaphone />
                  </button>
                  <button
                    className="round"
                    {...pedal(-1)}
                    aria-label="Rem atau mundur"
                  >
                    <ArrowDown />
                  </button>
                  <button className="round gas" {...pedal(1)} aria-label="Gas">
                    <ArrowUp />
                  </button>
                </div>
              </div>
              <div className="keys">
                {keys.map(([caps, name]) => (
                  <span key={name}>
                    <Caps list={caps} /> {name}
                  </span>
                ))}
              </div>
              {zone >= 0 ? (
                <button className="primary objective" onClick={action}>
                  <span>
                    {zone === 3 ? "Main mesin capit" : locations[zone]}
                  </span>
                  <ChevronRight strokeWidth={3} />
                </button>
              ) : assist ? (
                <button className="sub objective" onClick={helpMe}>
                  Antar ke lokasi
                </button>
              ) : null}
            </>
          )}
          {flash && (
            <img className="snapshot" alt="Foto kenangan" src={flash} />
          )}
        </>
      )}
      {finding && (
        <>
          {light && (
            <img
              className="backdrop"
              src={"/" + pictures[zone] + ".webp"}
              alt=""
            />
          )}
          <section className={"control kiosk z" + zone}>
            <div className="awning" aria-hidden="true" />
            <h2>{locations[zone]}</h2>
            <p role={zone === 1 ? "status" : undefined}>
              {zone === 1 && replied
                ? "Kios kanan berkedip dua kali!"
                : clues[zone]}
            </p>
            {zone === 0 && (
              <div className="choices">
                {ducks.map(([name, Icon], i) => (
                  <button
                    key={name}
                    className={i === s.focus ? "selected" : ""}
                    onClick={() => solve(i)}
                  >
                    <Icon aria-hidden />
                    {name}
                  </button>
                ))}
              </div>
            )}
            {zone === 1 &&
              (replied ? (
                <div className="choices">
                  {["Kiri", "Tengah", "Kanan"].map((name, i) => (
                    <button
                      key={i}
                      className={i === s.focus ? "selected" : ""}
                      onClick={() => solve(i)}
                    >
                      <b aria-hidden="true">{"ABC"[i]}</b>
                      {name}
                    </button>
                  ))}
                </div>
              ) : (
                <button onClick={horn} className="primary">
                  <Megaphone size={21} /> Bunyikan klakson
                </button>
              ))}
            {zone === 2 && (
              <>
                <div className="seats" aria-hidden="true">
                  {seats.map((Icon, i) => (
                    <span className={i === s.focus ? "selected" : ""} key={i}>
                      <Icon size={22} fill="currentColor" />
                    </span>
                  ))}
                </div>
                <button className="primary" onClick={action}>
                  {!stopped
                    ? "Berhenti"
                    : s.focus === 4
                      ? "Ambil koin"
                      : "Geser satu kursi"}
                </button>
              </>
            )}
            <div className="exits">
              <button className="textLink" onClick={() => go("drive")}>
                Kembali ke mobil
              </button>
              {(tip || fails >= 2) && (
                <button className="textLink" onClick={helpMe}>
                  Piko, bantuin
                </button>
              )}
            </div>
          </section>
        </>
      )}
      {claw && (
        <>
          <h2 className="sign question">
            Menurut kamu, apa yang paling aku suka dari kamu?
          </h2>
          {light && (
            <div className="field" aria-hidden="true">
              {prizes.map(([x, z], i) => (
                <Bear
                  key={i}
                  color={["#f7bd2d", "#2fb7a9", "#f0708c"][i]}
                  style={{ left: 50 + x * 39 + "%", top: 50 + z * 37 + "%" }}
                />
              ))}
              <i
                style={{ left: 50 + s.x * 39 + "%", top: 50 + s.z * 37 + "%" }}
              />
            </div>
          )}
          <div
            className="rail"
            aria-hidden
            onPointerDown={rail}
            onPointerMove={rail}
            onLostPointerCapture={() => (dragStart.current = null)}
          />
          <section className="control clawPanel">
            <p>
              {s.drop
                ? "Tunggu sebentar…"
                : s.stage === 0
                  ? "Geser capit ke kiri atau kanan"
                  : "Sekarang atur maju dan mundur"}
            </p>
            <ol className="aim" aria-hidden="true">
              {story.prizeLabels.map((name, i) => (
                <li key={i} className={i === above ? "selected" : ""}>
                  {name}
                </li>
              ))}
            </ol>
            <span className="sr-only" aria-live="polite">
              Capit di atas {story.prizeLabels[above]}
            </span>
            <div className="levers">
              {arrowKeys.map((I, i) => (
                <button
                  key={i}
                  className="sub"
                  disabled={!!s.drop}
                  aria-label={
                    s.stage === 0
                      ? ["Geser kiri", "Geser kanan"][i]
                      : ["Dorong ke belakang", "Tarik ke depan"][i]
                  }
                  onClick={() => nudge(i ? 1 : -1)}
                >
                  <I strokeWidth={3} />
                </button>
              ))}
              <button className="primary" disabled={!!s.drop} onClick={action}>
                {s.stage ? "Capit!" : "Kunci posisi"}
              </button>
            </div>
            {!s.drop && (s.stage === 1 || fails >= 2 || assist) && (
              <div className="exits">
                {s.stage === 1 && (
                  <button
                    className="textLink"
                    onClick={() => {
                      update({ stage: 0 });
                      redraw();
                    }}
                  >
                    Geser lagi
                  </button>
                )}
                {(fails >= 2 || assist) && (
                  <button className="textLink" onClick={helpMe}>
                    Bidik otomatis
                  </button>
                )}
              </div>
            )}
          </section>
        </>
      )}
      {phase === "prize" && (
        <div className="overlay">
          <section className="panel prize">
            <h1 tabIndex={-1} data-focus>
              Semuanya!
            </h1>
            <p>“Oh. Pantes nggak bisa milih satu.”</p>
            <div className="prints">
              {items.map((i) => (
                <img
                  key={i}
                  className={photos[i] ? "" : "drawn"}
                  src={photos[i] || "/" + pictures[i] + ".webp"}
                  alt={locations[i]}
                />
              ))}
              <span>
                <Camera size={30} />
              </span>
            </div>
            <p>Kalau kamu mau, yang ini kita isi berdua.</p>
            <button className="primary" onClick={() => letter(false)}>
              <Mail size={22} /> Buka amplop
            </button>
          </section>
        </div>
      )}
      {phase === "letter" && (
        <div className="overlay" tabIndex={-1} data-focus>
          <Letter
            story={story}
            done={answered}
            short={short}
            finish={(text, sent) => {
              setEnding(text);
              if (sent) setAnswered(true);
              go("end");
            }}
          />
        </div>
      )}
      {phase === "end" && (
        <div className="overlay">
          <section className="panel ending">
            <img src="/piko.webp" alt="" />
            <h1 tabIndex={-1} data-focus>
              Makasih sudah main!
            </h1>
            <p>{ending}</p>
            <div className="pair">
              <button className="sub" onClick={() => letter(short)}>
                Baca ulang
              </button>
              <button className="primary" onClick={() => begin(false)}>
                Main lagi
              </button>
            </div>
          </section>
        </div>
      )}
      {msg && active && !help && (
        <div role="status" className="toast">
          <img src="/face.webp" alt="" />
          {msg}
        </div>
      )}
      {help && (
        <div className="overlay">
          <section
            className="panel manual"
            role="dialog"
            aria-modal="true"
            aria-labelledby="manual"
          >
            <button
              data-focus
              className="round close"
              onClick={() => pause(false)}
              aria-label="Tutup"
            >
              <X />
            </button>
            <h2 id="manual">Panduan main</h2>
            <p>
              Cari tiga barang di planet kecil ini, lalu mainkan mesin capit di
              ujung jalan.
            </p>
            <div className="columns">
              <div>
                <h3>Cara menyetir</h3>
                <ul className="forKeys">
                  {[...keys, [["E"], "Masuk atau ambil"] as const].map(
                    ([caps, name]) => (
                      <li key={name}>
                        {name} <Caps list={caps} />
                      </li>
                    ),
                  )}
                </ul>
                <ul className="forTouch">
                  <li>
                    Tahan untuk gas <ArrowUp />
                  </li>
                  <li>
                    Tahan untuk rem atau mundur <ArrowDown />
                  </li>
                  <li>
                    Klakson <Megaphone />
                  </li>
                  <li>Geser tuas di kiri layar untuk belok.</li>
                </ul>
              </div>
              <div>
                <h3>Pengaturan</h3>
                <label>
                  Grafis
                  <select
                    value={light ? "lite" : s.quality}
                    onChange={(e) => {
                      const v = e.target.value;
                      setLight(v === "lite");
                      if (v !== "lite") {
                        update({ quality: v as Quality });
                        try {
                          localStorage.setItem("piko.quality", v);
                        } catch {}
                      }
                      redraw();
                    }}
                  >
                    <option value="auto">Otomatis</option>
                    <option value="low">Hemat 3D</option>
                    <option value="high">Tinggi</option>
                    <option value="lite">Mode ringan</option>
                  </select>
                </label>
                <label>
                  Volume efek
                  <input
                    aria-label="Volume efek"
                    type="range"
                    min="0"
                    max="100"
                    defaultValue={fx.volume * 100}
                    onChange={(e) => {
                      game.volume(Number(e.target.value) / 100);
                      fx.enable(sound);
                    }}
                  />
                </label>
                <label>
                  Gas otomatis pelan
                  <input
                    type="checkbox"
                    role="switch"
                    checked={s.autoGas}
                    onChange={(e) => {
                      update({ autoGas: e.target.checked });
                      redraw();
                    }}
                  />
                </label>
                <label>
                  Kurangi gerakan
                  <input
                    type="checkbox"
                    role="switch"
                    checked={s.reduce}
                    onChange={(e) => {
                      update({ reduce: e.target.checked });
                      redraw();
                    }}
                  />
                </label>
              </div>
            </div>
            {active && (
              <div className="pair">
                {driving && !light && (
                  <button
                    className="sub"
                    onClick={() => {
                      engine.current?.park(-1);
                      pause(false);
                    }}
                  >
                    <RotateCcw size={18} /> Kembali ke jalan
                  </button>
                )}
                <button className="primary" onClick={helpMe}>
                  {driving
                    ? "Antar ke lokasi"
                    : finding
                      ? "Piko, bantuin"
                      : "Bidik otomatis"}
                </button>
              </div>
            )}
            <button className="textLink" onClick={() => letter(true)}>
              <Mail size={18} /> Langsung baca surat
            </button>
          </section>
        </div>
      )}
    </main>
  );
}
function Crescent({ size, fill }: { size: number; fill: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={fill}>
      <path d="M14.6 1.8A10.4 10.4 0 1 0 21.6 17 9 9 0 0 1 14.6 1.8Z" />
    </svg>
  );
}
function Caps({ list }: { list: readonly string[] }) {
  return (
    <span className="caps">
      {list.map((k) => (
        <kbd key={k}>{k}</kbd>
      ))}
    </span>
  );
}
function Bear({ color, style }: { color: string; style: React.CSSProperties }) {
  return (
    <svg viewBox="0 0 48 44" style={style}>
      <g fill={color}>
        <circle cx="10" cy="10" r="8" />
        <circle cx="38" cy="10" r="8" />
        <ellipse cx="24" cy="25" rx="21" ry="18" />
      </g>
      <ellipse cx="24" cy="31" rx="8" ry="6" fill="#fffcf3" />
      <g fill="#17324a">
        <circle cx="15" cy="23" r="2.6" />
        <circle cx="33" cy="23" r="2.6" />
        <ellipse cx="24" cy="29" rx="2.8" ry="2" />
      </g>
    </svg>
  );
}
