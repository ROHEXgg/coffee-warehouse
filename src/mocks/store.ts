import type { AppState } from '../types'
import { createDemoState } from './demo'

export const STORAGE_KEY = 'coffee-warehouse:v1'

export function cloneState(state: AppState): AppState {
  return structuredClone(state)
}

export function loadState(): AppState {
  const raw = localStorage.getItem(STORAGE_KEY)
  if (!raw) {
    const initial = createDemoState()
    localStorage.setItem(STORAGE_KEY, JSON.stringify(initial))
    return initial
  }
  try {
    const parsed = JSON.parse(raw) as AppState
    if (parsed.version !== 1 || !Array.isArray(parsed.ingredients) || !Array.isArray(parsed.batches)) {
      throw new Error('invalid state')
    }
    return parsed
  } catch {
    const initial = createDemoState()
    localStorage.setItem(STORAGE_KEY, JSON.stringify(initial))
    return initial
  }
}

export function saveState(state: AppState): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
}

export function resetState(): AppState {
  const initial = createDemoState()
  saveState(initial)
  return initial
}
