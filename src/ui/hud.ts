import { Game, landing } from '../sim/game'
import {
  W,
  shafts,
  offPath,
  bays,
  parked,
  floor,
  floors,
  colors,
} from '../sim/worldLayout'
import { bottom, exitTop, route } from '../sim/roads'
const approach = [
  { x: W.lane / 2, z: W.start },
  ...offPath,
  { x: W.entry, z: W.top },
]
const floorRoutes = floors.map((_, i) => route.filter((q) => floor(q.y) === i))
const paths = {
  road: 'M8 3 3 21M16 3l5 18M12 4v3m0 4v3m0 4v3',
  camera: 'M3 7h4l2-3h6l2 3h4v13H3z M16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  pause: 'M8 5v14M16 5v14',
  audio: 'M3 9h4l5-5v16l-5-5H3z M16 8q4 4 0 8m3-11q7 7 0 14',
  mute: 'M3 9h4l5-5v16l-5-5H3z M16 9l6 6m0-6-6 6',
  arrow: 'M6 19v-7q0-5 5-5h8m-5-5 5 5-5 5',
  reset: 'M4 10a8 8 0 1 1 1 7M4 4v6h6',
  pedal: 'M7 3h10l2 18H5z M10 7v9m4-9v9',
}
export const icon = (name: keyof typeof paths) =>
  '<svg viewBox="0 0 24 24"><path d="' + paths[name] + '"/></svg>'
