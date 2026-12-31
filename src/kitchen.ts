import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const V = T.Vector3,
  pi = Math.PI
type Surface = string | T.Material

// Materials are shared within a scene, then disposed when the reader changes lessons.
export function buildKitchen(scene: T.Scene) {
  const root = new T.Group()
  scene.add(root)
  const palette = new Map<string, T.Material>()
  function material(c: Surface) {
    if (typeof c !== 'string') return c
    if (!palette.has(c)) palette.set(c, new T.MeshStandardMaterial({ color: c, roughness: 0.69 }))
    return palette.get(c)!
  }
  function group(p: T.Object3D, x = 0, y = 0, z = 0) {
    const g = new T.Group()
    g.position.set(x, y, z)
    p.add(g)
    return g
  }
  function mesh(parent: T.Object3D, geo: T.BufferGeometry, c: Surface, x: number, y: number, z: number) {
    const mat = material(c)
    if (mat instanceof T.MeshStandardMaterial) {
      mat.vertexColors = true
      const pos = geo.attributes.position
      const rgb = new Float32Array(pos.count * 3)
      geo.computeBoundingBox()
      const { min, max } = geo.boundingBox!
      for (let i = 0; i < pos.count; i++) {
        const height = (pos.getY(i) - min.y) / (max.y - min.y || 1)
        const depth = (pos.getZ(i) - min.z) / (max.z - min.z || 1)
        const u = (pos.getX(i) - min.x) / (max.x - min.x || 1)
        const amount = 0.54 + 0.42 * height + 0.17 * depth - 0.12 * u
        rgb.set([amount, amount, amount + (1 - height) * 0.043], i * 3)
      }
      geo.setAttribute('color', new T.BufferAttribute(rgb, 3))
    }
    const m = new T.Mesh(geo, mat)
    parent.add(m)
    m.position.set(x, y, z)
    m.castShadow = true
    m.receiveShadow = true
    return m
  }
  function box(
    p: T.Object3D,
    c: Surface,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r = 0.008,
  ) {
    return mesh(
      p,
      r ? new RoundedBoxGeometry(w, h, d, r > 0.04 ? 3 : 1, r) : new T.BoxGeometry(w, h, d),
      c,
      x,
      y,
      z,
    )
  }
  function cyl(p: T.Object3D, c: Surface, x: number, y: number, z: number, r: number, h: number, b = r) {
    return mesh(p, new T.CylinderGeometry(r, b, h, 32), c, x, y, z)
  }
  function oval(p: T.Object3D, c: Surface, x: number, y: number, z: number, w: number, h = w, d = w) {
    const m = mesh(p, new T.SphereGeometry(1, 32, 20), c, x, y, z)
    m.scale.set(w, h, d)
    return m
  }
  function pipe(p: T.Object3D, c: Surface, points: number[][], r: number) {
    const path = new T.CatmullRomCurve3(points.map(([x, y, z]) => new V(x, y, z)))
    return mesh(p, new T.TubeGeometry(path, 32, r, 10, false), c, 0, 0, 0)
  }
  let seed = 4
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  function texture(fn: (ctx: CanvasRenderingContext2D) => void) {
    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = 512
    fn(canvas.getContext('2d')!)
    const tex = new T.CanvasTexture(canvas)
    tex.colorSpace = T.SRGBColorSpace
    return tex
  }
  function wood(base: string, alpha: number) {
    const map = texture((ctx) => {
      ctx.fillStyle = base
      ctx.fillRect(0, 0, 512, 512)
      for (let i = 0; i < 3500; i++) {
        ctx.globalAlpha = rnd() * alpha
        ctx.strokeStyle = rnd() > 0.55 ? '#fff6d6' : '#492509'
        const x = rnd() * 512,
          y = rnd() * 900 - 420
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.quadraticCurveTo(x + 1, y + 250, x + rnd() * 4, y + rnd() * 680)
        ctx.stroke()
      }
    })
    return new T.MeshStandardMaterial({ map })
  }
  const oak = wood('#c4996b', 0.125),
    plank = wood('#b39372', 0.145)
  const black = '#131923',
    ink = '#29343c',
    slate = '#465260',
    white = '#ecf1f6'
  const steel = new T.MeshStandardMaterial({ color: '#b4c2cd', metalness: 0.52, roughness: 0.31 })
  const alu = new T.MeshStandardMaterial({ color: '#dce2e6', metalness: 0.37, roughness: 0.24 })
  const lamp = new T.MeshBasicMaterial({ color: '#fff1bb' })
  const light = new T.MeshBasicMaterial({ color: '#44ffec' })
  const contactMap = texture((ctx) => {
    const g = ctx.createRadialGradient(256, 256, 0, 256, 256, 256)
    g.addColorStop(0, 'rgba(0,0,0,0.75)')
    g.addColorStop(0.48, 'rgba(0,0,0,0.34)')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 512, 512)
  })
  function shade(p: T.Object3D, x: number, y: number, z: number, w: number, d: number, a = 0.8) {
    const shadow = mesh(
      p,
      new T.PlaneGeometry(w, d),
      new T.MeshBasicMaterial({ map: contactMap, transparent: true, depthWrite: false, opacity: a }),
      x,
      y + 0.003,
      z,
    )
    shadow.rotation.x = -pi / 2
    shadow.castShadow = false
    shadow.receiveShadow = false
    return shadow
  }

  // Cutaway floor and toe kicks.
  box(root, ink, 0, -0.085, 0, 4.76, 0.15, 2.9, 0.04)
  box(root, '#318484', 0, -0.116, 0, 4.765, 0.013, 2.905, 0.006)
  box(root, '#887562', 0, -0.03, 0, 4.74, 0.04, 2.88)
  for (let i = 0; i < 17; i++) {
    const x = (i - 8) * 0.278
    const split = 0.85 * Math.sin(i * 173.7)
    for (const end of [-1, 1]) {
      box(root, plank, x, -0.01, (split + end * 1.44) / 2, 0.277, 0.02, 1.437 - split * end, 0.002)
    }
  }
  box(root, '#928a78', 0.07, 1.09, -1.389, 4.12, 2.19, 0.097)
  box(root, ink, -0.31, 0.45, -0.97, 3.42, 0.84, 0.625)
  box(root, slate, -0.31, 0.5, -0.99, 3.42, 0.76, 0.69)
  shade(root, -0.29, 0, -0.6, 5.45, 1.18)
  const handle = (p: T.Object3D, x: number, y: number, z: number, w: number) => {
    box(p, black, x, y, z + 0.035, w, 0.025, 0.026)
    for (const k of [-1, 1]) box(p, black, x + k * w * 0.4, y, z + 0.014, 0.02, 0.019, 0.04)
  }
  function doors(x: number, w: number, n: number, y: number, h: number, z: number, c: Surface) {
    for (let i = 0; i < n; i++) {
      const a = x + w * ((i + 0.5) / n - 0.5)
      box(root, c, a, y, z, w / n - 0.008, h, 0.044)
      handle(root, a, y + h * 0.37, z + 0.022, 0.17)
    }
  }
  doors(-1.195, 1.65, 3, 0.5, 0.745, -0.614, '#566570')
  for (let i = 0; i < 3; i++) doors(0.889, 1.015, 2, 0.244 + i * 0.254, 0.246, -0.614, '#566570')
  box(root, '#dad2c5', -0.31, 0.91, -0.96, 3.51, 0.073, 0.804, 0.014)
  // Subway tile splashback.
  const tile = ['#c8c9be', '#d9d7cb', '#cccabc', '#e3ded0']
  for (let j = 0; j < 6; j++)
    for (let i = 0; i < 12; i++) {
      const x = -2.01 + i * 0.284
      box(
        root,
        tile[Math.floor(rnd() * 4)],
        x + 0.142,
        1.008 + j * 0.124,
        -1.332,
        0.28,
        0.121,
        0.03,
        0.003,
      )
    }
  box(root, oak, 0.249, 1.892, -1.138, 2.297, 0.68, 0.426)
  box(root, '#77503b', -1.463, 1.887, -1.31, 1.12, 0.67, 0.056)
  for (const x of [-2, -0.935]) box(root, oak, x, 1.89, -1.149, 0.044, 0.679, 0.432)
  for (const y of [1.574, 1.887, 2.209]) box(root, oak, -1.474, y, -1.15, 1.1, 0.046, 0.431)
  for (let i = 0; i < 3; i++) {
    const x = -1.84 + i * 0.224
    cyl(root, [white, '#9daad2', '#fff2ce'][i], x, 1.698, -1.098, 0.092, 0.191)
    cyl(root, '#765737', x, 1.806, -1.098, 0.095, 0.028)
    shade(root, x, 1.6, -1.11, 0.33, 0.33)
  }
  for (let j = 0; j < 3; j++) {
    cyl(root, '#e8efee', -1.15, 1.626 + j * 0.048, -1.105, 0.115, 0.065, 0.078)
    cyl(root, white, -1.708, 1.964 + j * 0.053, -1.105, 0.148, 0.064, 0.121)
  }
  for (let j = 0; j < 4; j++) {
    box(
      root,
      ['#876353', '#9f4e2c', '#414749', '#bca47a'][j],
      -1.371 + j * 0.068,
      2.046,
      -1.132,
      0.062,
      0.269,
      0.209,
    )
  }
  for (const x of [-0.597, 0.541, 1.11]) {
    box(root, oak, x, 1.892, -0.914, 0.558, 0.678, 0.043)
    box(root, '#403e38', x, 1.578, -0.892, 0.18, 0.009, 0.013)
  }
  // Recessed microwave and oven with dials and reflective doors.
  function appliance(x: number, y: number, z: number, w: number, h: number) {
    box(root, black, x, y, z, w, h, 0.12, 0.018)
    box(root, steel, x, y + h * 0.392, z + 0.059, w - 0.014, h * 0.196, 0.02)
    box(root, '#0c1119', x, y - 0.06 * h, z + 0.065, w * 0.89, h * 0.59, 0.01)
    box(root, '#283039', x, y - 0.09 * h, z + 0.072, w * 0.75, h * 0.42, 0.008)
    box(root, alu, x, y + 0.23 * h, z + 0.102, w * 0.84, 0.036, 0.05)
    for (const k of [-1, 1])
      cyl(root, alu, x + k * w * 0.373, y + h * 0.395, z + 0.09, 0.032, 0.041).rotation.x = pi / 2
    box(root, black, x, y + h * 0.395, z + 0.079, 0.157, 0.056, 0.015)
    box(root, light, x, y + h * 0.395, z + 0.088, 0.073, 0.011, 0.002)
  }
  appliance(-0.015, 0.5, -0.61, 0.72, 0.75)
  appliance(-0.028, 1.947, -0.876, 0.664, 0.464)
  box(root, steel, -0.028, 1.609, -1.02, 0.744, 0.109, 0.635, 0.015)
  box(root, black, -0.028, 1.615, -0.704, 0.72, 0.042, 0.012)
  box(root, lamp, -0.32, 1.541, -1.09, 3.35, 0.012, 0.026)
  for (const x of [-1.5, -0.2, 0.99]) {
    const spot = new T.PointLight(0xffb166, 0.73, 0.93, 1.65)
    spot.position.set(x, 1.46, -1.095)
    root.add(spot)
  }
  box(root, black, -0.015, 0.959, -0.93, 0.727, 0.025, 0.568, 0.009)
  for (const x of [-0.185, 0.16])
    for (const z of [-1.07, -0.81]) {
      cyl(root, steel, x, 0.973, z, 0.108, 0.004)
      cyl(root, ink, x, 0.979, z, 0.099, 0.009)
    }
  const pot = group(root, -0.137, 0.98, -0.895)
  cyl(pot, '#d67f36', 0, 0.095, 0, 0.168, 0.188, 0.144)
  for (const k of [-1, 1]) box(pot, ink, k * 0.17, 0.154, 0, 0.099, 0.035, 0.043)
  cyl(pot, steel, 0, 0.19, 0, 0.174, 0.02)
  oval(pot, steel, 0, 0.2, 0, 0.16, 0.039, 0.16)
  cyl(pot, black, 0, 0.256, 0, 0.039, 0.041)
  // Sink, mixer tap, chopping boards and a potted herb.
  box(root, steel, -1.29, 0.951, -0.923, 0.721, 0.023, 0.462, 0.018)
  box(root, ink, -1.29, 0.964, -0.923, 0.652, 0.016, 0.403, 0.022)
  pipe(
    root,
    alu,
    [
      [-1.35, 0.949, -1.217],
      [-1.35, 1.238, -1.217],
      [-1.35, 1.314, -1.125],
      [-1.35, 1.28, -1.026],
      [-1.35, 1.19, -1.026],
    ],
    0.023,
  )
  cyl(root, steel, -1.35, 1.024, -1.217, 0.039, 0.157)
  box(root, steel, -1.293, 1.12, -1.217, 0.022, 0.147, 0.024).rotation.z = -0.5
  function herb(x: number, y: number, z: number, s: number) {
    const g = group(root, x, y, z)
    g.scale.setScalar(s)
    shade(g, 0, 0, 0, 0.46, 0.46)
    cyl(g, '#eee3cb', 0, 0.104, 0, 0.113, 0.21, 0.085)
    cyl(g, '#493626', 0, 0.215, 0, 0.105, 0.01)
    for (let i = 0; i < 24; i++) {
      const a = i * 2.4,
        t = 0.4 + rnd() * 0.99
      const leaf = group(g, 0, 0.207, 0)
      leaf.rotation.set(0, a, t, 'YXZ')
      oval(
        leaf,
        ['#377340', '#61963e', '#88ad52', '#467c36'][i % 4],
        0,
        0.139,
        0,
        0.054,
        0.14 + rnd() * 0.07,
        0.018,
      )
    }
  }
  herb(-1.832, 0.949, -1.045, 1.16)
  for (let i = 0; i < 2; i++) {
    const a = group(root, 0.54 + 0.21 * i, 0.94, -1.19 + i * 0.05)
    a.rotation.x = -0.26
    box(a, i ? oak : plank, 0, 0.189, 0, 0.243, 0.378, 0.036, 0.02)
    box(a, oak, 0, 0.397, 0, 0.053, 0.123, 0.033)
  }
  for (const x of [0.87, 1.052, 1.225]) {
    const h = 0.13 + rnd() * 0.183
    cyl(root, '#ede1cd', x, 0.95 + h / 2, -1.1, 0.077, h)
    cyl(root, oak, x, 0.96 + h, -1.1, 0.078, 0.028)
    shade(root, x, 0.95, -1.1, 0.35, 0.38)
  }
  // Side by side refrigerator.
  const fridge = group(root, 1.866, 0, -0.924)
  box(fridge, '#444e57', 0, 1.056, 0, 0.894, 2.112, 0.839, 0.041)
  box(fridge, steel, 0, 1.09, -0.024, 0.91, 2.135, 0.788, 0.035)
  for (let j = 0; j < 5; j++) box(fridge, slate, 0.46, 0.11 + j * 0.022, -0.15, 0.005, 0.01, 0.275, 0)
  for (const i of [-1, 1]) {
    box(fridge, alu, i * 0.227, 1.429, 0.425, 0.445, 1.418, 0.125, 0.026)
    box(fridge, '#394249', i * 0.064, 1.299, 0.516, 0.033, 0.746, 0.054, 0.014)
  }
  box(fridge, alu, 0, 0.381, 0.425, 0.903, 0.645, 0.125, 0.026)
  box(fridge, ink, 0, 0.603, 0.516, 0.684, 0.033, 0.056)
  box(fridge, black, -0.258, 1.334, 0.489, 0.208, 0.369, 0.021, 0.02)
  box(fridge, ink, -0.258, 1.3, 0.501, 0.165, 0.248, 0.01)
  box(fridge, light, -0.258, 1.471, 0.51, 0.084, 0.015, 0.01)
  shade(fridge, 0, 0, 0.33, 1.68, 0.88)
  // Island with drawers, a chopping board and a serving dish.
  const island = group(root, 0.765, 0, 0.786)
  shade(island, 0, 0, 0, 3.91, 1.81)
  box(island, ink, 0, 0.11, 0, 1.88, 0.2, 0.711)
  box(island, oak, 0, 0.486, 0, 1.99, 0.77, 0.813)
  for (const x of [-0.488, 0.488])
    for (const y of [0.296, 0.685]) {
      box(island, plank, x, y, 0.422, 0.963, 0.374, 0.048, 0.008)
      handle(island, x, y + 0.105, 0.444, 0.316)
    }
  box(island, '#ede6d7', 0, 0.91, 0, 2.092, 0.085, 0.933, 0.018)
  box(island, oak, -0.702, 0.971, 0.062, 0.45, 0.036, 0.425, 0.023)
  shade(island, -0.712, 0.955, 0.058, 0.72, 0.64, 0.88)
  const dish = group(island, -0.024, 0.956, 0.062)
  shade(dish, 0, 0, 0, 0.65, 0.65)
  const china = '#78b2bc'
  const profile = [
    [0, 0],
    [0.164, 0],
    [0.193, 0.008],
    [0.251, 0.059],
    [0.251, 0.068],
    [0.23, 0.069],
    [0.17, 0.023],
    [0, 0.023],
  ]
  mesh(
    dish,
    new T.LatheGeometry(
      profile.map(([x, y]) => new T.Vector2(x, y)),
      64,
    ),
    china,
    0,
    0,
    0,
  )
  function mug(p: T.Object3D, x: number, z: number, c: string) {
    const g = group(p, x, 0.954, z)
    shade(g, 0, 0, 0, 0.315, 0.318)
    cyl(g, c, 0, 0.086, 0, 0.082, 0.168, 0.071)
    cyl(g, '#483629', 0, 0.17, 0, 0.072, 0.002)
    mesh(g, new T.TorusGeometry(0.049, 0.013, 10, 24), c, 0.096, 0.089, 0)
  }
  mug(island, 0.458, 0.137, '#398389')
  herb(1.526, 0.954, 0.595, 1.04)
  // Mobile manipulator. The two links move by inverse kinematics in the vertical plane.
  const robot = group(root, -1.279, 0, 0.848)
  const enamel = new T.MeshStandardMaterial({ color: white, roughness: 0.28, metalness: 0.14 })
  shade(robot, 0, 0, 0, 1.63, 1.25, 0.89)
  for (const x of [-0.31, 0.31])
    for (const z of [-0.264, 0.264]) {
      cyl(robot, '#11151a', x, 0.1, z, 0.103, 0.085).rotation.x = pi / 2
    }
  box(robot, black, 0, 0.192, 0, 0.965, 0.206, 0.722, 0.085)
  box(robot, steel, 0, 0.242, 0, 0.98, 0.084, 0.741, 0.034)
  box(robot, black, 0, 0.297, 0, 0.949, 0.086, 0.725, 0.028)
  box(robot, enamel, 0, 0.373, 0, 0.966, 0.129, 0.75, 0.051)
  box(robot, ink, 0, 0.45, 0, 0.838, 0.045, 0.655, 0.022)
  for (const k of [-1, 1]) {
    box(robot, light, k * 0.308, 0.302, 0.365, 0.214, 0.016, 0.009)
    box(robot, light, k * 0.477, 0.3, 0, 0.012, 0.017, 0.412)
    box(robot, black, k * 0.311, 0.48, 0, 0.127, 0.102, 0.45, 0.021)
  }
  box(robot, black, 0, 0.36, 0.377, 0.216, 0.078, 0.014, 0.007)
  for (let i = -1; i <= 1; i++)
    cyl(robot, i ? steel : light, i * 0.06, 0.36, 0.388, 0.015, 0.01).rotation.x = pi / 2
  box(robot, ink, 0, 0.637, 0, 0.38, 0.36, 0.37, 0.048)
  box(robot, enamel, 0, 0.653, 0.029, 0.389, 0.344, 0.35, 0.054)
  for (let i = 0; i < 4; i++) box(robot, ink, 0, 0.558 + i * 0.026, 0.205, 0.216, 0.01, 0.006)
  cyl(robot, ink, 0, 0.851, 0, 0.23, 0.083)
  cyl(robot, light, 0, 0.892, 0, 0.189, 0.024)
  cyl(robot, enamel, 0, 0.963, 0, 0.155, 0.139, 0.192)
  const shoulder = group(robot, 0, 1.057, 0)
  function joint(g: T.Group, r: number) {
    oval(g, enamel, 0, 0, 0, r, r, 0.89 * r)
    for (const k of [-1, 1]) {
      cyl(g, black, 0, 0, k * r * 0.686, r * 0.783, r * 0.407).rotation.x = pi / 2
      cyl(g, slate, 0, 0, k * r * 0.896, r * 0.55, r * 0.061).rotation.x = pi / 2
      cyl(g, ink, 0, 0, k * r * 0.933, r * 0.462, r * 0.052).rotation.x = pi / 2
      cyl(g, steel, 0, 0, k * r * 0.968, r * 0.16, r * 0.031).rotation.x = pi / 2
    }
  }
  function link(p: T.Group, len: number, r: number) {
    joint(p, r)
    const g = group(p)
    cyl(g, enamel, 0, len * 0.5, 0, r * 0.768, len * 0.877, r * 0.826)
    cyl(g, black, 0, len * 0.23, 0, r * 0.859, 0.066)
    cyl(g, steel, 0, len * 0.27, 0, r * 0.868, 0.016)
    box(g, enamel, 0, len * 0.58, 0, r * 1.72, len * 0.68, r * 1.52, 0.104)
    cyl(g, ink, 0, len * 0.83, 0, r * 0.78, 0.02)
    return g
  }
  const a = 0.936,
    b = 0.974
  const upper = link(shoulder, a, 0.184)
  const elbow = group(upper, 0, a, 0)
  const lower = link(elbow, b, 0.174)
  for (const [g, len] of [
    [upper, a],
    [lower, b],
  ] as const) {
    pipe(
      g,
      black,
      [
        [-0.12, 0.124, -0.049],
        [-0.195, 0.229, -0.061],
        [-0.181, len * 0.55, -0.061],
        [-0.134, len * 0.79, -0.061],
      ],
      0.022,
    )
    const logo = box(g, '#30424e', 0.001, len * 0.57, 0.131, 0.056, 0.175, 0.01, 0.004)
    for (let j = 0; j < 3; j++) box(logo, light, 0, 0.028 * (j - 1), 0.009, 0.03, 0.01, 0.003, 0)
  }
  const wrist = group(lower, 0, b, 0)
  joint(wrist, 0.132)
  const hand = group(wrist)
  cyl(hand, enamel, 0, -0.09, 0, 0.115, 0.153, 0.095)
  cyl(hand, black, 0, -0.186, 0, 0.095, 0.063)
  cyl(hand, light, 0, -0.217, 0, 0.094, 0.011)
  box(hand, ink, 0, -0.259, 0, 0.304, 0.085, 0.123, 0.025)
  box(hand, enamel, 0, -0.252, 0, 0.274, 0.055, 0.144, 0.018)
  const fingers = [-1, 1].map((k) => {
    const f = group(hand)
    box(f, black, 0, -0.343, 0, 0.038, 0.161, 0.072)
    box(f, steel, 0, -0.455, 0, 0.03, 0.095, 0.066)
    box(f, ink, -k * 0.016, -0.472, 0, 0.017, 0.073, 0.064)
    return f
  })
  const fruit = group(root)
  oval(
    fruit,
    new T.MeshStandardMaterial({ color: '#ff7109', roughness: 0.54 }),
    0,
    0,
    0,
    0.107,
    0.099,
    0.104,
  )
  cyl(fruit, '#4b6222', 0, 0.104, 0, 0.012, 0.024)
  oval(fruit, '#5c9630', 0.032, 0.119, 0, 0.052, 0.012, 0.025).rotation.z = 0.41
  const shadow = shade(island, -0.702, 0.991, 0.062, 0.36, 0.35)
  function move(t: number) {
    const step = (l: number, r: number) => {
      const u = T.MathUtils.clamp((t - l) / (r - l), 0, 1)
      return u * u * (3 - 2 * u)
    }
    const carry = step(3.8, 5.95)
    const x = 0.063 + 0.678 * carry
    const h = 1.088 + 0.236 * step(2.43, 3.72) - 0.246 * step(6.02, 6.9)
    fruit.position.set(x, h, 0.848)
    shadow.position.x = x - 0.765
    shadow.position.y = carry > 0.5 ? 0.983 : 0.992
    shadow.material.opacity = 0.76 - 2.8 * (h - 1.088)
    const open = 0.05 * (1 - step(1.77, 2.36) + step(6.95, 7.52))
    fingers.forEach((f, i) => (f.position.x = (i ? 1 : -1) * (0.131 + open)))
    // The platform moves with the extended arm.
    robot.position.x = -1.279 + 0.482 * carry
    const dx = 1.342 + 0.196 * carry - 0.224 * (1 - step(0, 1.49)) - 0.23 * step(7.8, 9)
    const dy =
      h + 0.467 - shoulder.position.y + 0.242 * (1 - step(0.48, 1.75)) + 0.189 * step(7.57, 8.98)
    const bend = Math.acos(T.MathUtils.clamp((dx * dx + dy * dy - a * a - b * b) / (2 * a * b), -1, 1))
    upper.rotation.z =
      Math.atan2(dy, dx) + Math.atan2(b * Math.sin(bend), a + b * Math.cos(bend)) - pi / 2
    lower.rotation.z = -bend
    hand.rotation.z = -upper.rotation.z + bend
  }
  move(0)
  return { move, points: [elbow, robot, fridge, fruit], root }
}
