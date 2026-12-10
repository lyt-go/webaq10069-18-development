<template>
  <section class="page" :data-module="meta.key">
    <header class="page-head">
      <div>
        <h2>{{ meta.name }}</h2>
        <p class="page-desc">{{ meta.desc }}</p>
      </div>
      <div class="page-actions">
        <button class="btn primary" data-testid="open-create" type="button" @click="openCreate">
          登记{{ meta.entity }}
        </button>
        <button class="btn" data-testid="export-csv" type="button" @click="exportRows">
          导出CSV清单
        </button>
        <button class="btn" data-testid="export-json" type="button" @click="exportJSON">
          导出JSON
        </button>
        <button class="btn" data-testid="batch-confirm" type="button" @click="batchConfirmAll" :disabled="batchPending === 0">
          批量确认({{ batchPending }})
        </button>
        <button class="btn ghost" data-testid="batch-rollback" type="button" @click="batchRollbackAll" :disabled="confirmedCount === 0">
          批量撤回({{ confirmedCount }})
        </button>
      </div>
    </header>

    <details class="cross-module-panel" v-if="crossModuleData.length">
      <summary>跨模块关联数据</summary>
      <ul class="cross-list">
        <li v-for="item in crossModuleData" :key="item.label">
          <strong>{{ item.label }}</strong>：{{ item.value }}
        </li>
      </ul>
    </details>

    <div class="stat-row">
      <article v-for="item in stats" :key="item.label" class="stat-card">
        <span class="stat-label">{{ item.label }}</span>
        <strong class="stat-value">{{ item.value }}</strong>
      </article>
    </div>

    <p class="status-legend">
      <span v-for="item in statusSummary" :key="item.status" class="legend-item">
        {{ item.status }}：{{ item.count }}
      </span>
    </p>

    <form class="filter-bar" @submit.prevent="reload">
      <label v-for="field in filterFields" :key="field" class="filter-item">
        <span>{{ field }}</span>
        <input v-model="filters[field]" :data-testid="`filter-${field}`" :placeholder="`按${field}检索`" />
      </label>
      <button class="btn" data-testid="query" type="submit">查询</button>
      <button class="btn ghost" data-testid="reset" type="button" @click="resetFilters">重置条件</button>
    </form>

    <div class="table-scroll"><table class="data-table">
      <thead>
        <tr>
          <th v-for="column in meta.fields" :key="column">{{ column }}</th>
          <th>当前状态</th>
          <th>可执行动作</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in rows" :key="String(row.id)" :data-testid="`row-${row.id}`" :data-status="String(row.status)" :class="{ 'row-targeted': targetRowId === Number(row.id) }">
          <td v-for="column in meta.fields" :key="column">{{ row[column] ?? '—' }}</td>
          <td>{{ row.status }}</td>
          <td class="row-actions">
            <button
              v-for="action in meta.actions"
              :key="action"
              class="link"
              type="button"
              :data-testid="`action-${row.id}-${action}`"
              @pointerdown="onActionPointerDown(action, row, $event)"
              @click="onActionClick(action, row)"
            >
              {{ action }}
            </button>
          </td>
        </tr>
        <tr v-if="!rows.length">
          <td :colspan="meta.fields.length + 2" class="empty-state">
            暂无{{ meta.name }}数据，可先登记{{ meta.entity }}
          </td>
        </tr>
      </tbody>
    </table></div>

    <section v-if="observationEnabled" class="obs-panel" data-testid="observation-panel">
      <h3>点按观测</h3>
      <p class="obs-desc">记录本页每一次确认点按的实测：实际点按、观测到的布局变化与最终办理分别可查，刷新后仍可复查。</p>
      <p v-if="entryContextId" class="obs-context" data-testid="entry-context">
        正在办理待验入口 #{{ entryContextId }}<template v-if="targetRowCode">（原行 {{ targetRowCode }}）</template>：请在原行重新点按确认；已确认的记录仅回查，不会重复确认。
        <RouterLink to="/entry" class="link" data-testid="back-to-entry">返回入口清单核对</RouterLink>
      </p>
      <p v-if="gestureNotice" class="obs-notice" data-testid="gesture-notice">{{ gestureNotice }}</p>
      <ul v-if="observations.length" class="obs-list">
        <li v-for="obs in observations" :key="obs.id" class="obs-item" :data-testid="`obs-${obs.id}`">
          <div class="obs-line" :data-testid="`obs-${obs.id}-click`"><strong>实际点按</strong>：{{ describeClick(obs) }}</div>
          <div class="obs-line" :data-testid="`obs-${obs.id}-shift`"><strong>布局变化</strong>：{{ obs.layoutShift ? `观测到布局变化（${obs.shiftDetail}）` : '未观测到布局变化' }}</div>
          <div class="obs-line" :data-testid="`obs-${obs.id}-result`"><strong>最终办理</strong>：{{ describeResult(obs) }}</div>
          <div class="obs-meta">观测 #{{ obs.id }} · {{ obs.downAt }} · {{ obs.entryId ? `关联待验入口 #${obs.entryId}` : '未关联入口' }}</div>
        </li>
      </ul>
      <p v-else class="obs-empty">尚无可复查的点按观测。</p>
    </section>

    <section v-if="acceptanceEnabled" class="acceptance-panel" data-testid="acceptance-panel">
      <h3>待验入口办理</h3>
      <p class="obs-desc">用 CSS抽离 页面的点按观测办理待验入口：能查到确认实际写到哪条样式记录，或本次为什么需要重新操作。</p>
      <p v-if="acceptanceNotice" class="obs-notice" data-testid="acceptance-notice">{{ acceptanceNotice }}</p>
      <article v-for="entry in pendingEntries" :key="entry.id" class="acceptance-item" :data-testid="`acceptance-entry-${entry.id}`">
        <header>
          <strong>#{{ entry.id }} · {{ entry['入口路径'] }}</strong>
          <span>{{ entry['登记编号'] }} · 挂载 {{ entry['挂载路由'] }}</span>
        </header>
        <p class="acceptance-result" :data-testid="`acceptance-result-${entry.id}`">{{ acceptanceMap.get(Number(entry.id))?.message }}</p>
        <ul v-if="linkedObservations(Number(entry.id)).length" class="obs-list">
          <li v-for="obs in linkedObservations(Number(entry.id))" :key="obs.id" :data-testid="`entry-${entry.id}-obs-${obs.id}`">
            观测 #{{ obs.id }} · {{ obs.action }} · 原行 {{ obs.rowCode }} · {{ obs.layoutShift ? '有布局变化' : '无布局变化' }} · {{ obs.disposition }}<template v-if="obs.writtenRowCode">（写入 {{ obs.writtenRowCode }}）</template>
          </li>
        </ul>
        <div class="acceptance-actions">
          <button class="btn" type="button" :data-testid="`reopen-row-${entry.id}`" :disabled="!acceptanceMap.get(Number(entry.id))?.latestRowId" @click="reopenOriginalRow(Number(entry.id))">重新打开原行</button>
          <button class="btn primary" type="button" :data-testid="`submit-acceptance-${entry.id}`" @click="submitAcceptance(entry)">提交验收结果</button>
        </div>
        <div v-if="unlinkedObservations.length" class="acceptance-link">
          <span>关联最近的点按观测：</span>
          <button v-for="obs in unlinkedObservations" :key="obs.id" class="link" type="button" :data-testid="`link-obs-${obs.id}-entry-${entry.id}`" @click="linkObservation(obs.id, Number(entry.id))">
            #{{ obs.id }} {{ obs.rowCode }} · {{ obs.disposition }}
          </button>
        </div>
      </article>
      <p v-if="!pendingEntries.length" class="obs-empty">当前没有待确认入口。</p>
    </section>

    <div v-if="showCreate" class="modal-backdrop" data-testid="create-modal">
      <form class="modal" @submit.prevent="submitCreate">
        <h3>登记{{ meta.entity }}</h3>
        <label v-for="field in meta.fields" :key="field" class="create-field">
          <span>{{ field }}</span>
          <input v-model="createValues[field]" :data-testid="`create-${field}`" :required="meta.fields.slice(0, 3).includes(field)" />
        </label>
        <div class="page-actions">
          <button class="btn" type="button" @click="showCreate = false">取消</button>
          <button class="btn primary" data-testid="submit-create" type="submit" :disabled="creating">
            {{ creating ? '提交中…' : '确认登记' }}
          </button>
        </div>
      </form>
    </div>

    <footer class="page-foot">
      <span>共 {{ total }} 条{{ meta.name }}记录</span>
      <span v-if="errorMessage" class="error-text">{{ errorMessage }}</span>
    </footer>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import {
  createEntry,
  downloadEntries,
  downloadAllJSON,
  listEntries,
  moduleMeta,
  runAction as applyAction,
  batchConfirm,
  batchRollback,
  exportAllToJSON,
} from '@/api/local-service'
import { domainFor } from '@/domain'
import { acceptanceStatus } from '@/domain/acceptance'
import type { AcceptanceStatus } from '@/domain/acceptance'
import { detectShift } from '@/domain/gesture'
import type { RowSnapshot } from '@/domain/gesture'
import { listRows } from '@/data/local-store'
import {
  latestConfirmForRow,
  linkObservationToEntry,
  listObservations,
  saveObservation,
} from '@/data/observations'
import type { EntryRow, GestureObservation } from '@/data/types'

