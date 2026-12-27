export class Lights {
  time = 0
  tick(dt: number, paused = false) {
    if (!paused) this.time = (this.time + dt) % 20
  }
  get phase() {
    return (Math.round(this.time * 1e7) / 1e7) % 20
  }
  get ns() {
    return this.phase < 10
  }
  get left() {
    return Math.ceil(10 - (this.phase % 10))
  }
}
