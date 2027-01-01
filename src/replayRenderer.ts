import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import type { Geometry, Frame } from './replayData'

type Vec = [number, number, number]
const xyz = (v: ArrayLike<number>) => new T.Vector3(v[0], v[1], v[2])
function pose(body: T.Object3D, row: ArrayLike<number>, i = 0) {
  body.position.set(row[i], row[i + 1], row[i + 2])
  body.quaternion.set(row[i + 4], row[i + 5], row[i + 6], row[i + 3])
}
function metal(color: number, metalness = 0, roughness = 0.54) {
  return new T.MeshStandardMaterial({ color, metalness, roughness })
}
function mesh(parent: T.Object3D, g: T.BufferGeometry, m: T.Material, pos: Vec = [0, 0, 0]) {
  const o = new T.Mesh(g, m)
  o.position.set(...pos)
  o.castShadow = o.receiveShadow = true
  parent.add(o)
  return o
}
function box(parent: T.Object3D, pos: Vec, size: Vec, m: T.Material) {
  return mesh(parent, new T.BoxGeometry(...size), m, pos)
}
function cylinder(parent: T.Object3D, pos: Vec, r: number, h: number, m: T.Material) {
  const o = mesh(parent, new T.CylinderGeometry(r, r, h, 48), m, pos)
  o.rotation.x = Math.PI / 2
  return o
}
// Procedural surfaces for the simplified kitchen. The geometry uses the measured shelf heights.
function finish(color: number, wood = false) {
  const material = metal(color, 0.06, wood ? 0.62 : 0.39)
  const ctx = document.createElement('canvas').getContext('2d')!
  const n = 512
  ctx.canvas.width = ctx.canvas.height = n
  const pixels = ctx.createImageData(n, n)
  let seed = 1
  function sample() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  for (let y = 0; y < n; y++) {
    const v = 230 + sample() * 22
    for (let x = 0; x < n; x++) {
      const j = 4 * (x + y * n)
      const wave = 8 * Math.sin(y * 1.3 + 2 * Math.cos(x * 0.009) + 0.7 * Math.sin(x * 0.019))
      const light = wood ? v + wave - 6 + 6 * sample() : sample() > 0.99 ? 176 : 223 + 32 * sample()
      pixels.data.set([light, light, light, 255], j)
    }
  }
  ctx.putImageData(pixels, 0, 0)
  material.map = new T.CanvasTexture(ctx.canvas)
  material.map.colorSpace = T.SRGBColorSpace
  material.map.anisotropy = 4
  return material
}
function build(scene: T.Scene, geometry: Geometry, buffer: ArrayBuffer) {
  const groups = geometry.names.map((name) => {
    const g = new T.Group()
    g.name = name
    scene.add(g)
    return g
  })
  const group = (name: string) => groups[geometry.names.indexOf(name)]
  const steel = metal(0xb6c8d2, 0.71, 0.28),
    white = metal(0xe3ebf2, 0.12, 0.28),
    dark = metal(0x202838, 0.32, 0.4),
    blue = metal(0x47cabd, 0.4)
  for (const part of geometry.meshes) {
    const parent = groups[part.body]
    if ('cylinder' in part) {
      const [r, h] = part.cylinder
      const pivot = new T.Group()
      parent.add(pivot)
      pose(pivot, part.pose)
      cylinder(pivot, [0, 0, 0], r, 2 * h, steel)
    } else {
      const { vertices, indices, offset, color } = part
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.BufferAttribute(new Float32Array(buffer, offset, vertices), 3))
      g.setIndex(new T.BufferAttribute(new Uint32Array(buffer, offset + vertices * 4, indices), 1))
      g.computeVertexNormals()
      const m =
        color[2] - color[0] > 0.25
          ? blue
          : color[0] < 0.4 || parent.name.includes('finger')
            ? dark
            : color[0] > 0.7
              ? white
              : steel
      mesh(parent, g, m)
    }
  }
  const can = group('obj_main')
  cylinder(can, [0, 0, 0], 0.02955, 0.061, metal(0xff812d, 0.22, 0.32))
  for (const s of [-1, 1]) {
    cylinder(can, [0, 0, s * 0.0305], 0.0298, 0.002, steel)
    cylinder(can, [0, 0, s * 0.02], 0.0297, 0.0025, metal(0xffdc8b))
  }
  cylinder(can, [0, 0, 0.0317], 0.024, 0.0007, steel)
  const tab = mesh(can, new T.TorusGeometry(0.006, 0.0015, 8, 20), dark, [0, 0.006, 0.0323])
  tab.scale.y = 1.5
  for (let i = 0; i < 3; i++) {
    const label = mesh(can, new T.CircleGeometry(0.011, 32), metal(0xffe9a4), [
      0.029 * Math.sin(i * 2.094),
      -0.029 * Math.cos(i * 2.094),
      0,
    ])
    label.rotation.order = 'ZXY'
    label.rotation.x = Math.PI / 2
    label.rotation.z = i * 2.094
  }
  const bread = group('distr_cab_main')
  mesh(bread, new T.SphereGeometry(1, 32, 20), metal(0xcd8745)).scale.set(0.045, 0.043, 0.021)
  for (const x of [-0.016, 0, 0.016])
    mesh(bread, new T.SphereGeometry(1, 20, 12), metal(0xefbc76), [x, 0, 0.017]).scale.set(
      0.003,
      0.023,
      0.003,
    )
  const carrot = group('distr_counter_main')
  mesh(carrot, new T.CylinderGeometry(0.021, 0.006, 0.142, 24), metal(0xe27d2c))
  cylinder(carrot, [0, 0.076, 0], 0.01, 0.014, metal(0x709c40)).rotation.x = 0
  // Cutaway of layout 24. Units are metres, world +Z up.
  const veneer = finish(0xb98354, true),
    trim = finish(0xe4b282, true),
    wood = finish(0x946e50, true)
  const stone = finish(0xb1bdc8),
    slate = metal(0x354c62, 0.15),
    edge = metal(0x435970, 0.17)
  box(scene, [2.5, -0.325, 0.905], [2.04, 0.65, 0.03], stone)
  box(scene, [2.5, -0.322, 0.478], [2.025, 0.635, 0.826], dark)
  box(scene, [2.5, -0.295, 0.034], [1.97, 0.565, 0.068], dark)
  for (const x of [1.742, 2.248, 2.752, 3.258]) {
    for (const [z, h] of [
      [0.39, 0.63],
      [0.8, 0.175],
    ]) {
      box(scene, [x, -0.644, z], [0.497, 0.026, h], slate)
      box(scene, [x, -0.672, z + h / 2 - 0.05], [0.16, 0.028, 0.012], steel)
    }
  }
  const cab = new T.Group()
  scene.add(cab)
  for (const z of [1.395, 2.285]) box(cab, [2.5, -0.185, z], [0.6, 0.37, 0.03], veneer)
  box(cab, [2.5, -0.015, 1.84], [0.54, 0.03, 0.86], wood)
  for (const x of [2.215, 2.785]) box(cab, [x, -0.185, 1.84], [0.03, 0.37, 0.86], veneer)
  for (const z of [1.692, 1.988]) box(cab, [2.5, -0.195, z], [0.54, 0.33, 0.03], trim)
  box(cab, [2.5, -0.343, 1.378], [0.55, 0.019, 0.006], new T.MeshBasicMaterial({ color: 0xffedc5 }))
  const door = group('cab_3_main_group_door_main')
  box(door, [0, 0, 0], [0.597, 0.03, 0.917], veneer)
  for (const side of [-1, 1]) {
    box(door, [side * 0.274, 0, 0], [0.049, 0.037, 0.917], wood)
    box(door, [0, 0, side * 0.435], [0.5, 0.037, 0.047], wood)
    box(door, [0, side * 0.015, 0], [0.464, 0.003, 0.736], trim)
  }
  const handle = group('cab_3_main_group_door_handle_main')
  cylinder(handle, [0, 0, 0], 0.011, 0.232, steel)
  for (const z of [-0.088, 0.088]) box(handle, [0, 0.012, z], [0.015, 0.025, 0.015], steel)
  box(scene, [2.5, 0.016, 1.6], [2.04, 0.026, 1.42], slate)
  const tile = metal(0x637c8e, 0.06, 0.31)
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 4; j++) {
      box(scene, [1.6075 + i * 0.255, -0.003, 0.98 + j * 0.12], [0.251, 0.012, 0.116], tile)
    }
  for (const x of [1.66, 2.02, 2.98, 3.34]) {
    box(scene, [x, -0.156, 1.84], [0.356, 0.316, 0.91], slate)
    box(scene, [x, -0.322, 1.84], [0.351, 0.02, 0.908], edge)
    box(scene, [x, -0.346, 1.703], [0.012, 0.028, 0.17], steel)
  }
  // A thin luminous outline marks the destination shelf, not the success test.
  const line = new T.LineBasicMaterial({ color: 0x52f4cf })
  const target = new T.Line(
    new T.BufferGeometry().setFromPoints(
      [
        [2.23, -0.371, 1.45],
        [2.23, -0.371, 1.41],
        [2.77, -0.371, 1.41],
        [2.77, -0.371, 1.45],
      ].map(xyz),
    ),
    line,
  )
  scene.add(target)
  const grid = new T.GridHelper(10, 50, 0x456374, 0x344d63)
  grid.rotation.x = Math.PI / 2
  grid.position.set(2.5, -0.5, 0)
  scene.add(grid)
  return groups
}