const props = defineProps<{ moduleKey: string }>()
const meta = moduleMeta(props.moduleKey)
const route = useRoute()
const router = useRouter()
const rows = ref<EntryRow[]>([])
const total = ref(0)
const errorMessage = ref('')
const filters = ref<Record<string, string>>({})
const filterFields = meta.fields.slice(0, 3)
const showCreate = ref(false)
const creating = ref(false)
const createValues = ref<Record<string, string>>({})
const stats = computed(() => [
  { label: meta.metrics[0], value: total.value },
  { label: meta.metrics[1], value: rows.value.filter((row) => row.status === meta.statuses[1]).length },
  {
    label: meta.metrics[2],
    value: rows.value.filter((row) => row.status === (meta.statuses.includes('已确认') ? '已确认' : meta.statuses[meta.statuses.length - 1])).length,
  },
])
const statusSummary = computed(() =>
  meta.statuses.map((status) => ({
    status,
    count: rows.value.filter((row) => String(row.status) === status).length,
  })),
)
const confirmedCount = computed(() => rows.value.filter(r => r.status === '已确认').length)
const batchPending = computed(() => rows.value.filter(r => r.status === '待确认').length)

// 跨模块关联数据展示
const crossModuleData = computed(() => {
  const items: { label: string; value: string }[] = []
  try {
    if (meta.key === 'module') {
      const importRows = listRows('imports')
      const refCount = importRows.filter(r =>
        String(r['源模块'] ?? '') === rows.value[0]?.['模块路径'] ||
        String(r['目标模块'] ?? '') === rows.value[0]?.['模块路径']
      ).length
      items.push({ label: '导入关系数', value: String(importRows.length) })
      items.push({ label: '首模块引用关联数', value: String(refCount) })
    }
    if (meta.key === 'size') {
      const domain = domainFor('size') as { totalVolumeSaved: (rows: EntryRow[]) => number }
      const saved = domain.totalVolumeSaved(rows.value)
      items.push({ label: '总体积节省', value: `${saved}KB` })
    }
    if (meta.key === 'cycled') {
      const moduleRows = listRows('module')
      items.push({ label: '已登记模块数', value: String(moduleRows.length) })
    }
    if (meta.key === 'runtime') {
      const deadRows = listRows('dead')
      items.push({ label: '已标记死码数', value: String(deadRows.length) })
    }
    if (meta.key === 'imports') {
      const moduleRows = listRows('module')
      items.push({ label: '模块登记数', value: String(moduleRows.length) })
    }
    if (meta.key === 'compare2') {
      const sizeRows = listRows('size')
      items.push({ label: '体积统计数', value: String(sizeRows.length) })
    }
    if (meta.key === 'brotli') {
      const sizeRows = listRows('size')
      items.push({ label: '体积统计数', value: String(sizeRows.length) })
    }
  } catch { /* ignore cross-module lookup errors */ }
  return items
})

