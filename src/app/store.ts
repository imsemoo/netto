import { reactive } from 'vue'
import type { LocationQuery, Router } from 'vue-router'
import type { RangeKey } from '../data/generate'

export type ViewState = 'ready' | 'loading' | 'empty' | 'error'

export const RANGES: RangeKey[] = ['7d', '30d', '90d']
export const VIEW_STATES: ViewState[] = ['ready', 'loading', 'empty', 'error']

const DEFAULT_RANGE: RangeKey = '30d'
const DEFAULT_STATE: ViewState = 'ready'
const SIMULATED_LOAD_MS = 400

export const store = reactive({
  range: DEFAULT_RANGE as RangeKey,
  state: DEFAULT_STATE as ViewState,
})

let router: Router | null = null
let loadTimer: ReturnType<typeof setTimeout> | undefined

const isRange = (v: unknown): v is RangeKey => RANGES.includes(v as RangeKey)
const isViewState = (v: unknown): v is ViewState => VIEW_STATES.includes(v as ViewState)

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** Writes range and state into the query, dropping defaults and keeping every other param. */
function writeQuery(): void {
  if (!router) return
  const query: LocationQuery = { ...router.currentRoute.value.query }
  delete query.range
  delete query.state
  if (store.range !== DEFAULT_RANGE) query.range = store.range
  if (store.state !== DEFAULT_STATE) query.state = store.state
  router.replace({ query })
}

/** Reads `?range=` and `?state=` once the first route resolves. */
export async function connectRouter(appRouter: Router): Promise<void> {
  router = appRouter
  await appRouter.isReady()
  const { range, state } = appRouter.currentRoute.value.query
  if (isRange(range)) store.range = range
  if (isViewState(state)) store.state = state
}

/** Switches range with a simulated load; the transient loading is not written to the URL. */
export function setRange(range: RangeKey): void {
  clearTimeout(loadTimer)
  store.range = range
  store.state = 'ready'
  writeQuery()
  if (prefersReducedMotion()) return
  store.state = 'loading'
  loadTimer = setTimeout(() => {
    store.state = 'ready'
  }, SIMULATED_LOAD_MS)
}

export function setState(state: ViewState): void {
  clearTimeout(loadTimer)
  store.state = state
  writeQuery()
}

export function retry(): void {
  setState('ready')
}

export function resetRange(): void {
  setRange(DEFAULT_RANGE)
}
