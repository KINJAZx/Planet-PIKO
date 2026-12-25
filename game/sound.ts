// Event-driven mechanical effects. The context is created only by the sound button.
export class Effects {
  ctx?: AudioContext;
  master?: GainNode;
  motor?: OscillatorNode;
  motorLevel?: GainNode;
  wind?: GainNode;
  noise?: AudioBuffer;
  active = false;
  volume = 0.65;
  enable(on: boolean) {
    if (on && !this.ctx) {
      const c = (this.ctx = new AudioContext());
      this.master = c.createGain();
      this.master.connect(c.destination);
      this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const src = c.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      const low = c.createBiquadFilter();
      low.frequency.value = 640;
      this.wind = c.createGain();
      this.wind.gain.value = 0;
      src.connect(low).connect(this.wind).connect(this.master);
      src.start();
      this.motor = c.createOscillator();
      this.motor.type = "triangle";
      this.motorLevel = c.createGain();
      this.motorLevel.gain.value = 0;
      this.motor.connect(this.motorLevel).connect(this.master);
      this.motor.start();
    }
    this.active = on;
    if (on) void this.ctx?.resume();
    if (this.ctx)
      this.master!.gain.setTargetAtTime(
        on ? this.volume : 0,
        this.ctx.currentTime,
        0.024,
      );
  }
  engine(speed: number, coast: boolean) {
    const c = this.ctx;
    if (!c || !this.active) return;
    this.motor!.frequency.setTargetAtTime(65 + speed * 19, c.currentTime, 0.16);
    this.motorLevel!.gain.setTargetAtTime(
      speed < 0 ? 0 : 0.033 + speed * 0.009,
      c.currentTime,
      0.1,
    );
    this.wind!.gain.setTargetAtTime(
      speed < 0 ? 0 : coast ? 0.118 : 0.026 + speed * 0.009,
      c.currentTime,
      0.2,
    );
  }
  play(
    type:
      | "clack"
      | "horn"
      | "reply"
      | "coin"
      | "paper"
      | "servo"
      | "wood"
      | "click",
  ) {
    const c = this.ctx;
    if (!c || !this.active) return;
    function puff(
      buffer: AudioBuffer,
      dest: GainNode,
      hz: number,
      duration: number,
      amplitude: number,
      delay = 0,
      pan = 0,
    ) {
      const ctx = dest.context,
        t = ctx.currentTime + delay,
        src = ctx.createBufferSource(),
        band = ctx.createBiquadFilter(),
        gain = ctx.createGain(),
        stereo = ctx.createStereoPanner();
      band.type = "bandpass";
      band.frequency.value = hz;
      band.Q.value = type === "coin" ? 28 : 2;
      src.buffer = buffer;
      stereo.pan.value = pan;
      gain.gain.setValueAtTime(amplitude, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
      src.connect(band).connect(gain).connect(stereo).connect(dest);
      src.start(t);
      src.stop(t + duration);
    }
    const tap = (f: number, d: number, v: number, delay = 0, pan = 0) =>
      puff(this.noise!, this.master!, f, d, v, delay, pan);
    if (type === "horn" || type === "reply" || type === "servo") {
      const t = c.currentTime,
        o = c.createOscillator(),
        g = c.createGain(),
        st = c.createStereoPanner();
      st.pan.value = type === "reply" ? -0.64 : 0;
      o.type = type === "servo" ? "sawtooth" : "triangle";
      o.frequency.setValueAtTime(
        type === "servo" ? 115 : type === "horn" ? 460 : 335,
        t,
      );
      o.frequency.exponentialRampToValueAtTime(
        type === "servo" ? 290 : type === "horn" ? 318 : 485,
        t + 0.17,
      );
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(type === "servo" ? 0.046 : 0.19, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.00001, t + 0.36);
      o.connect(g).connect(st).connect(this.master!);
      o.start();
      o.stop(t + 0.36);
    } else if (type === "coin") {
      tap(3940, 0.4, 1.9);
      tap(5250, 0.26, 1.35, 0.08);
      tap(2300, 0.24, 0.93, 0.16);
    } else if (type === "paper") {
      for (let i = 0; i < 12; i++)
        tap(1800 + Math.random() * 1500, 0.11, 0.2, i * 0.043);
    } else if (type === "wood") {
      tap(228, 0.21, 0.9);
      tap(340, 0.15, 0.64, 0.112);
    } else if (type === "clack") {
      tap(607, 0.2, 0.89);
      tap(1429, 0.12, 0.43, 0.071);
    } else tap(1510, 0.103, 0.52);
  }
  dispose() {
    void this.ctx?.close();
  }
}