function resetFilters() {
  filters.value = {}
  void reload()
}

async function exportRows() {
  errorMessage.value = ''
  try {
    await downloadEntries(meta.key, filters.value)
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '导出失败'
  }
}

function exportJSON() {
  errorMessage.value = ''
  try {
    downloadAllJSON()
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : 'JSON导出失败'
  }
}

async function batchConfirmAll() {
  errorMessage.value = ''
  try {
    const result = batchConfirm(meta.key)
    if (!result.errors.length) {
      errorMessage.value = `批量确认完成：处理${result.processed}条`
    } else {
      errorMessage.value = `批量确认：成功${result.processed}条，失败${result.failed}条 - ${result.errors[0]}`
    }
    await reload()
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '批量确认失败'
  }
}

async function batchRollbackAll() {
  errorMessage.value = ''
  try {
    const result = batchRollback(meta.key)
    if (!result.errors.length) {
      errorMessage.value = `批量撤回完成：处理${result.processed}条`
    } else {
      errorMessage.value = `批量撤回：成功${result.processed}条，失败${result.failed}条`
    }
    await reload()
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '批量撤回失败'
  }
}

function openCreate() {
  createValues.value = Object.fromEntries(meta.fields.map((field) => [field, '']))
  errorMessage.value = ''
  showCreate.value = true
}

