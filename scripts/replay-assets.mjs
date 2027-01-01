// Reduce the visual mesh only, keeping MuJoCo body frames and all trajectory samples intact.
import { MeshoptSimplifier as simplify } from 'three/addons/libs/meshopt_simplifier.module.js'
import { readFileSync, writeFileSync, copyFileSync } from 'node:fs'
import { join } from 'node:path'
const folder = process.argv[2] || 'practical/runs/cabinet/web'
const dest = 'public/cabinet'
await simplify.ready
const scene = JSON.parse(readFileSync(join(folder, 'scene.json')))
const source = readFileSync(join(folder, 'panda.bin'))
const parts = []
let pos = 0
for (const part of scene.meshes) {
  if (part.cylinder) continue
  const { vertices, indices, offset } = part
  const points = new Float32Array(source.buffer, source.byteOffset + offset, vertices)
  const index = new Uint32Array(source.buffer, source.byteOffset + offset + vertices * 4, indices)
  const remap = simplify.generatePositionRemap(points, 3)
  const src = index.map((i) => remap[i])
  const base = scene.names[part.body].includes('wheeled')
  const [faces] =
    indices > 2000
      ? simplify.simplify(
          src,
          points,
          3,
          3 * Math.floor((indices * (base ? 0.065 : 0.24)) / 3),
          base ? 0.005 : 0.002,
          ['Permissive'],
        )
      : [src]
  const [mapping, count] = simplify.compactMesh(faces)
  const coords = new Float32Array(count * 3)
  mapping.forEach((j, i) => {
    if (j < count) coords.set(points.subarray(i * 3, i * 3 + 3), j * 3)
  })
  Object.assign(part, { offset: pos, vertices: coords.length, indices: faces.length })
  parts.push(Buffer.from(coords.buffer), Buffer.from(faces.buffer, faces.byteOffset, faces.byteLength))
  pos += coords.byteLength + faces.byteLength
}
console.log('Robot mesh', source.length, '→', pos, 'bytes')
writeFileSync(join(dest, 'panda.bin'), Buffer.concat(parts))
writeFileSync(join(dest, 'scene.json'), JSON.stringify(scene))
const report = JSON.parse(readFileSync(join(folder, 'report.json')))
for (const seed of new Set(report.evaluate.map((t) => t.seed))) {
  copyFileSync(join(folder, seed + '.rcp'), join(dest, seed + '.rcp'))
}
copyFileSync(join(folder, 'report.json'), join(dest, 'report.json'))
copyFileSync(join(folder, '../policy.npz'), join(dest, 'policy.npz'))
