export function rudderVector(dx: number, dy: number, radius: number) {
  const scale = Math.max(radius, Math.hypot(dx, dy))
  return { x: dx / scale, y: -dy / scale }
}

export class Controls {
  keys = new Set<string>()
  private pointers = new Map<number, HTMLElement>()
  private steer = document.getElementById('steer')!
  private knob = this.steer.querySelector('span')!
  rudder = { x: 0, y: 0 }
  private held(target: HTMLElement) {
    for (const active of this.pointers.values())
      if (active === target) return true
    return false
  }
  get dragging() {
    return this.held(this.canvas)
  }
  gyro = false
  tilt = 0
  private release(id: number) {
    const target = this.pointers.get(id)
    if (!target) return
    this.pointers.delete(id)
    if (target.hasPointerCapture(id)) target.releasePointerCapture(id)
    if (!this.held(target)) target.classList.remove('held')
    if (target === this.steer) {
      this.rudder = { x: 0, y: 0 }
      this.knob.style.transform = ''
    }
  }
  clear = () => {
    this.keys.clear()
    for (const id of this.pointers.keys()) this.release(id)
    this.tilt = 0
  }
  private move(e: PointerEvent) {
    const rect = this.steer.getBoundingClientRect()
    const radius = (rect.width - this.knob.offsetWidth) / 2
    if (radius <= 0) return
    this.rudder = rudderVector(
      e.clientX - rect.left - rect.width / 2,
      e.clientY - rect.top - rect.height / 2,
      radius,
    )
    const { x, y } = this.rudder
    this.knob.style.transform = `translate(${x * radius}px, ${-y * radius}px)`
  }
  constructor(
    action: (key: string) => void,
    unlock: () => void,
    private canvas: HTMLCanvasElement,
    orbit: (dx: number) => void,
  ) {
    window.addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLSelectElement && e.code !== 'Escape') return
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault()
      this.keys.add(e.code)
      if (!e.repeat) {
        unlock()
        action(e.code)
      }
    })
    window.addEventListener('keyup', (e) => this.keys.delete(e.code))
    for (const ev of ['blur', 'orientationchange'])
      window.addEventListener(ev, this.clear)
    screen.orientation?.addEventListener('change', this.clear)
    document.addEventListener('visibilitychange', this.clear)
    window.addEventListener('deviceorientation', (e) => {
      const angle = screen.orientation?.angle || 0
      if (this.gyro)
        this.tilt = Math.max(
          -1,
          Math.min(
            1,
            (angle % 180
              ? (e.beta || 0) * (angle === 90 ? 1 : -1)
              : e.gamma || 0) / 28,
          ),
        )
    })
    document.addEventListener('pointerdown', unlock)
    document
      .querySelectorAll<HTMLButtonElement>(
        'button[data-key]:not([data-touch-direct])',
      )
      .forEach((button) => {
        button.onclick = () => action(button.dataset.key!)
      })
    const direct = document.querySelectorAll<HTMLElement>('[data-touch-direct]')
    for (const target of [canvas, ...direct]) {
      target.onpointerdown = (e) => {
        if (target === this.steer && this.held(target)) return
        target.setPointerCapture(e.pointerId)
        this.pointers.set(e.pointerId, target)
        target.classList.add('held')
        if (target === this.steer) this.move(e)
      }
      target.onpointermove = (e) => {
        if (this.pointers.get(e.pointerId) !== target) return
        if (target === this.steer) this.move(e)
        if (target === canvas) orbit(e.movementX)
      }
      target.onpointerup = (e) => this.release(e.pointerId)
      target.onpointercancel = this.clear
      // Normal pointerup also fires lostpointercapture after release.
      target.onlostpointercapture = (e) => {
        if (this.pointers.has(e.pointerId)) this.clear()
      }
    }
  }
  has(...codes: string[]) {
    for (const key of codes) if (this.keys.has(key)) return 1
    for (const target of this.pointers.values())
      if (target.dataset.key && codes.includes(target.dataset.key)) return 1
    return 0
  }
  get turn() {
    return (
      this.has('KeyD', 'ArrowRight') - this.has('KeyA', 'ArrowLeft') ||
      (this.gyro ? this.tilt : 0)
    )
  }
  get steering() {
    return this.held(this.steer) ? this.rudder.x : this.turn
  }
}
