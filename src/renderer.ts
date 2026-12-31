import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { buildKitchen } from './kitchen'

export function renderScene(canvas: HTMLCanvasElement, context: WebGL2RenderingContext) {
  const renderer = new T.WebGLRenderer({
    alpha: true,
    antialias: true,
    canvas,
    context,
    preserveDrawingBuffer: true,
  })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const scene = new T.Scene()
  const env = new RoomEnvironment()
  const pmrem = new T.PMREMGenerator(renderer)
  const rt = pmrem.fromScene(env, 0.055)
  scene.environment = rt.texture
  scene.environmentIntensity = 0.39
  pmrem.dispose()
  env.dispose()
  const sun = new T.DirectionalLight(0xfff2e1, 1.84)
  sun.position.set(-3.34, 6.5, 3.11)
  sun.castShadow = true
  sun.shadow.mapSize.setScalar(1536)
  sun.shadow.normalBias = 0.011
  sun.shadow.bias = -0.00022
  sun.shadow.radius = 6
  Object.assign(sun.shadow.camera, { left: -3.1, right: 3.1, bottom: -3, top: 3.1, near: 1, far: 15 })
  const edge = new T.DirectionalLight(0x9ed8ff, 1.26)
  edge.position.set(3, 3, -4)
  scene.add(sun, edge, new T.HemisphereLight(0xbad9ff, 0xcab9b2, 0.52))
  const { move, points } = buildKitchen(scene)
  const cam = new T.OrthographicCamera(-4, 4, 2, -2, 0.1, 60)
  let w = 0,
    h = 0
  const base = new T.Vector3()
  function frame(t: number, az: number, el: number, zoom: number) {
    const width = canvas.clientWidth,
      height = canvas.clientHeight
    if (!width || !height) return []
    if (width !== w || height !== h) {
      w = width
      h = height
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2, 1900 / w))
      renderer.setSize(w, h, false)
    }
    const scale = (Math.max(3.91, (5.74 * h) / w) * 0.5) / zoom
    cam.top = scale
    cam.bottom = -scale
    cam.left = (-scale * w) / h
    cam.right = -cam.left
    cam.position.setFromSphericalCoords(12, Math.PI / 2 - el, az)
    base.set(0.06, 0.977, 0)
    cam.position.add(base)
    cam.lookAt(base)
    cam.updateProjectionMatrix()
    move(t)
    renderer.render(scene, cam)
    return points.map((p, i) => {
      const v = new T.Vector3(0, [0, 0.4, 1.61, 0][i], i === 2 ? 0.47 : 0)
      p.localToWorld(v)
      v.project(cam)
      return [(1 + v.x) * 0.5 * w, (1 - v.y) * 0.5 * h]
    })
  }
  return {
    frame,
    dispose() {
      scene.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.geometry.dispose()
          o.material.map?.dispose()
          o.material.dispose()
        }
      })
      sun.shadow.dispose()
      rt.dispose()
      renderer.dispose()
    },
  }
}
