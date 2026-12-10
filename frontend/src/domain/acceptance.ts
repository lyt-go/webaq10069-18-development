import type { EntryRow, GestureObservation } from '@/data/types'

export type AcceptanceState = 'none' | 'redo' | 'ready'

export type AcceptanceStatus = {
  state: AcceptanceState
  /** 给经办人看的结论：确认实际写到哪条样式记录，或本次为什么需要重新操作 */
  message: string
  writtenRowId: number | null
  writtenRowCode: string | null
  /** 最近一次关联观测的原行：「重新打开原行」据此定位，不凭当前指针位置猜测 */
  latestRowId: number | null
}

/**
 * 待验入口验收：只认关联到该入口、且属于确认动作的点按观测。
 * linked 需按时间倒序（新的在前）。
 */
export function acceptanceStatus(
  linked: GestureObservation[],
  extractRows: EntryRow[],
  confirmAction: string,
): AcceptanceStatus {
  const confirms = linked.filter((obs) => obs.action === confirmAction)
  const latestRowId = confirms[0]?.rowId ?? linked[0]?.rowId ?? null
  const effective = confirms.find(
    (obs) => (obs.disposition === '已确认' || obs.disposition === '已回查') && obs.writtenRowId !== null,
  )
  if (effective && effective.writtenRowId !== null) {
    const row = extractRows.find((item) => Number(item.id) === effective.writtenRowId)
    if (row && row.status === '已确认') {
      const suffix = effective.disposition === '已回查' ? '，回查自前次办理' : ''
      return {
        state: 'ready',
        message: `确认实际写到样式记录 ${effective.writtenRowCode}（当前状态：已确认${suffix}）`,
        writtenRowId: effective.writtenRowId,
        writtenRowCode: effective.writtenRowCode,
        latestRowId,
      }
    }
    return {
      state: 'redo',
      message: `确认曾写到样式记录 ${effective.writtenRowCode}，但该记录当前状态为「${row ? String(row.status) : '缺失'}」，本次需要重新操作`,
      writtenRowId: effective.writtenRowId,
      writtenRowCode: effective.writtenRowCode,
      latestRowId,
    }
  }
  const latest = confirms[0] ?? linked[0] ?? null
  if (!latest) {
    return {
      state: 'none',
      message: '尚无关联的点按观测：请先在 CSS抽离 页面完成一次确认点按，并关联到本入口',
      writtenRowId: null,
      writtenRowCode: null,
      latestRowId,
    }
  }
  if (latest.disposition === '已作废') {
    return {
      state: 'redo',
      message: `本次需要重新操作：${latest.reason}`,
      writtenRowId: null,
      writtenRowCode: null,
      latestRowId,
    }
  }
  return {
    state: 'redo',
    message: '本次需要重新操作：尚未取得有效的确认观测',
    writtenRowId: null,
    writtenRowCode: null,
    latestRowId,
  }
}