async function submitCreate() {
  creating.value = true
  errorMessage.value = ''
  try {
    const result = await createEntry(meta.key, createValues.value)
    if (!result.ok) throw new Error(result.message)
    showCreate.value = false
    await reload()
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '登记失败'
  } finally {
    creating.value = false
  }
}

async function runAction(action: string, row: EntryRow): Promise<boolean> {
  errorMessage.value = ''
  try {
    const result = await applyAction(meta.key, Number(row.id), action)
    if (!result.ok) throw new Error(result.message)
    await reload()
    return true
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '操作失败'
    return false
  }
}

// ===== 点按观测（CSS抽离页）与待验入口办理（入口清单页） =====
//
// 冷开 CSS抽离 时生产样式晚到，可能在鼠标按下与放开之间改变界面位置。
// 这里对「确认」动作做实测：按下时记录原行与各行位置，松开时再测一次；
// 若另一行挪到指针下方，本次点按明确作废，绝不确认挪过来的那一行。

const confirmActionName =
  Object.entries(meta.actionTargets).find(([, target]) => target === '已确认')?.[0] ?? meta.actions[0]
const observationEnabled = meta.key === 'extract'
const acceptanceEnabled = meta.key === 'entry'
const extractConfirmAction =
  Object.entries(moduleMeta('extract').actionTargets).find(([, target]) => target === '已确认')?.[0] ??
  '确认抽离'

const observations = ref<GestureObservation[]>([])
const extractRows = ref<EntryRow[]>([])
const gestureNotice = ref('')
const acceptanceNotice = ref('')

// 从入口清单「重新打开原行」进入时带上的上下文：待验入口 id 与原行 id
const entryContextId = computed(() => {
  if (!observationEnabled) return null
  const raw = Number(route.query.entry)
  return Number.isInteger(raw) && raw > 0 ? raw : null
})
const targetRowId = computed(() => {
  if (!observationEnabled) return null
  const raw = Number(route.query.row)
  return Number.isInteger(raw) && raw > 0 ? raw : null
})
const targetRowCode = computed(() => {
  const target = rows.value.find((row) => Number(row.id) === targetRowId.value)
  return target ? String(target['登记编号'] ?? '') : ''
})

function refreshObservations() {
  observations.value = listObservations('extract')
}

function refreshExtractRows() {
  extractRows.value = listRows('extract')
}

type ActiveGesture = {
  action: string
  rowId: number
  rowCode: string
  entryId: number | null
  downAt: string
  downX: number
  downY: number
  snapshot: RowSnapshot[]
  status: 'active' | 'ready' | 'voided'
  upAt: string | null
  upX: number | null
  upY: number | null
  upRowId: number | null
  shifted: boolean
  shiftDetail: string
}
const gesture = ref<ActiveGesture | null>(null)

function snapshotRowPositions(): RowSnapshot[] {
  return [...document.querySelectorAll('tr[data-testid^="row-"]')]
    .map((el) => ({
      rowId: Number((el.getAttribute('data-testid') ?? '').replace('row-', '')),
      top: el.getBoundingClientRect().top,
    }))
    .filter((item) => Number.isFinite(item.rowId))
}

function rowIdAtPoint(x: number, y: number): number | null {
  const el = document.elementFromPoint(x, y)
  const tr = el?.closest('tr[data-testid^="row-"]')
  if (!tr) return null
  const id = Number((tr.getAttribute('data-testid') ?? '').replace('row-', ''))
  return Number.isFinite(id) ? id : null
}

function rowCodeOf(rowId: number | null): string | null {
  if (rowId === null) return null
  const found = rows.value.find((row) => Number(row.id) === rowId)
  return found ? String(found['登记编号'] ?? `#${rowId}`) : `#${rowId}`
}

