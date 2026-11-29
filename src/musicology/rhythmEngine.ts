/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type RhythmStyle = 'acoustic' | 'tabla' | 'click';

export const RHYTHM_STYLE_OPTIONS: Array<{ id: RhythmStyle; label: string }> = [
  { id: 'acoustic', label: 'Acoustic' },
  { id: 'tabla', label: 'Tabla' },
  { id: 'click', label: 'Click' },
];

class RhythmSynthesizer {
  private ctx: AudioContext | null = null;
  private destination: AudioNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  public init(ctx: AudioContext, destination: AudioNode) {
    this.ctx = ctx;
    this.destination = destination;
    if (!this.noiseBuffer || this.noiseBuffer.sampleRate !== ctx.sampleRate) {
      const length = ctx.sampleRate; // 1s reusable noise buffer
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }
  }

  public parseTimeSignature(timeSignature?: string): { beatsPerBar: number; unit: number } {
    if (!timeSignature) return { beatsPerBar: 4, unit: 4 };
    const match = timeSignature.match(/(\d+)\s*\/\s*(\d+)/);
    if (!match) return { beatsPerBar: 4, unit: 4 };
    const beatsPerBar = Math.max(2, Math.min(8, parseInt(match[1], 10) || 4));
    const unit = parseInt(match[2], 10) || 4;
    return { beatsPerBar, unit };
  }

  /**
   * Triggers one 8th-note subdivision step in the current bar at an exact Web Audio timestamp.
   * stepIndex is 0-indexed within (beatsPerBar * 2) eighth-note steps (or 6 steps for 6/8).
   */
  public triggerSubdivisionStep(
    stepIndex: number,
    timeSignature: string,
    style: RhythmStyle,
    scheduledTimeSec?: number
  ) {
    if (!this.ctx || !this.destination) return;
    const when = Math.max(this.ctx.currentTime, scheduledTimeSec ?? this.ctx.currentTime);
    const { beatsPerBar, unit } = this.parseTimeSignature(timeSignature);

    if (style === 'click') {
      this.triggerClickStep(stepIndex, beatsPerBar, unit, when);
      return;
    }

    if (style === 'tabla') {
      this.triggerTablaStep(stepIndex, beatsPerBar, unit, when);
      return;
    }

    this.triggerAcousticStep(stepIndex, beatsPerBar, unit, when);
  }

  private triggerAcousticStep(step: number, beatsPerBar: number, unit: number, when: number) {
    // 6/8 compound meter: 6 eighth-note steps (1 2 3 | 4 5 6)
    if (unit === 8 && beatsPerBar === 6) {
      const s = step % 6;
      if (s === 0) {
        this.playBassThump(0.28, 114, 48, when);
        this.playShaker(0.04, 5200, when);
      } else if (s === 3) {
        this.playRimTap(0.18, when);
        this.playShaker(0.036, 5200, when);
      } else {
        this.playShaker(0.022, 5800, when);
      }
      return;
    }

    // 3/4 waltz meter: 6 eighth-note steps (1 & 2 & 3 &)
    if (beatsPerBar === 3) {
      const s = step % 6;
      if (s === 0) {
        this.playBassThump(0.28, 114, 48, when);
        this.playShaker(0.038, 5200, when);
      } else if (s === 2 || s === 4) {
        this.playRimTap(s === 2 ? 0.16 : 0.13, when);
        this.playShaker(0.032, 5600, when);
      } else {
        this.playShaker(0.018, 6000, when);
      }
      return;
    }

    // Default 4/4 (or general N/4) on 8th-note grid
    const totalSteps = beatsPerBar * 2;
    const s = step % totalSteps;
    if (s === 0) {
      this.playBassThump(0.3, 116, 46, when);
      this.playShaker(0.04, 5200, when);
    } else if (s === 2 || s === 6) {
      this.playRimTap(0.19, when);
      this.playShaker(0.034, 5400, when);
    } else if (s === 4) {
      this.playBassThump(0.21, 108, 50, when);
      this.playShaker(0.032, 5400, when);
    } else if (s === 5) {
      // Subtle acoustic ghost kick pickup
      this.playBassThump(0.12, 104, 54, when);
      this.playShaker(0.02, 5900, when);
    } else {
      this.playShaker(0.02, 5900, when);
    }
  }

