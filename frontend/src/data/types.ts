/** 工作台的记录、分页结果与操作回执。 */

export type EntryRow = {
  id: number
  status: string
  pending: boolean
  abnormal: boolean
  [field: string]: string | number | boolean
}

export type ModuleMeta = {
  key: string
  name: string
  entity: string
  desc: string
  fields: string[]
  statuses: string[]
  actions: string[]
  actionTargets: Record<string, string>
  hold?: { action: string; source: string; match_field: string; source_status: string; message: string } | null
  metrics: string[]
}

export type PageResult = {
  items: EntryRow[]
  total: number
  page: number
  size: number
}

export type ActionResult = {
  ok: boolean
  message: string
}

export type OverviewResult = {
  cards: { label: string; value: number }[]
  modules: { name: string; created: number; pending: number; abnormal: number }[]
}

/**
 * 一次真实点按手势的观测记录。
 * 实际点按（按下/松开）、观测到的布局变化、最终办理分开存放，分别可查；
 * 持久化后刷新页面仍能复查，两次点按不会合成无法追溯的一次。
 */
export type GestureObservation = {
  id: number
  /** 发生观测的模块（当前为 extract / CSS抽离） */
  module: string
  /** 点按的动作，如「确认抽离」 */
  action: string
  /** 按下时经办人选中的原行 id */
  rowId: number
  /** 原行登记编号，如 EXTR-0003 */
  rowCode: string
  /** 关联的待验入口 id（从入口清单重新打开原行时带上），未关联为 null */
  entryId: number | null
  downAt: string
  upAt: string | null
  downPoint: { x: number; y: number } | null
  upPoint: { x: number; y: number } | null
  /** 松开时指针下方的行 id；与 rowId 不一致说明迟到样式把别的行挪到了指针下 */
  upRowId: number | null
  upRowCode: string | null
  /** 按下与松开之间是否观测到布局变化 */
  layoutShift: boolean
  shiftDetail: string
  /** 已确认：写入原行；已作废：手势作废未写任何记录；已回查：原行已确认，仅回查不重复确认 */
  disposition: '已确认' | '已作废' | '已回查'
  /** 确认实际写到的行（作废时为 null） */
  writtenRowId: number | null
  writtenRowCode: string | null
  /** 作废/需重新操作的原因，或回查说明 */
  reason: string
}
