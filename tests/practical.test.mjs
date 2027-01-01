import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { decodePair } from '../src/replayData.ts'

const read = (name) => readFileSync('public/cabinet/' + name)
const { collect, training, evaluate } = JSON.parse(read('report.json'))
const geometry = JSON.parse(read('scene.json'))

test('successful demonstrations split by episode, held-out seeds shared only by evaluation policies', () => {
  const seen = new Set([...training.train, ...training.validation])
  assert.equal(seen.size, 24)
  assert.equal(training.train.length, 19)
  assert.equal(training.validation.length, 5)
  assert.ok(collect.every((t) => t.success && seen.has(t.seed)))
  assert.ok(evaluate.every((t) => !seen.has(t.seed)))
  assert.equal(evaluate.length, 100)
  assert.equal(evaluate.filter((t) => t.mode === 'bc' && t.success).length, 50)
  assert.equal(evaluate.filter((t) => t.mode === 'fixed' && t.success).length, 14)
  assert.equal(
    training.grid.find((g) => g.penalty === training.penalty).mse,
    Math.min(...training.grid.map((g) => g.mse)),
  )
})
test('paired RCP files preserve identical starts, 180 frames and the measured task predicates', () => {
  for (let seed = 1000; seed <= 1049; seed++) {
    const pair = decodePair(read(seed + '.rcp').buffer, geometry)
    assert.equal(pair.seed, seed)
    assert.deepEqual(pair.bc[0].data, pair.fixed[0].data)
    for (const mode of ['bc', 'fixed']) {
      const record = evaluate.find((t) => t.seed === seed && t.mode === mode)
      const frames = pair[mode]
      assert.equal(frames.length, 180)
      assert.equal(frames.at(-1).success, record.success)
      assert.equal(
        frames.some((f) => f.success),
        record.ever,
      )
      assert.ok(frames.every((f) => f.far === f.distance > 0.25 && f.success === (f.inside && f.far)))
      assert.ok(Math.abs(frames.at(-1).distance * 1000 - record.final_distance_mm) < 0.01)
      assert.ok(
        Math.abs(Math.max(...frames.map((f) => f.obj[2] - frames[0].obj[2])) * 1000 - record.peak_mm) <
          0.01,
      )
    }
    if (seed === 1001) {
      assert.equal(
        pair.bc.findIndex((f) => f.success),
        167,
      )
      assert.equal(pair.fixed[93].contact, false)
      assert.equal(pair.bc[93].contact, true)
      assert.equal(
        pair.bc.findIndex((f) => f.inside),
        102,
      )
      assert.equal(pair.fixed[110].obj[2] < 1, true)
    }
  }
  assert.throws(() => decodePair(new ArrayBuffer(50), geometry))
})
test('compressed display meshes use local vertex indices and valid rigid bodies', () => {
  const data = read('panda.bin')
  for (const part of geometry.meshes) {
    assert.ok(geometry.names[part.body])
    if (part.cylinder) continue
    const idx = new Uint32Array(
      data.buffer,
      data.byteOffset + part.offset + part.vertices * 4,
      part.indices,
    )
    assert.ok(idx.length > 0 && idx.length % 3 === 0 && idx.every((v) => 3 * v < part.vertices))
  }
})
