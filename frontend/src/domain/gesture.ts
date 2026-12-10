// 手势判定：按下与松开之间是否观测到布局变化。
// 冷开 CSS抽离 时生产样式晚到，可能在鼠标放开前改变界面位置，
// 这里用按下/松开两个时刻的行位置快照做实测，而不是凭样式加载状态猜测。

export type RowSnapshot = {
  rowId: number
  top: number
}

/** 行位置变化超过该阈值才算观测到布局变化 */
export const SHIFT_TOLERANCE_PX = 2

export type ShiftDetection = {
  shifted: boolean
  detail: string
}

export function detectShift(down: RowSnapshot[], up: RowSnapshot[]): ShiftDetection {
  const upById = new Map(up.map((item) => [item.rowId, item.top]))
  const downIds = new Set(down.map((item) => item.rowId))
  const changes: string[] = []
  for (const item of down) {
    const next = upById.get(item.rowId)
    if (next === undefined) {
      changes.push(`行#${item.rowId} 已移出列表`)
      continue
    }
    const delta = next - item.top
    if (Math.abs(delta) > SHIFT_TOLERANCE_PX) {
      changes.push(`行#${item.rowId} ${delta > 0 ? '下移' : '上移'} ${Math.abs(delta).toFixed(0)}px`)
    }
  }
  for (const item of up) {
    if (!downIds.has(item.rowId)) {
      changes.push(`行#${item.rowId} 新进入列表`)
    }
  }
  return {
    shifted: changes.length > 0,
    detail: changes.length ? changes.join('；') : '各行位置未变化',
  }
}
