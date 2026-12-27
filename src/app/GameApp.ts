import { Game } from '../sim/game'
import { View } from '../render/view'
import { paints } from '../render/car'
import { Engine } from '../audio/engine'
import { Controls } from '../input/controls'
import { el, setup, hud, icon } from '../ui/hud'
export function run() {
  const g = new Game(),
    v = new View(g),
    sound = new Engine()
  setup()
  const pause = (on: boolean) => {
    g.paused = on
    el('pause').hidden = !on
    sound.update(g)
  }
  function action(code: string) {
    if (code === 'Escape') {
      pause(!g.paused)
      return
    }
    if (code === 'KeyR') {
      g.reset()
      pause(false)
    }
    if (g.paused) return
    switch (code) {
      case 'KeyC':
        v.mode = (v.mode + 1) % 4
        break
      case 'KeyE':
        g.interact(!!input.has('Space'))
        break
      case 'KeyM':
        showmap.checked = !showmap.checked
        el('map').hidden = !showmap.checked
        break
      case 'KeyV':
        sound.muted = !sound.muted
        el('audio').innerHTML = icon(sound.muted ? 'mute' : 'audio')
        break
    }
  }
  const input = new Controls(action, () => sound.start())
  const quality = el('quality') as HTMLSelectElement,
    paint = el('paint') as HTMLSelectElement
  quality.onchange = () => (v.lock = Number(quality.value))
  paint.onchange = () => v.hero.paint.color.setHex(paints[paint.selectedIndex])
  const gyro = el('gyro') as HTMLInputElement,
    reduce = el('reduce') as HTMLInputElement
  g.lift.reduced = reduce.checked = matchMedia(
    '(prefers-reduced-motion: reduce)',
  ).matches
  reduce.onchange = () => (g.lift.reduced = reduce.checked)
  gyro.onchange = async () => {
    try {
      const api = DeviceOrientationEvent as typeof DeviceOrientationEvent & {
        requestPermission?: () => Promise<string>
      }
      if (
        gyro.checked &&
        api.requestPermission &&
        (await api.requestPermission()) !== 'granted'
      )
        gyro.checked = false
    } catch {
      gyro.checked = false
    }
    input.gyro = gyro.checked
  }
  const showmap = el('showmap') as HTMLInputElement
  showmap.onchange = () => (el('map').hidden = !showmap.checked)
  el('map').onclick = () => action('KeyM')
  const canvas = v.renderer.domElement
  let drag = false
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    drag = true
  }
  canvas.onpointermove = (e) => {
    if (drag && !g.paused) v.orbit -= e.movementX * 0.006
  }
  canvas.onlostpointercapture = () => (drag = false)
  let autoPaused = false
  document.addEventListener('visibilitychange', () => {
    drag = false
    if (document.hidden) {
      if (!g.paused) {
        autoPaused = true
        pause(true)
      }
    } else {
      prev = performance.now()
      acc = 0
      if (autoPaused) {
        autoPaused = false
        pause(false)
        if (sound.ctx) sound.start()
      }
    }
  })
  let prev = performance.now(),
    acc = 0
  function frame(now: number) {
    const dt = Math.max(0, (now - prev) / 1000)
    prev = now
    if (!g.paused) {
      acc += Math.min(0.15, dt)
      while (acc >= 1 / 60) {
        g.tick(
          1 / 60,
          input.has('KeyW', 'ArrowUp'),
          input.has('KeyS', 'ArrowDown'),
          input.turn,
          !!input.has('Space'),
        )
        acc -= 1 / 60
      }
      if (!drag) v.orbit *= Math.exp(-dt * 6)
      hud(g)
      v.draw(dt)
      sound.update(g)
    }
    requestAnimationFrame(frame)
  }
  if (import.meta.env.DEV) Object.assign(window, { g, v, hud })
  frame(prev)
  el('boot').remove()
}