function onActionPointerDown(action: string, row: EntryRow, event: PointerEvent) {
  if (!observationEnabled || action !== confirmActionName || event.button !== 0) return
  gestureNotice.value = ''
  gesture.value = {
    action,
    rowId: Number(row.id),
    rowCode: String(row['登记编号'] ?? `#${row.id}`),
    entryId: entryContextId.value,
    downAt: new Date().toISOString(),
    downX: event.clientX,
    downY: event.clientY,
    snapshot: snapshotRowPositions(),
    status: 'active',
    upAt: null,
    upX: null,
    upY: null,
    upRowId: null,
    shifted: false,
    shiftDetail: '',
  }
  window.addEventListener('pointerup', onGesturePointerUp, { once: true })
  window.addEventListener('pointercancel', onGesturePointerCancel, { once: true })
}

function onGesturePointerCancel() {
  window.removeEventListener('pointerup', onGesturePointerUp)
  gesture.value = null
}

function onGesturePointerUp(event: PointerEvent) {
  window.removeEventListener('pointercancel', onGesturePointerCancel)
  const current = gesture.value
  if (!current || current.status !== 'active') return
  const upRowId = rowIdAtPoint(event.clientX, event.clientY)
  const shift = detectShift(current.snapshot, snapshotRowPositions())
  current.upAt = new Date().toISOString()
  current.upX = event.clientX
  current.upY = event.clientY
  current.upRowId = upRowId
  current.shifted = shift.shifted
  current.shiftDetail = shift.detail
  if (upRowId === current.rowId) {
    current.status = 'ready'
    return
  }
  // 松开时指针下方已经不是原行：本次点按明确作废，绝不确认挪到指针下方的另一行。
  const upRowCode = rowCodeOf(upRowId)
  const reason =
    upRowId === null
      ? `松开指针时指针已离开列表（原选中 ${current.rowCode}），本次点按作废，未确认任何记录，请回到原行重新操作`
      : `松开指针时「${upRowCode}」移到指针下方（原选中 ${current.rowCode}），本次点按作废，未确认任何记录，请回到原行重新操作`
  saveObservation({
    module: meta.key,
    action: current.action,
    rowId: current.rowId,
    rowCode: current.rowCode,
    entryId: current.entryId,
    downAt: current.downAt,
    upAt: current.upAt,
    downPoint: { x: current.downX, y: current.downY },
    upPoint: { x: event.clientX, y: event.clientY },
    upRowId,
    upRowCode,
    layoutShift: current.shifted,
    shiftDetail: current.shiftDetail,
    disposition: '已作废',
    writtenRowId: null,
    writtenRowCode: null,
    reason,
  })
  current.status = 'voided'
  gestureNotice.value = reason
  refreshObservations()
}

async function onActionClick(action: string, row: EntryRow) {
  if (!observationEnabled || action !== confirmActionName) {
    await runAction(action, row)
    return
  }
  const current = gesture.value
  gesture.value = null
  if (current && current.status === 'voided') {
    // 已作废的手势：不得确认挪到指针下方的另一行
    return
  }
  if (current && current.status === 'ready' && Number(row.id) !== current.rowId) {
    gestureNotice.value = `点按落点与按下时选中的 ${current.rowCode} 不一致，本次未办理 ${String(row['登记编号'] ?? `#${row.id}`)}`
    return
  }
  if (entryContextId.value && row.status === '已确认') {
    // 从待验入口恢复复查：原行已实际确认，只能回查这一次办理，不能再次确认
    const rowCode = String(row['登记编号'] ?? `#${row.id}`)
    const previous = latestConfirmForRow(meta.key, Number(row.id))
    const reason = previous
      ? `原行 ${rowCode} 已实际确认（见观测 #${previous.id}），本次仅回查，不重复确认`
      : `原行 ${rowCode} 当前状态已是已确认，本次仅回查，不重复确认`
    saveObservation({
      module: meta.key,
      action,
      rowId: Number(row.id),
      rowCode,
      entryId: entryContextId.value,
      downAt: current?.downAt ?? new Date().toISOString(),
      upAt: current?.upAt ?? null,
      downPoint: current ? { x: current.downX, y: current.downY } : null,
      upPoint: current && current.upX !== null && current.upY !== null ? { x: current.upX, y: current.upY } : null,
      upRowId: current?.upRowId ?? null,
      upRowCode: current ? rowCodeOf(current.upRowId) : null,
      layoutShift: current?.shifted ?? false,
      shiftDetail: current?.shiftDetail ?? '',
      disposition: '已回查',
      writtenRowId: Number(row.id),
      writtenRowCode: rowCode,
      reason,
    })
    gestureNotice.value = reason
    refreshObservations()
    return
  }
  const ok = await runAction(action, row)
  if (ok && current && current.status === 'ready') {
    saveObservation({
      module: meta.key,
      action,
      rowId: current.rowId,
      rowCode: current.rowCode,
      entryId: current.entryId,
      downAt: current.downAt,
      upAt: current.upAt,
      downPoint: { x: current.downX, y: current.downY },
      upPoint: current.upX !== null && current.upY !== null ? { x: current.upX, y: current.upY } : null,
      upRowId: current.upRowId,
      upRowCode: current.rowCode,
      layoutShift: current.shifted,
      shiftDetail: current.shiftDetail,
      disposition: '已确认',
      writtenRowId: Number(row.id),
      writtenRowCode: String(row['登记编号'] ?? `#${row.id}`),
      reason: '',
    })
    refreshObservations()
  }
}

