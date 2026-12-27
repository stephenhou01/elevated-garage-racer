export class Controls {
  keys = new Set<string>()
  pointers = new Map<number, string>()
  gyro = false
  tilt = 0
  constructor(action: (key: string) => void, unlock: () => void) {
    const clear = () => {
      this.keys.clear()
      this.pointers.clear()
      this.tilt = 0
      document
        .querySelectorAll('.held')
        .forEach((b) => b.classList.remove('held'))
    }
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
      window.addEventListener(ev, clear)
    document.addEventListener('visibilitychange', clear)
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
      .querySelectorAll<HTMLButtonElement>('button[data-key]')
      .forEach((b) => {
        const key = b.dataset.key!
        b.onpointerdown = (e) => {
          b.setPointerCapture(e.pointerId)
          this.pointers.set(e.pointerId, key)
          b.classList.add('held')
          action(key)
        }
        b.onlostpointercapture =
          b.onpointercancel =
          b.onpointerup =
            (e) => {
              this.pointers.delete(e.pointerId)
              b.classList.remove('held')
            }
      })
  }
  has(...codes: string[]) {
    return codes.some(
      (k) => this.keys.has(k) || [...this.pointers.values()].includes(k),
    )
      ? 1
      : 0
  }
  get turn() {
    return (
      this.has('KeyD', 'ArrowRight') - this.has('KeyA', 'ArrowLeft') ||
      (this.gyro ? this.tilt : 0)
    )
  }
}
