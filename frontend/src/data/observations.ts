import type { GestureObservation } from './types'

// 点按观测独立持久化：与业务记录分开放，刷新或重开浏览器都还在，
// 复查时按实际行状态与原待验记录核对，而不是凭当前指针位置猜测。
const STORAGE_KEY = 'chunk-station:observations'

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function readStorage(): GestureObservation[] {
  if (typeof window === 'undefined' || !window.localStorage) {
    return []
  }
  const raw = window.localStorage.getItem(STORAGE_KEY)
  if (!raw) {
    return []
  }
  try {
    const parsed = JSON.parse(raw) as GestureObservation[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

let cache: GestureObservation[] | null = null

function allObservations(): GestureObservation[] {
  if (cache === null) {
    cache = readStorage()
  }
  return cache
}

function persist(next: GestureObservation[]): void {
  cache = next
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  }
}

/** 全部观测，新的在前；可按模块过滤。 */
export function listObservations(moduleKey?: string): GestureObservation[] {
  const all = moduleKey ? allObservations().filter((obs) => obs.module === moduleKey) : allObservations()
  return clone(all).sort((a, b) => b.id - a.id)
}

export function saveObservation(input: Omit<GestureObservation, 'id'>): GestureObservation {
  const all = allObservations()
  const id = Math.max(0, ...all.map((obs) => obs.id)) + 1
  const observation: GestureObservation = { ...clone(input), id }
  persist([...all, observation])
  return observation
}

/** 把一条已有观测关联到待验入口（入口清单办理时建立可追溯的联系）。 */
export function linkObservationToEntry(observationId: number, entryId: number): GestureObservation | null {
  const all = allObservations()
  const index = all.findIndex((obs) => obs.id === observationId)
  if (index < 0) {
    return null
  }
  const updated: GestureObservation = { ...all[index], entryId }
  const next = [...all]
  next[index] = updated
  persist(next)
  return updated
}

export function observationsForEntry(entryId: number): GestureObservation[] {
  return listObservations().filter((obs) => obs.entryId === entryId)
}

/** 某行最近一次「已确认」观测：恢复复查时据此回查，而不是再次确认。 */
export function latestConfirmForRow(moduleKey: string, rowId: number): GestureObservation | null {
  return (
    listObservations(moduleKey).find(
      (obs) => obs.rowId === rowId && obs.disposition === '已确认' && obs.writtenRowId === rowId,
    ) ?? null
  )
}

export function clearObservations(): void {
  persist([])
}

export function observationStorageKey(): string {
  return STORAGE_KEY
}