export const el = (id: string) => document.getElementById(id)!
export function setup() {
  document.body.insertAdjacentHTML(
    'beforeend',
    `
 <div id="vignette"></div>
 <div id="nav" class="glass"><div id="road">${icon('road')}</div><div><strong id="place">高架</strong><div id="next"></div></div></div>
 <div id="tools"><button id="btn-cam" data-cam-count="0" data-key="KeyC" title="切换镜头 C">${icon('camera')}</button><button id="btn-mute" data-mute-count="0" data-key="KeyV" title="声音">${icon('audio')}</button><button id="btn-pause" data-key="Escape" title="暂停 Esc">${icon('pause')}</button></div>
 <div id="signal" class="glass" hidden></div>
 <div id="display" hidden></div>
 <div id="map" class="glass"><canvas width="440" height="302" id="plan"></canvas><small>N</small><kbd>M</kbd></div>
 <div id="speed"><div id="dial"><b id="num">0</b><div><strong id="gear">D</strong><span>km/h</span></div></div><div id="rpm">${'<i></i>'.repeat(27)}</div></div>
 <div id="notice" class="glass" hidden></div>
 <div id="keys"><span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> 驾驶</span><span><kbd>空格</kbd> 手刹</span><span><kbd>E</kbd> 下车</span><span><kbd>C</kbd> 镜头</span></div>
 <div id="touch"><div id="steer" data-touch-direct="true" aria-label="方向舵" role="group"><span></span></div>
 <div id="drive"><button data-touch-direct="true" data-key="Reverse" id="btn-reverse">倒车</button><button data-touch-direct="true" data-key="Brake">刹车</button><button data-touch-direct="true" data-key="KeyW">${icon('pedal')}油门</button></div>
 <button data-touch-direct="true" data-key="Space">手刹</button><button id="btn-door" data-key="KeyE">下车</button><div id="rotate">横屏驾驶更稳</div></div>
 <div id="pause-panel" role="dialog" aria-labelledby="pause-title" hidden><section class="glass"><small>高架地库　 /　 开到 B4</small><h2 id="pause-title">已暂停</h2>
 <div data-touch-scroll="true"><label>画质<select id="quality"><option value="-1">自动</option><option value="0">流畅</option><option value="1">均衡</option><option value="2">精细</option></select></label>
 <label>车漆<select id="paint"><option>竞速红</option><option>石墨灰</option><option>珍珠白</option><option>酒红</option><option>深蓝</option><option>琥珀金</option></select></label>
 <label>显示小地图<input type="checkbox" id="showmap" checked></label><label>陀螺仪转向<input type="checkbox" id="gyro"></label><label>减弱动态效果<input type="checkbox" id="reduce"></label>
 <p>W / S 前进、刹车或倒车　 A / D 转向<br>低速按 E / F 上下车或乘梯　 M 小地图<br>松开方向键沿引导路线转弯，入弯请减速</p></div>
 <footer><button data-key="KeyR">${icon('reset')} 重置</button><button id="btn-resume" data-key="Escape">继续驾驶</button></footer></section></div>`,
  )
}
function map(g: Game) {
  const c = (el('plan') as HTMLCanvasElement).getContext('2d')!,
    p = g.p,
    n = floor(p.y),
    inside = n > 0,
    b = W.garage,
    cx = inside ? b.x + b.w / 2 : p.x,
    cz = inside ? b.z + b.d / 2 : p.z,
    cy = inside ? 151 : 222
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.clearRect(0, 0, 440, 302)
  c.save()
  c.translate(220, cy)
  const scale = inside ? 5 : 1.04
  c.scale(scale, -scale)
  c.translate(-cx, -cz)
  function line(points: { x: number; z: number }[], w: number, col: string) {
    c.strokeStyle = col
    c.lineWidth = w
    c.beginPath()
    points.forEach(({ x, z }) => c.lineTo(x, z))
    c.stroke()
  }
  if (inside) {
    const y = floors[n],
      accent = '#' + colors[n].toString(16).padStart(6, '0')
    c.strokeStyle = accent
    c.lineWidth = 0.7
    c.strokeRect(b.x, b.z, b.w, b.d)
    c.strokeStyle = '#97a9ae'
    c.fillStyle = '#79919f'
    for (const q of bays) {
      if (q.y !== y) continue
      c.strokeRect(q.x - W.bay / 2, q.z - W.depth / 2, W.bay, W.depth)
      if (parked.includes(q)) c.fillRect(q.x - 0.9, q.z - 2, 1.8, 4)
    }
    if (n === 1) {
      for (const [x, z] of [
        [W.entry, bottom],
        [W.exit, exitTop - W.length],
      ])
        c.fillRect(x - W.ramp / 2, z, W.ramp, W.top - z)
    }
    for (const q of shafts) {
      const open = q.sign > 0 ? n < 4 : n > 1
      c.beginPath()
      c.lineWidth = W.spiral
      c.strokeStyle = open ? '#79919f' : '#384150'
      c.arc(q.x, q.z, W.r, 0, Math.PI * 2)
      c.stroke()
      if (open) {
        c.save()
        c.translate(q.x, q.z)
        c.scale(1, -1)
        c.fillStyle = 'white'
        c.font = 'bold 4px Arial'
        c.textAlign = 'center'
        c.fillText((q.sign > 0 ? '↓' : '↑') + 'B' + (n + q.sign), 0, 1.5)
        c.restore()
      }
    }
    c.fillStyle = n === 4 ? '#b9fa59' : '#607583'
    c.fillRect(W.lift.x - 1.5, W.lift.z - 1.5, 3, 3)
    line(floorRoutes[n], 1.1, '#b9fa59')
  } else {
    for (let i = -3; i < 6; i++)
      for (let j = -2; j < 8; j++) {
        c.fillStyle = i < 0 ? '#354640' : '#34404b'
        c.fillRect(i * 55 + 12, j * 51, 42, 42)
      }
    line(
      [
        { x: -80, z: W.intersection },
        { x: 155, z: W.intersection },
      ],
      9,
      '#64717b',
    )
    line(approach, 13, '#84909a')
    line(approach, 10, '#384150')
    line(approach, 4, '#b9fa59')
    for (const car of g.traffic.cars)
      if (car.route === 'bridge') {
        c.fillStyle = '#f6f7fc'
        c.fillRect(car.p.x * 2 - 1.5, car.p.z, 3, 6)
      }
  }
  c.restore()
  c.save()
  c.translate(220 + (p.x - cx) * scale, cy - (p.z - cz) * scale)
  c.rotate(p.a)
  c.fillStyle = '#b9fa59'
  c.lineWidth = 5
  c.strokeStyle = '#172026'
  c.beginPath()
  c.moveTo(0, -28)
  c.lineTo(18, 15)
  c.lineTo(0, 8)
  c.lineTo(-18, 15)
  c.closePath()
  c.stroke()
  c.fill()
  c.restore()
}
export function hud(g: Game) {
  const { p, actor: a, car, lift: e } = g,
    walking = a.visible
  el('place').textContent = g.label
  el('next').textContent =
    g.label === '高架'
      ? '出口匝道　' + Math.max(0, Math.round(W.split - p.z)) + ' m'
      : p.y > 0
        ? '地面十字路口'
        : walking
          ? '直达 B4 电梯'
          : p.y < 0
            ? p.y <= -W.level * 4
              ? '已到达 B4'
              : '螺旋坡道　↓ B4'
            : '地下停车场　↓ B4'
  el('speed').hidden = walking
  const v = Math.round(Math.abs(car.v) * 3.6)
  el('num').textContent = String(v)
  el('gear').textContent = car.v < -0.01 ? 'R' : 'D'
  document
    .querySelectorAll('#rpm i')
    .forEach((o, i) => o.classList.toggle('on', i < 3 + v * 0.19))
  const signal = el('signal'),
    ns = Math.abs(Math.cos(p.a)) > 0.707
  signal.hidden =
    p.y > 3 || p.y < 0 || Math.hypot(p.x - W.entry, p.z - W.intersection) > 40
  signal.textContent =
    '● ' + (g.lights.ns === ns ? '绿灯' : '红灯') + '　' + g.lights.left + ' s'
  signal.style.color = g.lights.ns === ns ? '#b8fc65' : '#ff7267'
  const near = walking && landing(p),
    hint = near
      ? e.state === 'BOARDING'
        ? e.y
          ? '按 E 返回出口厅'
          : '按 E 直达 B4'
        : '按 E 呼叫电梯'
      : walking
        ? a.nearby(car.p)
          ? '按 E 上车'
          : ''
        : g.gates.some((o) => o.senses(p))
          ? '闸机开启'
          : g.label === '高架' && g.time > 1 && g.time < 4
            ? 'WASD 或屏幕踏板驾驶 · 靠近地库入口'
            : ''
  el('notice').textContent = g.timer > 0 ? g.message : hint
  el('notice').hidden = e.riding || !el('notice').textContent
  el('display').hidden = !e.riding
  el('display').textContent =
    (e.down ? '▼  ' : '▲  ') + (e.display ? 'B' + e.display : '1F')
  el('keys').hidden = walking || v > 4
  el('touch').hidden = e.riding
  const pedal = document.querySelector('[data-key="KeyW"]')!
  if (pedal.textContent !== (walking ? '前进' : '油门')) {
    pedal.innerHTML = walking ? '前进' : icon('pedal') + '油门'
    document.querySelector('[data-key="Brake"]')!.textContent = walking
      ? '后退'
      : '刹车'
  }
  el('btn-reverse').hidden = walking
  document.querySelector<HTMLElement>('[data-key="Space"]')!.hidden = walking
  el('btn-door').textContent =
    a.mode === 'EXITING'
      ? '下车中'
      : a.mode === 'ENTERING'
        ? '上车中'
        : near
          ? '乘梯'
          : walking
            ? '上车'
            : '下车'
  if (!el('map').hidden) map(g)
}
