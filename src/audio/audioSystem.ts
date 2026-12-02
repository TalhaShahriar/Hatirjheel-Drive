import * as THREE from 'three/webgpu';
import { config } from '../core/config';
import type { GameContext, System } from '../core/types';
import { getGear, getRpm } from '../vehicle/drivetrainDisplay';
import type { VehicleTelemetry } from '../vehicle/vehicle';
import type { WorldData } from '../world/worldData';

/** Procedural Web Audio API synthesizer for engine, screech, wind, impacts, ambience, and 3D horns. */
export class AudioSystem implements System {
  readonly name = 'audio';

  private ctx: GameContext | null = null;
  private readonly getTelemetry: () => VehicleTelemetry;
  private readonly worldData: WorldData | null;

  private audioCtx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambGain: GainNode | null = null;

  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private screechFilter: BiquadFilterNode | null = null;
  private screechGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private cricketGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private nodeCount = 0;
  private engineFreq = 40;
  private smoothedRpm = config.hud.idleRpm;
  private lastGear = 1;
  private prevThrottle = 0;
  private distantHornTimer = 10;
  private activeHorns = 0;

  private readonly camFwd = new THREE.Vector3();
  private readonly camUp = new THREE.Vector3();
  private readonly rightVec = new THREE.Vector3();

  private onUnlock: (() => void) | null = null;
  private onKeyMute: ((e: KeyboardEvent) => void) | null = null;
  private onImpact: ((p: { strength: number }) => void) | null = null;
  private onHonk: ((p: { x: number; y: number; z: number }) => void) | null = null;

  constructor(getTelemetry: () => VehicleTelemetry, worldData: WorldData | null) {
    this.getTelemetry = getTelemetry;
    this.worldData = worldData;
  }

  getNodeCount(): number {
    return this.nodeCount;
  }

  getEngineFreq(): number {
    return this.engineFreq;
  }

  init(ctx: GameContext): void {
    this.ctx = ctx;
    if (ctx.params.smoke && !ctx.params.audiotest) return;

    this.onKeyMute = (e: KeyboardEvent): void => {
      if (e.code === 'KeyM' && !e.repeat) {
        config.audio.muted = !config.audio.muted;
      }
    };
    window.addEventListener('keydown', this.onKeyMute);

    this.onImpact = ({ strength }): void => {
      this.playThump(strength);
    };
    ctx.bus.on('carImpact', this.onImpact);

    this.onHonk = ({ x, y, z }): void => {
      this.playSpatialHorn(x, y, z);
    };
    ctx.bus.on('honk', this.onHonk);

    if (ctx.params.audiotest) {
      this.ensureStarted();
    } else {
      this.onUnlock = (): void => {
        this.ensureStarted();
      };
      window.addEventListener('keydown', this.onUnlock, { once: true });
      window.addEventListener('pointerdown', this.onUnlock, { once: true });
    }
  }

  private ensureStarted(): void {
    if (this.audioCtx) {
      if (this.audioCtx.state === 'suspended') {
        void this.audioCtx.resume();
      }
      return;
    }

    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ac = new AC();
    this.audioCtx = ac;

    // 2 s white noise buffer
    const len = ac.sampleRate * 2;
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buf;

    this.masterGain = ac.createGain();
    this.sfxGain = ac.createGain();
    this.ambGain = ac.createGain();
    this.sfxGain.connect(this.masterGain);
    this.ambGain.connect(this.masterGain);
    this.masterGain.connect(ac.destination);
    this.nodeCount += 3;

    // Engine synth
    this.engineOsc1 = ac.createOscillator();
    this.engineOsc2 = ac.createOscillator();
    this.engineOsc1.type = 'sawtooth';
    this.engineOsc2.type = 'sawtooth';
    this.engineOsc2.detune.value = 6;
    this.engineFilter = ac.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 500;
    this.engineGain = ac.createGain();
    this.engineGain.gain.value = 0.14;
    this.engineOsc1.connect(this.engineFilter);
    this.engineOsc2.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.sfxGain);
    this.engineOsc1.start();
    this.engineOsc2.start();
    this.nodeCount += 4;

