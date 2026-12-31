import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import katex from 'katex'
import { pose, success, wilson } from '../src/math.ts'
import { chapters, lessons, terms } from '../src/course.ts'

test('the task catalog agrees with the v1.0.1 splits', () => {
  const tasks = JSON.parse(readFileSync('src/tasks.json'))
  const titles = JSON.parse(readFileSync('src/taskNames.json'))
  assert.ok(tasks.every((t) => titles[t.name]?.length === 2))
  assert.equal(new Set(tasks.map((t) => t.name)).size, 365)
  assert.equal(tasks.filter((t) => t.kind === 'atomic').length, 65)
  assert.equal(tasks.filter((t) => t.kind === 'composite').length, 300)
  assert.equal(tasks.filter((t) => t.pretrain).length, 300)
  for (const [group, n] of [
    ['atomic_seen', 18],
    ['composite_seen', 16],
    ['composite_unseen', 16],
  ]) {
    const g = tasks.filter((t) => t.target === group)
    assert.equal(g.length, n)
    assert.ok(g.every((t) => t.pretrain === (group !== 'composite_unseen')))
  }
  assert.ok(tasks.every((t) => t.path.startsWith(t.kind + '/') && t.path.endsWith('.py')))
})
test('lesson links, quizzes and math are well formed', () => {
  assert.equal(lessons.length, chapters.length * 3)
  for (const l of lessons) {
    assert.ok(l.blocks.length >= 3)
    assert.ok(l.quiz[1][l.quiz[2]])
    assert.ok(l.refs.length > 0 && l.refs.every(([, url]) => new URL(url).protocol === 'https:'))
    for (const [expr, explanation] of l.math ?? []) {
      katex.renderToString(expr, { throwOnError: true, strict: 'error' })
      assert.ok(explanation.length > 15)
    }
  }
  assert.ok(terms.every((t) => lessons[t[3]]))
})
test('rotation and homogeneous transformation', () => {
  const { X, Y } = pose(90, 0.4, 0.2, 0.3, 0)
  assert.ok(Math.abs(X - 0.4) < 1e-12 && Math.abs(Y - 0.5) < 1e-12)
  for (let angle = -180; angle <= 180; angle += 5) {
    const p = pose(angle, 0, 0, 3, 4)
    assert.ok(Math.abs(Math.hypot(p.X, p.Y) - 5) < 1e-12)
    const q = pose(-angle, 0, 0, p.X, p.Y)
    assert.ok(Math.abs(q.X - 3) + Math.abs(q.Y - 4) < 1e-12)
  }
})
test('conditional success and Wilson intervals', () => {
  assert.ok(Math.abs(success([80, 80, 80]) - 0.512) < 1e-12)
  assert.equal(success([100, 0, 100]), 0)
  const [lo, hi] = wilson(30, 50)
  assert.ok(Math.abs(lo - 0.4618) < 0.0001 && Math.abs(hi - 0.7239) < 0.0001)
  assert.throws(() => wilson(0, 0))
  for (let i = 0; i <= 50; i++) {
    const [l, h] = wilson(i, 50)
    assert.ok(0 <= l && l <= i / 50 + 1e-12 && h >= i / 50 - 1e-12 && h <= 1)
  }
})
