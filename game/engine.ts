import * as T from "three";
import { landscape, assets, stations, label, solid } from "./world";
import {
  arc,
  closest,
  goal,
  handle,
  index,
  markers,
  move,
  navigation,
  orientation,
  prizes,
  R,
  route,
  TOP,
  tangent,
  targets,
  type Motion,
  type Controls,
  type Story,
} from "./course";
import type { Effects } from "./sound";
import { inYard, yards } from "./field.ts";
import { forget } from "./fuse";
import { live, loadMaps } from "./materials";
import { environment, pipeline, skyBackdrop } from "./grade";
const V = T.Vector3,
  up = new V(0, 1, 0),
  mix = T.MathUtils.lerp,
  clamp = T.MathUtils.clamp;
export async function start(
  canvas: HTMLCanvasElement,
  arrow: HTMLElement,
  s: Controls,
  story: Story,
  audio: Effects,
) {
  const loading = loadMaps(8);
  const kit = await assets(loading, story.carColor),
    maps = await loading,
    car = kit.car;
  if (!canvas.isConnected) return;
  // Everything is graded in a half-float buffer. MSAA happens there, not on the canvas.
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: false,
    antialias: false,
    powerPreference: "high-performance",
  });
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
  renderer.toneMapping = T.NoToneMapping;
  renderer.info.autoReset = false;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(48, 1, 0.065, 240);
  const env = environment(renderer),
    backdrop = skyBackdrop(scene),
    film = pipeline(renderer, scene, cam);
  scene.environment = env.texture;
  const hemi = new T.HemisphereLight(0xdcefff, 0x9fae5c, 1),
    sun = new T.DirectionalLight(0xfff3ce, 2.05);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -15,
    right: 15,
    bottom: -15,
    top: 15,
    near: 0.1,
    far: 90,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 1.6;
  sun.shadow.normalBias = 0.03;
  sun.shadow.bias = -0.0004;
  scene.add(hemi, sun, sun.target, car);
  const world = landscape(scene, maps, kit),
    a = stations(scene, kit);
  // Three.js shares one shadow material between all objects, and its shader then depends on
  // the drawing order. One per kind of object gives a fixed set that can be built up front.
  const casters = new Map<string, T.MeshDepthMaterial>();
  scene.traverse((o) => {
    if (!(o instanceof T.Mesh) || !o.castShadow || o.customDepthMaterial)
      return;
    const key =
      o.material.uuid +
      (o instanceof T.InstancedMesh ? (o.instanceColor ? 2 : 1) : 0);
    if (!casters.has(key)) casters.set(key, new T.MeshDepthMaterial());
    o.customDepthMaterial = casters.get(key);
  });
  const wheels: T.Object3D[] = [],
    steer: T.Object3D[] = [],
    eyes: T.Object3D[] = [],
    tail: T.MeshStandardMaterial[] = [];
  car.traverse((o) => {
    if (o.name.startsWith("Rolling")) wheels.push(o);
    if (o.name.startsWith("Steer")) steer.push(o);
    if (/^Eye-?1$/.test(o.name)) eyes.push(o);
    if (o instanceof T.Mesh && o.name.startsWith("Tail")) tail.push(o.material);
  });
  label(car, story.plate, 0.447, 0.138, 0, 0.347, 1.4085, "#fff2c4", "#36233b");
  const head = car.getObjectByName("Piko");
  const coat = head?.getObjectByName("Coat") as T.InstancedMesh | undefined;
  const cargo = [0, 1, 2].map((i) =>
    solid(
      car,
      new T.SphereGeometry(0.088, 12, 10),
      ["#f33332", "#ffcd2d", "#fff292"][i],
      (i - 1) * 0.22,
      1.18,
      1.01,
    ),
  );
  const shade = new T.Mesh(
    new T.CircleGeometry(1, 32),
    new T.MeshBasicMaterial({
      color: 0x362033,
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
    }),
  );
  shade.scale.set(0.88, 1.44, 1);
  shade.rotation.x = -Math.PI / 2;
  shade.position.y = 0.019;
  car.add(shade);
  const glasses = [-1, 1].map((i) =>
    solid(
      head!,
      new T.SphereGeometry(0.103, 12, 8),
      "#142439",
      0.175 * i,
      0.026,
      -0.327,
    ),
  );
  const pos = route[s.checkpoint] ?? route[0],
    n = pos.clone(),
    forward = tangent(n, route[index(closest(n) + 1)]);
  const lightDir = new V()
    .crossVectors(forward, n)
    .negate()
    .addScaledVector(forward, 0.6)
    .normalize();
  const motion: Motion = { speed: 0, wheel: 0 },
    gaze = forward.clone(),
    look = forward.clone(),
    slide = new V();
  let rush = 0,
    lean = 0,
    yaw = 0.74,
    pitch = 0.18,
    drag = false,
    dragX = 0,
    dragY = 0,
    travel = 0,
    view = 0,
    phaseTime = 0,
    tod = 0,
    last = performance.now(),
    clock = 0;
  let raf = 0,
    previous = s.phase,
    skip = false,
    step = 0,
    oldZone = -1,
    tier = 1.4,
    rich = true,
    quality = "";
  // Automatic quality moves in small steps of sharpness. Shadows, glow, grass and fur stay.
  const STEPS = [0.85, 1, 1.2, 1.4, 1.7, 2];
  const pacing = {
    level: 3,
    top: STEPS.length - 1,
    time: 0,
    frames: 0,
    calm: 0,
    before: 0,
    hold: 0,
  };
  function setLevel(level: number) {
    pacing.level = level;
    tier = STEPS[level];
    resize();
  }
  function pace60(raw: number) {
    pacing.time += raw;
    if (++pacing.frames < 45) return;
    const mean = pacing.time / pacing.frames;
    pacing.time = pacing.frames = 0;
    if (pacing.before) {
      // A step down that brought nothing was not about pixels (power saving, busy phone).
      const useless = mean > pacing.before * 0.94;
      pacing.before = 0;
      if (useless) {
        pacing.hold = 25;
        return setLevel(pacing.level + 1);
      }
    }
    if (pacing.hold-- > 0) return;
    if (mean > 0.0225) {
      pacing.calm = 0;
      if (!pacing.level) return;
      pacing.before = mean;
      pacing.top = Math.max(1, pacing.level - 1);
      setLevel(pacing.level - 1);
    } else if (mean < 0.0178 && ++pacing.calm > 7) {
      pacing.calm = 0;
      const ratio = window.devicePixelRatio;
      if (pacing.level < pacing.top && STEPS[pacing.level] < ratio)
        setLevel(pacing.level + 1);
    }
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, tier));
    renderer.setSize(w, h, false);
    film.resize(w, h, renderer.getPixelRatio(), rich);
    backdrop.uniforms.aspect.value = w / h;
    world.detail.grass = rich ? 1 : 0.5;
  }
  resize();
  window.addEventListener("resize", resize);
  function down(e: PointerEvent) {
    if (s.phase !== "intro") return;
    drag = true;
    dragX = e.clientX;
    dragY = e.clientY;
    travel = 0;
    canvas.setPointerCapture(e.pointerId);
  }
  function dragMove(e: PointerEvent) {
    if (!drag) return;
    const dx = e.clientX - dragX,
      dy = e.clientY - dragY;
    travel += Math.abs(dx) + Math.abs(dy);
    yaw -= dx * 0.008;
    pitch = clamp(pitch + dy * 0.008, -1.26, 1.26);
    dragX = e.clientX;
    dragY = e.clientY;
  }
  function release(e: PointerEvent) {
    if (drag && travel < 8 && e.type === "pointerup" && s.phase === "intro")
      s.point(-1);
    drag = false;
  }
  canvas.onpointerdown = down;
  canvas.onpointermove = dragMove;
  canvas.onpointerup = release;
  canvas.onpointercancel = release;
  /** Angle from a heading to a place, positive to the right. */
  function bearing(heading: T.Vector3, place: T.Vector3) {
    const d = tangent(n, place);
    return Math.atan2(
      d.dot(direction.crossVectors(heading, n)),
      d.dot(heading),
    );
  }
  function park(id: number, assist = false) {
    const i = id < 0 ? s.checkpoint : markers[[2, 4, 5, 6][id]] - 4;
    s.checkpoint = index(i);
    n.copy(route[s.checkpoint]);
    forward.copy(tangent(n, route[index(i + 1)]));
    gaze.copy(forward);
    motion.speed = motion.wheel = rush = 0;
    skip = true;
    lightDir
      .crossVectors(forward, n)
      .negate()
      .addScaledVector(forward, 0.6)
      .normalize();
    // At a location the car stops half turned towards the shop.
    if (id >= 0) {
      forward.applyAxisAngle(n, -bearing(forward, yards[id].p) * 0.5);
      gaze.copy(forward);
    }
    if (assist) s.notice("Piko sudah parkir di dekat tujuan.");
  }
  function simulate(dt: number) {
    const k = s.keys;
    const turn = clamp(
      s.turn +
        Number(k.has("d") || k.has("arrowright")) -
        Number(k.has("a") || k.has("arrowleft")),
      -1,
      1,
    );
    const inputGas = clamp(
      s.throttle +
        Number(k.has("w") || k.has("arrowup")) -
        Number(k.has("s") || k.has("arrowdown")),
      -1,
      1,
    );
    const gas = inputGas || (s.autoGas && s.zone === -1 ? 0.5 : 0);
    const here = closest(n);
    const onBridge = Math.abs(here - markers[1]) < 7;
    forward
      .applyAxisAngle(
        n,
        handle(
          motion,
          turn,
          gas,
          k.has("shift"),
          arc(n, route[here]) > 2.55,
          dt,
        ),
      )
      .projectOnPlane(n)
      .normalize();
    const blocked = (p: T.Vector3) => {
      const near = closest(p),
        side = arc(p, route[near]);
      return (
        (world.bay(p) < 1.12 && side > 1.62) ||
        (Math.abs(near - markers[1]) < 7 && side > 1.61) ||
        world.colliders.some(
          (c) => c.p.distanceToSquared(p) < (c.r / R) ** 2,
        ) ||
        yards.some((y, i) => {
          if (p.dot(y.p) < 0.9) return false;
          const { x, z } = inYard(y, p),
            { half, back, front } = y.base;
          if (i === 2) return Math.hypot(x, z) < half + 0.75;
          // The ducks and the boards stand in front of the two shops.
          const reach = i < 2 && Math.abs(x) < 2 ? 4.3 : front + 0.75;
          return Math.abs(x) < half + 0.6 && z > back - 0.7 && z < reach;
        })
      );
    };
    const oldN = n.clone(),
      oldF = forward.clone(),
      travelled = motion.speed * dt;
    let rot = move(n, forward, travelled);
    if (travelled && blocked(n) && !blocked(oldN)) {
      // Glide along whatever is in the way. The heading stays where the player points it.
      let free = false;
      for (const bend of [0.45, -0.45, 0.9, -0.9, 1.3, -1.3]) {
        n.copy(oldN);
        slide.copy(oldF).applyAxisAngle(oldN, bend);
        rot = move(n, slide, travelled * Math.cos(bend));
        if (blocked(n)) continue;
        free = true;
        forward.copy(oldF).applyQuaternion(rot).projectOnPlane(n).normalize();
        motion.speed *= 1 - Math.min(1, Math.abs(bend) * 3.2 * dt);
        break;
      }
      if (!free) {
        n.copy(oldN);
        forward.copy(oldF);
        rot.identity();
        motion.speed *= -0.22;
      }
    }
    lightDir.applyQuaternion(rot);
    gaze.applyQuaternion(rot);
    const speed = motion.speed,
      side = arc(n, route[closest(n)]);
    if (side < 1.15) s.checkpoint = closest(n);
    if (onBridge) {
      step += Math.abs(speed * dt);
      if (step > 1.7) {
        audio.play("wood");
        step = 0;
      }
    }
    wheels.forEach((o) => (o.rotation.x -= (speed * dt) / 0.316));
    steer.forEach((o) => (o.rotation.y = -motion.wheel * 0.41));
    tail.forEach((m) => m.emissive.setHex(gas < 0 ? 0xff1a0b : 0x330000));
    if (head) {
      head.rotation.y = T.MathUtils.damp(head.rotation.y, -turn * 0.26, 4, dt);
      head.rotation.x = 0.035 * Math.sin(clock * 3) + 0.012 * speed;
    }
  }
  function dirForBalloon(yaw: number, pitch: number, t: number) {
    const front = new V(
      Math.cos(yaw) * Math.cos(pitch),
      Math.sin(pitch),
      Math.sin(yaw) * Math.cos(pitch),
    );
    const side = up.clone().cross(front).negate();
    const sky = front.clone().cross(side);
    return front
      .multiplyScalar(8)
      .addScaledVector(side, 28)
      .addScaledVector(sky, 18 + (s.reduce ? 0 : Math.sin(t) * 1.3));
  }
  const chase = new V(),
    focus = new V(),
    direction = new V(),
    camUp = new V(),
    targetLook = new V(),
    camPos = new V();
  const skyUp = new V(),
    skyRight = new V(),
    skyFront = new V(),
    sunFlat = new V(9, 0, -29).normalize(),
    skyBasis = new T.Matrix4();
  const night = new T.Color("#867fbf"),
    day = new T.Color("#d9ecff");
  function render(now: number) {
    raf = requestAnimationFrame(render);
    const raw = (now - last) / 1000,
      dt = Math.min(0.08, raw);
    last = now;
    if (
      document.hidden ||
      s.pause ||
      s.phase === "letter" ||
      s.phase === "end"
    ) {
      arrow.hidden = true;
      return;
    }
    if (s.phase !== previous) {
      phaseTime = 0;
      previous = s.phase;
      motion.speed = motion.wheel = 0;
    }
    if (quality !== s.quality) {
      quality = s.quality;
      rich = quality !== "low";
      tier =
        quality === "low" ? 1 : quality === "high" ? 2 : STEPS[pacing.level];
      resize();
    }
    if (s.quality === "auto" && raw < 0.2) pace60(raw);
    clock += dt;
    phaseTime += dt;
    live.tick.value = s.reduce ? clock * 0.35 : clock;
    const finding = s.phase === "find",
      intro = s.phase === "intro",
      machine = s.phase === "claw" || s.phase === "prize",
      portrait = cam.aspect < 0.89;
    const distance = s.reduce ? 1 : 1.52;
    view = intro ? 0 : Math.min(1, view + (s.reduce ? 1 : dt / distance));
    const smooth = view * view * (3 - 2 * view);
    if (s.phase === "drive" && view > 0.63) {
      // Whole frames, cut into short steps: even motion on 60, 90 and 120 Hz screens.
      const steps = Math.ceil(dt * 60 - 0.01);
      for (let i = 0; i < steps; i++) simulate(dt / steps);
    } else motion.speed = 0;
    const zone = targets.findIndex(
      (p, i) => arc(p, n) < 6.45 && !s.items.includes(i),
    );
    if (s.phase === "drive" && zone !== oldZone) {
      oldZone = zone;
      s.zone = zone;
      s.point(zone);
    }
    if (s.phase !== "drive") oldZone = -1;
    // The camera swings round a moment after the car, so a turn shows its flank.
    gaze.lerp(forward, skip ? 1 : 1 - Math.exp(-dt * 5.5)).projectOnPlane(n);
    if (gaze.lengthSq() < 0.05) gaze.copy(forward);
    gaze.normalize();
    // Speed opens the view: wider lens, and the camera falls back and climbs.
    const pace =
      s.phase === "drive"
        ? Math.min(1.25, Math.abs(motion.speed) / TOP) * (s.reduce ? 0.35 : 1)
        : 0;
    rush = T.MathUtils.damp(rush, pace, pace > rush ? 2.1 : 2.8, dt);
    // Standing at a location, the camera turns to the shop. Driving off turns it back.
    const visit = s.phase === "drive" && s.zone >= 0,
      reach = portrait ? 1.05 : 0.6,
      turned = visit
        ? clamp(bearing(gaze, yards[s.zone].p), -reach, reach) *
          (1 - Math.min(1, Math.abs(motion.speed) / 3.5))
        : 0;
    lean = skip ? turned : T.MathUtils.damp(lean, turned, visit ? 2.6 : 5, dt);
    look.copy(gaze).applyAxisAngle(n, -lean);
    const nav = navigation(n, goal(s.items));
    car.position.copy(n).multiplyScalar(R + 0.075);
    car.quaternion.copy(orientation(n, forward));
    car.visible = !machine && !finding;
    cargo.forEach((o, i) => (o.visible = s.items.includes(i)));
    glasses.forEach((o) => (o.visible = s.horn >= 3));
    eyes.forEach((o) => (o.scale.y = clock % 4 < 0.108 ? 0.11 : 1));
    const active = s.phase === "drive" && zone < 0 && view > 0.92;
    arrow.hidden = !active;
    if (active) {
      const right = direction.crossVectors(look, n);
      const d = tangent(n, nav.aim);
      const angle = Math.atan2(d.dot(right), d.dot(look));
      arrow.style.setProperty("--angle", angle + "rad");
      arrow.dataset.distance = nav.distance + " m";
      canvas.dataset.at = String(closest(n));
    }
    audio.engine(
      s.phase === "drive" ? Math.abs(motion.speed) * 0.62 : -1,
      world.bay(n) < 1.6,
    );
    if (!intro)
      tod = skip
        ? s.items.length
        : T.MathUtils.damp(tod, s.items.length, 0.63, dt);
    const dusk = clamp(tod - 2, 0, 1);
    canvas.parentElement!.style.setProperty("--dusk", String(tod / 3));
    hemi.position.copy(n);
    hemi.color.copy(day).lerp(night, dusk);
    hemi.intensity = 0.62 + 0.55 * dusk;
    scene.environmentIntensity = 0.62 - 0.16 * dusk;
    sun.color.setRGB(1, 0.9 - (0.34 * tod) / 3, 0.72 - (0.42 * tod) / 3);
    sun.intensity = 3.5 - dusk * 1.1;
    sun.target.position.copy(car.position);
    sun.position
      .copy(car.position)
      .addScaledVector(lightDir, 24)
      .addScaledVector(n, 25 - 6.4 * tod);
    if (intro) {
      sun.position.set(15, 30, -26);
      sun.target.position.set(0, 0, 0);
      hemi.position.set(0, 1, 0);
    }
    sun.castShadow = !intro && rich;
    a.spin.rotation.y =
      s.phase === "find" && s.zone === 2
        ? -0.03 - (s.focus * Math.PI) / 3
        : clock * 0.64;
    const cockpit = machine || finding;
    a.sites.forEach((site, i) => {
      site.visible = intro
        ? true
        : cockpit
          ? i === s.zone
          : n.dot(targets[i]) > 0.61;
    });
    a.markers3d.forEach(
      (marker, i) =>
        (marker.visible = !cockpit && i === goal(s.items) && !intro),
    );
    // The number of lights is baked into every shader. Changing it mid-drive stalls the game.
    a.lamp.visible = machine;
    world.balloon.visible = intro;
    // From orbit a coat of fur is smaller than a pixel. Weak phones get fewer layers.
    if (coat) {
      coat.visible = !intro;
      coat.count = rich ? coat.instanceMatrix.count : 6;
    }
    world.balloon.position.copy(dirForBalloon(yaw, pitch, clock));

    if (machine) {
      const amount = clamp(s.drop, 0, 1);
      const success = s.winner >= 0;
      const down =
        amount < 0.42 ? amount / 0.42 : clamp((0.88 - amount) / 0.38, 0, 1);
      const lift = success && amount > 0.5 ? 1 - down : 0;
      a.claw.position.set(s.x, 2.72 - down * 1.04, s.z);
      a.stem.scale.y = 3.26 - a.claw.position.y;
      a.stem.position.y = a.stem.scale.y * 0.5;
      a.fingers.forEach(
        (f, i) =>
          (f.rotation.z = (i ? 1 : -1) * (amount > 0.42 ? -0.42 : 0.33)),
      );
      a.ring.position.set(s.x, 0.956, s.z);
      a.ring.visible = !amount;
      a.gifts.forEach((g, i) => {
        g.position.y =
          1.21 +
          Math.max(
            0,
            lift * (i === s.winner ? 1 : 0.83) - (i === s.winner ? 0 : 0.22),
          );
      });
      a.strings.forEach((o, i) => {
        o.visible = success && lift > 0.22;
        if (o.visible) {
          const v = a.gifts[s.winner].position,
            b = a.gifts[(s.winner + i + 1) % 3].position;
          o.position.lerpVectors(v, b, 0.5);
          o.scale.y = v.distanceTo(b);
          o.quaternion.setFromUnitVectors(up, b.clone().sub(v).normalize());
        }
      });
    }
    if (intro && !s.reduce && !drag) yaw += dt * 0.058;
    const dir = new V(
      Math.cos(yaw) * Math.cos(pitch),
      Math.sin(pitch),
      Math.sin(yaw) * Math.cos(pitch),
    );
    const shift = intro || view < 1 ? (portrait ? 0 : 0.166) * (1 - smooth) : 0;
    cam.clearViewOffset();
    if (shift || (portrait && smooth < 1))
      cam.setViewOffset(
        1000,
        1000,
        -shift * 1000,
        (portrait ? -24 : 26) * (1 - smooth),
        1000,
        1000,
      );
    cam.aspect = canvas.clientWidth / canvas.clientHeight;
    const fov = machine
      ? portrait
        ? 54
        : 47
      : (portrait ? 62 : 48) + 16 * rush;
    cam.fov = mix(cam.fov, fov, 1 - Math.exp(-dt * 7));
    cam.updateProjectionMatrix();
    const far =
      R *
      Math.sqrt(
        1 +
          1 /
            Math.pow(
              Math.tan((cam.fov * Math.PI) / 360) *
                Math.min(
                  portrait ? cam.aspect * 0.75 : 0.666,
                  cam.aspect * 0.75,
                ),
              2,
            ),
      );
    const rotToCar = new T.Quaternion().setFromUnitVectors(dir, n);
    const radial = dir.applyQuaternion(
      new T.Quaternion().slerp(rotToCar, smooth),
    );
    if (radial.lengthSq() < 0.8) radial.copy(n);
    chase
      .copy(n)
      .multiplyScalar(R + (portrait ? 4.56 + 1.2 * rush : 3.67 + 0.8 * rush))
      .addScaledVector(look, -(portrait ? 7.7 + 2.3 * rush : 6.56 + 2 * rush));
    focus
      .copy(n)
      .multiplyScalar(R + 0.46)
      .addScaledVector(look, 2.08 + 1.5 * rush);
    if (machine) {
      const kv = s.stage === 1 ? 1 : 0;
      chase.copy(
        a.rig.localToWorld(
          new V(
            kv * 0.6,
            portrait ? 3.73 : 3.24 + kv * 0.69,
            portrait ? 7.15 : 4.38,
          ),
        ),
      );
      focus.copy(a.rig.localToWorld(new V(0, portrait ? 1.31 : 1.62, 0)));
    } else if (cockpit) {
      // Straight on from the plaza, a little to the right. Same distance at every location.
      const g = a.sites[s.zone],
        ride = s.zone === 2,
        top = ride ? 0.13 : -0.1;
      chase.copy(
        g.localToWorld(
          portrait
            ? ride
              ? new V(0.81, 3.25 + top, 7.84)
              : new V(2.36, 3.25 + top, 9.09)
            : ride
              ? new V(1, 2.68 + top, 6.09)
              : new V(3.08, 2.68 + top, 6.82),
        ),
      );
      // Frame the three props in front of the shop instead of its rear wall.
      focus.copy(
        g.localToWorld(
          ride
            ? new V(0.82, (portrait ? 0.98 : 0.609) + top, 0.6)
            : portrait
              ? new V(0.1, 0.89 + top, 3.15)
              : new V(1.03, 0.609 + top, 1.72),
        ),
      );
    }

    const ease =
      skip || s.reduce || view < 1 ? 1 : 1 - Math.exp(-dt * (cockpit ? 6 : 12));
    camPos
      .copy(radial)
      .multiplyScalar(mix(far, R, smooth))
      .addScaledVector(chase.addScaledVector(n, -R), smooth);
    cam.position.lerp(camPos, ease);
    camUp
      .copy(up)
      .lerp(cockpit ? yards[s.zone].p : n, smooth)
      .normalize();
    cam.up.copy(camUp);
    targetLook.lerp(focus.multiplyScalar(smooth), ease);
    cam.lookAt(targetLook);
    // Horizon frame for the sky: it follows the car around the planet with the sun.
    skyUp.copy(up).lerp(n, smooth).normalize();
    skyFront
      .copy(intro ? sunFlat : lightDir)
      .projectOnPlane(skyUp)
      .normalize();
    skyRight.crossVectors(skyFront, skyUp);
    live.skyTurn.value.set(
      ...skyRight.toArray(),
      ...skyUp.toArray(),
      ...skyFront.toArray(),
    );
    skyBasis.makeBasis(skyRight, skyUp, skyFront);
    scene.environmentRotation.setFromRotationMatrix(skyBasis);
    live.sunDir.value.copy(sun.position).sub(sun.target.position).normalize();
    live.sunTint.value.copy(sun.color).multiplyScalar(sun.intensity / 3.2);
    live.car.value.copy(car.position);
    live.dusk.value = tod / 3;
    live.cover.value = 1 - smooth;
    cam.updateMatrixWorld();
    world.cull(car.position, cam, live.sunDir.value, view < 1);
    skip = false;
    renderer.info.reset();
    film.render();
    if (process.env.NODE_ENV === "development" && clock % 1 < dt) {
      canvas.dataset.render = JSON.stringify({
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        geometries: renderer.info.memory.geometries,
        textures: renderer.info.memory.textures,
      });
    }
  }
  if (process.env.NODE_ENV === "development")
    Object.assign(window, {
      piko: { renderer, scene, cam, film, car, live, motion, n, forward },
    });
  // Build every shader variant while the title is on screen, never in the middle of a drive.
  const warm = (shadows: boolean, lamp: boolean) => {
    const cast = sun.castShadow,
      lit = a.lamp.visible,
      into = renderer.getRenderTarget();
    sun.castShadow = shadows;
    a.lamp.visible = lamp;
    renderer.setRenderTarget(film.target);
    const done = renderer.compileAsync(scene, cam);
    renderer.setRenderTarget(into);
    sun.castShadow = cast;
    a.lamp.visible = lit;
    return done;
  };
  let gone = false;
  // The driver finishes a program on its first use. Do that in small bites between frames.
  const settle = async () => {
    let since = performance.now();
    for (const program of [...(renderer.info.programs ?? [])]) {
      program.getUniforms();
      program.getAttributes();
      if (performance.now() - since < 4) continue;
      await new Promise(requestAnimationFrame);
      if (gone) return;
      since = performance.now();
    }
  };
  await warm(false, false);
  last = performance.now();
  render(last);
  void (async () => {
    if (quality !== "low") {
      await warm(true, false);
      // Shadow shaders only build when something is drawn with them. Unseen frames do it.
      if (!gone && s.phase === "intro") {
        world.prime();
        const hidden: T.Object3D[] = [],
          clipped: T.Object3D[] = [];
        scene.traverse((o) => {
          if (o instanceof T.Light) return;
          if (!o.visible) hidden.push(o);
          if (o.frustumCulled) clipped.push(o);
        });
        const show = (all: boolean) => {
          for (const o of hidden) o.visible = all;
          for (const o of clipped) o.frustumCulled = !all;
        };
        show(true);
        sun.castShadow = true;
        renderer.setRenderTarget(film.target);
        // Shadows are drawn before the lights are counted, so the second frame differs.
        renderer.render(scene, cam);
        renderer.render(scene, cam);
        show(false);
        sun.castShadow = false;
      }
      await settle();
    }
    if (gone) return;
    await warm(quality !== "low", true);
    await settle();
  })();
  return {
    park,
    snap: () => {
      film.render();
      const c = document.createElement("canvas");
      c.width = 432;
      c.height = 326;
      const w = Math.min(canvas.width, canvas.height * 1.325),
        h = w / 1.325;
      c.getContext("2d")!.drawImage(
        canvas,
        (canvas.width - w) / 2,
        (canvas.height - h) / 2,
        w,
        h,
        0,
        0,
        432,
        326,
      );
      return c.toDataURL("image/jpeg", 0.8);
    },
    dispose() {
      gone = true;
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      canvas.onpointerdown =
        canvas.onpointermove =
        canvas.onpointerup =
        canvas.onpointercancel =
          null;
      scene.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.geometry.dispose();
          o.material.map?.dispose();
          o.material.dispose();
          if (o instanceof T.InstancedMesh) o.dispose();
        }
      });
      Object.values(maps).forEach((t) => t.dispose());
      live.skyMap.value?.dispose();
      live.cloudMap.value?.dispose();
      forget();
      casters.forEach((m) => m.dispose());
      film.dispose();
      env.dispose();
      sun.shadow.dispose();
      renderer.dispose();
    },
  };
}