function describeClick(obs: GestureObservation): string {
  const down = obs.downPoint ? `按下 (${obs.downPoint.x}, ${obs.downPoint.y})` : '按下（无坐标）'
  const up = obs.upPoint ? `松开 (${obs.upPoint.x}, ${obs.upPoint.y})` : '未记录松开'
  const upRow =
    obs.upRowId === null
      ? '松开时指针下方无行'
      : obs.upRowId === obs.rowId
        ? '松开时仍在原行'
        : `松开时指针下方为 ${obs.upRowCode ?? `#${obs.upRowId}`}`
  return `动作「${obs.action}」，原行 ${obs.rowCode}，${down} → ${up}，${upRow}`
}

function describeResult(obs: GestureObservation): string {
  if (obs.disposition === '已确认') return `已确认，实际写到样式记录 ${obs.writtenRowCode}`
  if (obs.disposition === '已回查') return `已回查：${obs.reason}`
  return `已作废：${obs.reason}`
}

// ----- 入口清单：待验入口办理 -----

const pendingEntries = computed(() =>
  acceptanceEnabled ? rows.value.filter((row) => row.status === '待确认') : [],
)
const unlinkedObservations = computed(() =>
  observations.value.filter((obs) => obs.entryId === null).slice(0, 5),
)

function linkedObservations(entryId: number): GestureObservation[] {
  return observations.value.filter((obs) => obs.entryId === entryId)
}

const acceptanceMap = computed(() => {
  const map = new Map<number, AcceptanceStatus>()
  for (const entry of pendingEntries.value) {
    map.set(
      Number(entry.id),
      acceptanceStatus(linkedObservations(Number(entry.id)), extractRows.value, extractConfirmAction),
    )
  }
  return map
})

function linkObservation(observationId: number, entryId: number) {
  linkObservationToEntry(observationId, entryId)
  refreshObservations()
}

function reopenOriginalRow(entryId: number) {
  const rowId = acceptanceMap.value.get(entryId)?.latestRowId ?? null
  if (!rowId) return
  router.push({ path: '/extract', query: { row: String(rowId), entry: String(entryId) } })
}

async function submitAcceptance(entry: EntryRow) {
  acceptanceNotice.value = ''
  const entryId = Number(entry.id)
  const status = acceptanceMap.value.get(entryId) ?? acceptanceStatus([], extractRows.value, extractConfirmAction)
  if (status.state !== 'ready') {
    acceptanceNotice.value = `入口 #${entryId}：${status.message}`
    return
  }
  const result = await applyAction(meta.key, entryId, confirmActionName)
  if (!result.ok) {
    acceptanceNotice.value = `入口 #${entryId} 验收失败：${result.message}`
    return
  }
  acceptanceNotice.value = `入口 #${entryId} 验收通过：确认实际写到样式记录 ${status.writtenRowCode ?? ''}`
  await reload()
}

let requestNumber = 0
async function reload() {
  const current = ++requestNumber
  errorMessage.value = ''
  try {
    const payload = await listEntries(meta.key, filters.value)
    if (current !== requestNumber) return
    rows.value = payload.items
    total.value = payload.total
    refreshExtractRows()
  } catch (error) {
    if (current === requestNumber) errorMessage.value = error instanceof Error ? error.message : '业务列表读取失败'
  }
}

onMounted(() => {
  refreshObservations()
  refreshExtractRows()
  void reload()
})
</script>