  private triggerTablaStep(step: number, beatsPerBar: number, unit: number, when: number) {
    // Dadra / Kaherwa inspired tabla groove
    if (beatsPerBar === 3 || (unit === 8 && beatsPerBar === 6)) {
      // Dadra (6 steps: Dha Dhin Na | Dha Tin Na)
      const s = step % 6;
      if (s === 0) {
        this.playTablaBayan(0.3, 152, 84, when);
        this.playTablaDayan(0.18, 330, when);
      } else if (s === 1) {
        this.playTablaDayan(0.11, 345, when);
      } else if (s === 2 || s === 5) {
        this.playTablaDayan(0.16, 392, when);
      } else if (s === 3) {
        this.playTablaBayan(0.22, 142, 86, when);
        this.playTablaDayan(0.15, 330, when);
      } else {
        this.playTablaDayan(0.14, 440, when);
      }
      return;
    }

    // Kaherwa / Teental-style 8-step cycle: Dha Ge Na Ti | Na Ka Dhi Na
    const totalSteps = beatsPerBar * 2;
    const s = step % totalSteps;
    if (s === 0) {
      this.playTablaBayan(0.3, 154, 82, when);
      this.playTablaDayan(0.2, 330, when);
    } else if (s === 1 || s === 6) {
      this.playTablaBayan(0.18, 136, 86, when);
    } else if (s === 2 || s === 4 || s === 7) {
      this.playTablaDayan(s === 4 ? 0.18 : 0.14, 392, when);
    } else if (s === 3) {
      this.playTablaDayan(0.15, 466, when);
    } else {
      this.playShaker(0.018, 6000, when);
    }
  }

  private triggerClickStep(step: number, beatsPerBar: number, unit: number, when: number) {
    if (unit === 8 && beatsPerBar === 6) {
      const s = step % 6;
      if (s === 0) this.playWoodClick(1120, 0.22, when);
      else if (s === 3) this.playWoodClick(820, 0.16, when);
      else this.playWoodClick(600, 0.06, when);
      return;
    }

    const totalSteps = beatsPerBar * 2;
    const s = step % totalSteps;
    if (s === 0) {
      this.playWoodClick(1120, 0.24, when);
    } else if (s % 2 === 0) {
      this.playWoodClick(780, 0.16, when);
    } else {
      this.playWoodClick(580, 0.05, when);
    }
  }

  private playBassThump(volume: number, startFreq: number, endFreq: number, when: number) {
    if (!this.ctx || !this.destination) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, when);
    osc.frequency.exponentialRampToValueAtTime(endFreq, when + 0.09);

    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(volume, when + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.18);

    osc.connect(gain);
    gain.connect(this.destination);
    osc.start(when);
    osc.stop(when + 0.2);
  }

  private playRimTap(volume: number, when: number) {
    if (!this.ctx || !this.destination) return;

    // Woody body click
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, when);
    osc.frequency.exponentialRampToValueAtTime(125, when + 0.045);
    oscGain.gain.setValueAtTime(volume * 0.65, when);
    oscGain.gain.exponentialRampToValueAtTime(0.0001, when + 0.075);
    osc.connect(oscGain);
    oscGain.connect(this.destination);
    osc.start(when);
    osc.stop(when + 0.085);

    // Filtered brush/cajon slap transient
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1850, when);
      filter.Q.setValueAtTime(1.2, when);

      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(volume * 0.38, when);
      nGain.gain.exponentialRampToValueAtTime(0.0001, when + 0.08);

      src.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.destination);
      src.start(when);
      src.stop(when + 0.095);
    }
  }

  private playShaker(volume: number, cutoffHz: number, when: number) {
    if (!this.ctx || !this.destination || !this.noiseBuffer) return;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(cutoffHz, when);
    filter.Q.setValueAtTime(1.1, when);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(volume, when + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.055);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.destination);
    src.start(when);
    src.stop(when + 0.065);
  }

  private playTablaBayan(volume: number, startHz: number, endHz: number, when: number) {
    if (!this.ctx || !this.destination) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startHz, when);
    osc.frequency.exponentialRampToValueAtTime(endHz, when + 0.12);

    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(volume, when + 0.009);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.26);

    osc.connect(gain);
    gain.connect(this.destination);
    osc.start(when);
    osc.stop(when + 0.28);
  }

  private playTablaDayan(volume: number, freqHz: number, when: number) {
    if (!this.ctx || !this.destination) return;

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freqHz, when);
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freqHz * 1.5, when);

    const g2 = this.ctx.createGain();
    g2.gain.setValueAtTime(0.28, when);

    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(volume, when + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.16);

    osc1.connect(gain);
    osc2.connect(g2);
    g2.connect(gain);
    gain.connect(this.destination);

    osc1.start(when);
    osc2.start(when);
    osc1.stop(when + 0.18);
    osc2.stop(when + 0.18);
  }

  private playWoodClick(freqHz: number, volume: number, when: number) {
    if (!this.ctx || !this.destination) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freqHz, when);
    osc.frequency.exponentialRampToValueAtTime(freqHz * 0.72, when + 0.025);

    gain.gain.setValueAtTime(volume, when);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.042);

    osc.connect(gain);
    gain.connect(this.destination);
    osc.start(when);
    osc.stop(when + 0.055);
  }
}

export const rhythmSynth = new RhythmSynthesizer();
