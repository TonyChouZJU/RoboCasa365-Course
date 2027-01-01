export interface Geometry {
  names: string[]
  meshes: ({ body: number } & (
    | { cylinder: number[]; pose: number[] }
    | { offset: number; vertices: number; indices: number; color: number[] }
  ))[]
}
export type Trial = {
  seed: number
  mode: 'bc' | 'fixed'
  dx_mm: number
  dy_mm: number
  success: boolean
  ever: boolean
  peak_mm: number
  contact: boolean
  inside: boolean
  final_distance_mm: number
}
export interface Report {
  evaluate: Trial[]
  collect: Omit<Trial, 'mode'>[]
  training: {
    train: number[]
    validation: number[]
    grid: { penalty: number; mse: number }[]
    penalty: number
    fixed_mse: number
  }
}
export type Frame = {
  data: Float32Array
  obj: Float32Array
  eef: Float32Array
  contact: boolean
  inside: boolean
  far: boolean
  success: boolean
  distance: number
}
export const frameCount = 180
export const hz = 20
export function decodePair(buf: ArrayBuffer, scene: Geometry) {
  const stride = scene.names.length * 7 + 7,
    o = scene.names.indexOf('obj_main') * 7
  if (
    buf.byteLength !== 8 + stride * frameCount * 8 ||
    new DataView(buf).getUint32(0) !== 0x52435031 ||
    o < 0
  )
    throw new Error('需要本章导出的 RCP1 文件')
  const seed = new DataView(buf).getUint32(4, true)
  const frames = Array.from({ length: frameCount * 2 }, (_, i): Frame => {
    const data = new Float32Array(buf, 8 + i * stride * 4, stride)
    const obj = data.subarray(o, o + 3),
      eef = data.subarray(-7, -4)
    const [contact, inside, far, success] = Array.from(data.subarray(-4), Boolean)
    if (
      !data.every((x) => Number.isFinite(x) && Math.abs(x) < 25) ||
      !data.subarray(-4).every((x) => x === 1 || x === 0) ||
      success !== (inside && far)
    )
      throw new Error('状态或标志位无效')
    for (let i = 3; i < stride - 7; i += 7)
      if (Math.abs(Math.hypot(...data.subarray(i, i + 4)) - 1) > 0.001) throw new Error('旋转四元数无效')
    return {
      data,
      obj,
      eef,
      contact,
      inside,
      far,
      success,
      distance: Math.hypot(...eef.map((v, j) => v - obj[j])),
    }
  })
  return { seed, bc: frames.slice(0, frameCount), fixed: frames.slice(frameCount) }
}
export type Pair = ReturnType<typeof decodePair>
export const fileURL = (file: string) => import.meta.env.BASE_URL + 'cabinet/' + file
export async function read(file: string) {
  const response = await fetch(fileURL(file))
  if (!response.ok) throw new Error(file + ' 加载失败，请重试')
  return response
}