    // Tire screech
    const screechSrc = ac.createBufferSource();
    screechSrc.buffer = buf;
    screechSrc.loop = true;
    this.screechFilter = ac.createBiquadFilter();
    this.screechFilter.type = 'bandpass';
    this.screechFilter.frequency.value = 1100;
    this.screechFilter.Q.value = 4;
    this.screechGain = ac.createGain();
    this.screechGain.gain.value = 0;
    screechSrc.connect(this.screechFilter);
    this.screechFilter.connect(this.screechGain);
    this.screechGain.connect(this.sfxGain);
    screechSrc.start();
    this.nodeCount += 3;

    // Wind
    const windSrc = ac.createBufferSource();
    windSrc.buffer = buf;
    windSrc.loop = true;
    this.windFilter = ac.createBiquadFilter();
    this.windFilter.type = 'lowpass';
    this.windFilter.frequency.value = 300;
    this.windGain = ac.createGain();
    this.windGain.gain.value = 0;
    windSrc.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.sfxGain);
    windSrc.start();
    this.nodeCount += 3;

    // City night ambience
    const citySrc = ac.createBufferSource();
    citySrc.buffer = buf;
    citySrc.loop = true;
    const cityFilter = ac.createBiquadFilter();
    cityFilter.type = 'lowpass';
    cityFilter.frequency.value = 260;
    const cityGain = ac.createGain();
    cityGain.gain.value = 0.12;
    citySrc.connect(cityFilter);
    cityFilter.connect(cityGain);
    cityGain.connect(this.ambGain);
    citySrc.start();
    this.nodeCount += 3;

    // Crickets near lake
    const cOsc = ac.createOscillator();
    cOsc.type = 'sine';
    cOsc.frequency.value = 4200;
    this.cricketGain = ac.createGain();
    this.cricketGain.gain.value = 0;
    cOsc.connect(this.cricketGain);
    this.cricketGain.connect(this.ambGain);
    cOsc.start();
    this.nodeCount += 2;
  }

  private playThump(strength: number): void {
    if (!this.audioCtx || !this.sfxGain || !this.noiseBuffer) return;
    const ac = this.audioCtx;
    const src = ac.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 180;
    const gain = ac.createGain();
    const now = ac.currentTime;
    gain.gain.setValueAtTime(Math.min(0.6, 0.2 + strength * 0.4), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.24);
  }

  private playBlowOff(): void {
    if (!this.audioCtx || !this.sfxGain || !this.noiseBuffer) return;
    const ac = this.audioCtx;
    const src = ac.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2400;
    const gain = ac.createGain();
    const now = ac.currentTime;
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.36);
  }

  private playSpatialHorn(x: number, y: number, z: number): void {
    if (!this.audioCtx || !this.sfxGain || this.activeHorns >= 3) return;
    const ac = this.audioCtx;
    this.activeHorns += 1;
    const panner = ac.createPanner();
    panner.panningModel = 'equalpower';
    panner.distanceModel = 'inverse';
    panner.refDistance = 10;
    panner.maxDistance = 150;
    panner.positionX.value = x;
    panner.positionY.value = y;
    panner.positionZ.value = z;

    const g = ac.createGain();
    const now = ac.currentTime;
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

    const o1 = ac.createOscillator();
    const o2 = ac.createOscillator();
    o1.frequency.value = 390;
    o2.frequency.value = 465;
    o1.connect(g);
    o2.connect(g);
    g.connect(panner);
    panner.connect(this.sfxGain);
    o1.start(now);
    o2.start(now);
    o1.stop(now + 0.42);
    o2.stop(now + 0.42);
    o1.onended = (): void => {
      this.activeHorns = Math.max(0, this.activeHorns - 1);
    };
  }

  update(dt: number): void {
    if (!this.ctx) return;
    if (!this.audioCtx && this.ctx.input.throttle > 0.1 && !this.ctx.params.smoke) {
      this.ensureStarted();
    }
    if (!this.audioCtx || !this.masterGain || !this.sfxGain || !this.ambGain) return;

    this.masterGain.gain.value = config.audio.muted ? 0 : config.audio.master;
    this.sfxGain.gain.value = config.audio.sfx;
    this.ambGain.gain.value = config.audio.ambience;

    const tel = this.getTelemetry();
    const throttle = this.ctx.input.throttle;
    const gear = getGear(tel.speedKmh);
    const targetRpm = getRpm(tel.speedKmh, throttle);
    if (gear !== this.lastGear) {
      this.smoothedRpm *= 0.82;
      this.lastGear = gear;
    }
    this.smoothedRpm += (targetRpm - this.smoothedRpm) * Math.min(1, dt * 10);

    if (this.prevThrottle > 0.8 && throttle < 0.2 && tel.speedKmh > 60) {
      this.playBlowOff();
    }
    this.prevThrottle = throttle;

    this.engineFreq = 40 + this.smoothedRpm * 0.06;
    if (this.engineOsc1 && this.engineOsc2 && this.engineFilter) {
      this.engineOsc1.frequency.value = this.engineFreq;
      this.engineOsc2.frequency.value = this.engineFreq;
      this.engineFilter.frequency.value = 400 + throttle * 2200;
    }

    // Lateral slip screech
    if (this.screechGain && this.screechFilter) {
      this.rightVec.set(1, 0, 0).applyQuaternion(tel.quaternion);
      const latSpeed = Math.abs(tel.velocity.dot(this.rightVec));
      const slip = Math.max(0, Math.min(1, (latSpeed - 3.0) / 8.0));
      this.screechGain.gain.value = slip * 0.22;
      this.screechFilter.frequency.value = 950 + Math.min(600, tel.speedKmh * 3);
    }

    // Wind
    if (this.windGain && this.windFilter) {
      const w = Math.max(0, Math.min(1, (tel.speedKmh - 40) / 200));
      this.windGain.gain.value = w * 0.25;
      this.windFilter.frequency.value = 250 + w * 1400;
    }

    // Crickets near lake (< 40 m)
    if (this.cricketGain && this.worldData) {
      let minSq = Infinity;
      for (const lake of this.worldData.lakes) {
        for (let i = 0; i < lake.outer.length; i += 4) {
          const p = lake.outer[i]!;
          const dSq = (p[0] - tel.position.x) ** 2 + (p[1] - tel.position.z) ** 2;
          if (dSq < minSq) minSq = dSq;
        }
      }
      const near = minSq < 1600 ? 1 - Math.sqrt(minSq) / 40 : 0;
      const pulse = Math.sin(performance.now() * 0.03) > 0 ? 1 : 0.2;
      this.cricketGain.gain.value = near * 0.04 * pulse;
    }

    // Distant random horns
    this.distantHornTimer -= dt;
    if (this.distantHornTimer <= 0) {
      this.distantHornTimer = 8 + Math.random() * 12;
      const side = Math.random() < 0.5 ? -35 : 35;
      this.playSpatialHorn(tel.position.x + side, tel.position.y, tel.position.z - 25);
    }

    // Update AudioListener from camera
    const listener = this.audioCtx.listener;
    const cam = this.ctx.camera;
    cam.getWorldDirection(this.camFwd);
    this.camUp.copy(cam.up).applyQuaternion(cam.quaternion);
    if (listener.positionX) {
      listener.positionX.value = cam.position.x;
      listener.positionY.value = cam.position.y;
      listener.positionZ.value = cam.position.z;
      listener.forwardX.value = this.camFwd.x;
      listener.forwardY.value = this.camFwd.y;
      listener.forwardZ.value = this.camFwd.z;
      listener.upX.value = this.camUp.x;
      listener.upY.value = this.camUp.y;
      listener.upZ.value = this.camUp.z;
    }
  }

  dispose(): void {
    if (this.onKeyMute) window.removeEventListener('keydown', this.onKeyMute);
    if (this.onUnlock) {
      window.removeEventListener('keydown', this.onUnlock);
      window.removeEventListener('pointerdown', this.onUnlock);
    }
    if (this.ctx && this.onImpact) this.ctx.bus.off('carImpact', this.onImpact);
    if (this.ctx && this.onHonk) this.ctx.bus.off('honk', this.onHonk);
    if (this.audioCtx) {
      void this.audioCtx.close();
      this.audioCtx = null;
    }
    this.ctx = null;
  }
}
