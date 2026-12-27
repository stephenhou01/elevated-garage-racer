import type { Game } from '../sim/game'
export class Engine {
  ctx?: AudioContext
  master?: GainNode
  motor?: OscillatorNode
  gain?: GainNode
  noise?: GainNode
  filter?: BiquadFilterNode
  echo?: GainNode
  muted = false
  last = ''
  gates = ['', '', '']
  hit = false
  level = 0
  start() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume()
      return
    }
    const Context =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext
    if (!Context) return
    const c = (this.ctx = new Context())
    this.master = c.createGain()
    this.master.connect(c.destination)
    this.echo = c.createGain()
    const delay = c.createDelay()
    delay.delayTime.value = 0.112
    this.master.connect(delay).connect(this.echo).connect(c.destination)
    this.motor = c.createOscillator()
    this.motor.type = 'triangle'
    this.gain = c.createGain()
    this.gain.gain.value = 0
    this.motor.connect(this.gain).connect(this.master)
    this.motor.start()
    const b = c.createBuffer(1, c.sampleRate, c.sampleRate),
      data = b.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    const src = c.createBufferSource()
    src.buffer = b
    src.loop = true
    this.filter = c.createBiquadFilter()
    this.noise = c.createGain()
    this.noise.gain.value = 0
    src.connect(this.filter).connect(this.noise).connect(this.master)
    src.start()
  }
  tone(
    hz: number,
    end: number,
    d: number,
    vol = 0.105,
    type: OscillatorType = 'sine',
  ) {
    const c = this.ctx!,
      osc = c.createOscillator(),
      gain = c.createGain(),
      t = c.currentTime
    osc.type = type
    osc.frequency.value = hz
    osc.frequency.exponentialRampToValueAtTime(end, t + d)
    gain.gain.value = vol
    gain.gain.exponentialRampToValueAtTime(0.0001, t + d)
    osc.connect(gain).connect(this.master!)
    osc.start()
    osc.stop(t + d)
  }
  update(g: Game) {
    if (!this.ctx) return
    const c = this.ctx,
      { car, lift: e } = g,
      v = Math.abs(car.v),
      t = c.currentTime
    this.master!.gain.setTargetAtTime(
      this.muted || g.paused ? 0 : 0.65,
      t,
      0.025,
    )
    this.echo!.gain.value = g.p.y < 0 ? 0.26 : 0
    this.motor!.frequency.setTargetAtTime(
      e.riding ? 54 + Math.abs(e.v) * 35 : 37 + v * 3 + car.throttle * 23,
      t,
      0.065,
    )
    this.gain!.gain.setTargetAtTime(
      g.actor.visible ? (e.riding ? 0.06 : 0) : 0.031 + 0.07 * car.throttle,
      t,
      0.03,
    )
    this.noise!.gain.setTargetAtTime(g.actor.visible ? 0 : v * 0.005, t, 0.04)
    this.filter!.frequency.value = g.p.y < 0 ? 1150 : 580
    if (e.state !== this.last) {
      if (e.state === 'SAG') {
        this.tone(720, 132, 0.17, 0.08, 'triangle')
        this.tone(108, 29, 0.86, 0.39)
      }
      if (e.state === 'LEVELING') this.tone(634, 630, 1)
      this.last = e.state
    }
    if (e.riding && e.display !== this.level) {
      this.tone(350, 317, 0.21)
      this.level = e.display
    }
    g.gates.forEach((gate, i) => {
      if (gate.state !== this.gates[i]) {
        if (gate.state === 'OPENING' || gate.state === 'CLOSING')
          this.tone(gate.state === 'OPENING' ? 870 : 427, 510, 0.27)
        this.gates[i] = gate.state
      }
    })
    if (!this.hit && (car.hit || car.bump))
      this.tone(car.hit ? 102 : 67, 31, 0.3, 0.22, 'sawtooth')
    this.hit = !!(car.hit || car.bump)
  }
}
