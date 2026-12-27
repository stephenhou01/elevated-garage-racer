import './ui/style.css'
import { run } from './app/GameApp'
try {
  run()
} catch (err) {
  console.error(err)
  document.getElementById('boot')!.textContent =
    '无法启动 3D 场景，请检查 WebGL 2、硬件加速和网络连接后刷新。'
}