export function makeReplay(canvas: HTMLCanvasElement, geometry: Geometry, buffer: ArrayBuffer) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const scene = new T.Scene()
  scene.fog = new T.FogExp2(0x101c28, 0.105)
  const room = new RoomEnvironment(),
    map = new T.PMREMGenerator(renderer)
  const env = map.fromScene(room, 0.05)
  scene.environment = env.texture
  scene.environmentIntensity = 0.44
  map.dispose()
  room.dispose()
  const sun = new T.DirectionalLight(0xffeedc, 2.35)
  sun.position.set(-0.7, -3.7, 5)
  sun.target.position.set(2.5, -0.5, 1.2)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, {
    left: -1.52,
    right: 1.52,
    top: 1.52,
    bottom: -1.52,
    near: 0.2,
    far: 10,
  })
  sun.shadow.normalBias = 0.0024
  sun.shadow.bias = -0.0003
  sun.shadow.mapSize.setScalar(1024)
  const rim = new T.DirectionalLight(0x9bceff, 1.72)
  rim.position.set(1, 2, 3)
  scene.add(sun, sun.target, rim, new T.HemisphereLight(0xdaebff, 0x647489, 1.05))
  const groups = build(scene, geometry, buffer)
  const camera = new T.PerspectiveCamera(33, 1, 0.012, 22)
  camera.up.set(0, 0, 1)
  const controls = new OrbitControls(camera, canvas)
  controls.minDistance = 0.19
  controls.maxDistance = 5
  controls.maxPolarAngle = Math.PI * 0.93
  controls.zoomToCursor = true
  let path: Frame[] | undefined
  const trail = new T.Line(
    new T.BufferGeometry(),
    new T.LineDashedMaterial({
      color: 0x54ffdd,
      dashSize: 0.017,
      gapSize: 0.009,
      transparent: true,
      opacity: 0.92,
    }),
  )
  scene.add(trail)
  const draw = () => renderer.render(scene, camera)
  let view = 0
  function preset(which: number) {
    view = which
    const can = path?.[0].obj
    const start = can ? xyz(can) : new T.Vector3(2.61, -0.3, 0.95)
    const centers = [
      new T.Vector3(2.5, -0.61, 1.26),
      start.add(new T.Vector3(0, 0, 0.062)),
      new T.Vector3(2.48, -0.32, 1.51),
    ]
    const offsets = [
      [-1.59, -1.41, 0.68],
      [-0.28, -0.51, 0.27],
      [-0.31, -0.78, 0.143],
    ]
    controls.target.copy(centers[which])
    camera.position
      .copy(controls.target)
      .add(xyz(offsets[which]).multiplyScalar(Math.max(1, 1.19 / camera.aspect)))
    controls.update()
    draw()
  }
  const observer = new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = canvas
    if (!h || !w) return
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setSize(w, h, false)
    preset(view)
  })
  observer.observe(canvas)
  controls.addEventListener('change', draw)
  return {
    preset,
    update(frames: Frame[], i: number, show: boolean) {
      const current = frames[i]
      groups.forEach((g, j) => pose(g, current.data, j * 7))
      if (path !== frames) {
        path = frames
        trail.geometry.dispose()
        trail.geometry = new T.BufferGeometry().setFromPoints(frames.map((f) => xyz(f.eef)))
        trail.computeLineDistances()
        if (view === 1) preset(view)
      }
      trail.visible = show
      draw()
    },
    dispose() {
      observer.disconnect()
      controls.dispose()
      scene.traverse((o) => {
        if (o instanceof T.Mesh || o instanceof T.Line) {
          o.geometry.dispose()
          o.material.map?.dispose()
          o.material.dispose()
        }
      })
      env.dispose()
      sun.shadow.dispose()
      renderer.dispose()
    },
  }
}
