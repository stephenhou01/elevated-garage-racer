import { Game, landing } from '../sim/game'
import { W, shafts, offPath, bays } from '../sim/worldLayout'
import { route } from '../sim/roads'
const paths = {
  road: 'M8 3 3 21M16 3l5 18M12 4v3m0 4v3m0 4v3',
  camera: 'M3 7h4l2-3h6l2 3h4v13H3z M16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  pause: 'M8 5v14M16 5v14',
  audio: 'M3 9h4l5-5v16l-5-5H3z M16 8q4 4 0 8m3-11q7 7 0 14',
  mute: 'M3 9h4l5-5v16l-5-5H3z M16 9l6 6m0-6-6 6',
  arrow: 'M6 19v-7q0-5 5-5h8m-5-5 5 5-5 5',
  left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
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
 <div id="tools"><button data-key="KeyC" title="切换镜头 C">${icon('camera')}</button><button id="audio" data-key="KeyV" title="声音">${icon('audio')}</button><button data-key="Escape" title="暂停 Esc">${icon('pause')}</button></div>
 <div id="signal" class="glass" hidden></div>
 <div id="display" hidden></div>
 <div id="map" class="glass"><canvas width="440" height="302" id="plan"></canvas><small>N</small><kbd>M</kbd></div>
 <div id="speed"><div id="dial"><b id="num">0</b><div><strong id="gear">D</strong><span>km/h</span></div></div><div id="rpm">${'<i></i>'.repeat(27)}</div></div>
 <div id="notice" class="glass" hidden></div>
 <div id="keys"><span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> 驾驶</span><span><kbd>空格</kbd> 手刹</span><span><kbd>E</kbd> 下车</span><span><kbd>C</kbd> 镜头</span></div>
 <div id="touch"><div id="steer"><button data-key="KeyA">${icon('left')}</button><button data-key="KeyD">${icon('right')}</button></div>
 <div id="drive"><button data-key="KeyS">刹车</button><button data-key="KeyW">${icon('pedal')}油门</button></div>
 <button data-key="Space">手刹</button><button data-key="KeyE">下车</button><div id="rotate">横屏驾驶更稳</div></div>
 <div id="pause" hidden><section class="glass"><small>高架地库　 /　 开到 B4</small><h2>已暂停</h2>
 <label>画质<select id="quality"><option value="-1">自动</option><option value="0">流畅</option><option value="1">均衡</option><option value="2">精细</option></select></label>
 <label>车漆<select id="paint"><option>墨绿</option><option>石墨灰</option><option>珍珠白</option><option>酒红</option><option>深蓝</option><option>琥珀金</option></select></label>
 <label>显示小地图<input type="checkbox" id="showmap" checked></label><label>陀螺仪转向<input type="checkbox" id="gyro"></label><label>减弱动态效果<input type="checkbox" id="reduce"></label>
 <p>W / S 前进、刹车或倒车　 A / D 转向<br>停稳按 E 上下车或乘梯　 M 小地图<br>松开方向键沿引导路线转弯，入弯请减速</p>
 <footer><button data-key="KeyR">${icon('reset')} 重置</button><button data-key="Escape">继续驾驶</button></footer></section></div>`,
  )
}
function map(g: Game) {
  const c = (el('plan') as HTMLCanvasElement).getContext('2d')!,
    p = g.p,
    inside = p.y < -0.6
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.clearRect(0, 0, 440, 302)
  c.save()
  c.translate(220, 222)
  const scale = inside ? 5 : 1.04
  c.scale(scale, -scale)
  c.translate(-p.x, -p.z)
  function line(points: { x: number; z: number }[], w: number, col: string) {
    c.strokeStyle = col
    c.lineWidth = w
    c.beginPath()
    points.forEach(({ x, z }) => c.lineTo(x, z))
    c.stroke()
  }
  if (inside) {
    const b = W.garage
    c.strokeStyle = '#97a9ae'
    c.lineWidth = 0.7
    c.strokeRect(b.x, b.z, b.w, b.d)
    for (const q of bays.slice(0, 36))
      c.strokeRect(q.x - 1.25, q.z - 2.6, 2.5, 5.3)
    for (const q of shafts) {
      c.beginPath()
      c.lineWidth = 3.6
      c.strokeStyle = '#607583'
      c.arc(q.x, q.z, W.r, 0, 7)
      c.stroke()
    }
    c.fillStyle = '#fff'
    c.fillRect(W.lift.x - 1, W.lift.z - 1, 2, 2)
  } else {
    for (let i = -3; i < 6; i++)
      for (let j = -2; j < 8; j++) {
        c.fillStyle = i < 0 ? '#354640' : '#34404b'
        c.fillRect(i * 55 + 12, j * 51, 42, 42)
      }
    line(
      [
        { x: -80, z: 196 },
        { x: 155, z: 196 },
      ],
      9,
      '#64717b',
    )
    line(
      [{ x: 0, z: -90 }, { x: 0, z: 176 }, ...offPath, { x: 28, z: 158 }],
      13,
      '#84909a',
    )
    line(
      [{ x: 0, z: -90 }, { x: 0, z: 176 }, ...offPath, { x: 28, z: 158 }],
      10,
      '#384150',
    )
  }
  line(route, inside ? 1.26 : 3.25, '#b9fa59')
  if (!inside) {
    line(
      [{ x: 0, z: -40 }, { x: 0, z: 176 }, ...offPath, { x: 28, z: 158 }],
      4,
      '#b9fa59',
    )
    for (const car of g.traffic.cars)
      if (car.route === 'bridge') {
        c.fillStyle = '#f6f7fc'
        c.fillRect(car.p.x * 2 - 1.5, car.p.z, 3, 6)
      }
  }
  c.restore()
  c.save()
  c.translate(220, 222)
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
        ? Math.hypot(p.x - car.p.x, p.z - car.p.z) < 2.7
          ? '按 E 上车'
          : ''
        : g.gates.some((o) => o.senses(p))
          ? '闸机开启'
          : g.time > 1 && g.time < 4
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
    document.querySelector('[data-key="KeyS"]')!.textContent = walking
      ? '后退'
      : '刹车'
  }
  document.querySelector('[data-key="KeyE"]')!.textContent = near
    ? '乘梯'
    : walking
      ? '上车'
      : '下车'
  if (!el('map').hidden) map(g)
}
