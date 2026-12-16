import { delay, http, HttpResponse } from 'msw'
import { toDateOnly } from '../domain/dates'
import { createDeliveryInState, createIngredientInState, updateTargetInState } from '../domain/deliveries'
import { createDishInState, updateDishInState } from '../domain/dishes'
import { DomainError } from '../domain/errors'
import { dishesWithAvailability, inventory, recommendations, restock, stopList } from '../domain/inventory'
import { createOrderInState, previewOrder } from '../domain/orders'
import type { DeliveryInput, DishInput, OrderRequestItem, Unit } from '../types'
import { cloneState, loadState, resetState, saveState } from './store'

const now = () => new Date().toISOString()

function ok<T>(data: T, status = 200): Response {
  return HttpResponse.json(JSON.parse(JSON.stringify(data)), { status })
}

function fail(error: unknown): Response {
  if (error instanceof DomainError) {
    return ok({ code: error.code, message: error.message, details: error.details }, error.status)
  }
  console.error(error)
  return ok({ code: 'INTERNAL_ERROR', message: 'Не удалось выполнить операцию. Попробуйте еще раз.' }, 500)
}

async function readJson<T>(request: Request): Promise<T> {
  try {
    return await request.json() as T
  } catch {
    throw new DomainError('INVALID_JSON', 'Некорректное тело запроса')
  }
}

function simulatedFailure(request: Request): Response | null {
  if (request.headers.get('x-demo-failure') === '1') {
    return ok({ code: 'DEMO_ERROR', message: 'Демонстрационная ошибка API. Нажмите «Повторить».' }, 503)
  }
  return null
}

function get(url: string, resolver: (request: Request, urlObj: URL) => unknown) {
  return http.get(url, async ({ request }) => {
    await delay(250)
    const failure = simulatedFailure(request)
    if (failure) return failure
    try {
      return ok(resolver(request, new URL(request.url)))
    } catch (error) {
      return fail(error)
    }
  })
}

function mutation(method: 'post' | 'patch', url: string, resolver: (request: Request) => Promise<{ data: unknown; status?: number }>) {
  return http[method](url, async ({ request }) => {
    await delay(250)
    const failure = simulatedFailure(request)
    if (failure) return failure
    try {
      const result = await resolver(request)
      return ok(result.data, result.status)
    } catch (error) {
      return fail(error)
    }
  })
}

export const handlers = [
  get('/api/ingredients', () => loadState().ingredients),
  mutation('post', '/api/ingredients', async (request) => {
    const body = await readJson<{ name: string; unit: Unit; targetStock: number }>(request)
    if (!['г', 'мл', 'шт'].includes(body.unit)) throw new DomainError('INVALID_UNIT', 'Выберите единицу измерения')
    const draft = cloneState(loadState())
    const data = createIngredientInState(draft, body.name, body.unit, body.targetStock)
    saveState(draft)
    return { data, status: 201 }
  }),
  mutation('patch', '/api/ingredients/:id', async (request) => {
    const body = await readJson<{ targetStock: number }>(request)
    const id = new URL(request.url).pathname.split('/').at(-1)!
    const draft = cloneState(loadState())
    const data = updateTargetInState(draft, id, body.targetStock)
    saveState(draft)
    return { data }
  }),
  get('/api/deliveries', () => [...loadState().deliveries].sort((a, b) => b.receivedDate.localeCompare(a.receivedDate) || b.createdAt.localeCompare(a.createdAt))),
  mutation('post', '/api/deliveries', async (request) => {
    const body = await readJson<DeliveryInput>(request)
    const draft = cloneState(loadState())
    const data = createDeliveryInState(draft, body, toDateOnly(), now())
    saveState(draft)
    return { data, status: 201 }
  }),
  get('/api/inventory', () => inventory(loadState(), toDateOnly())),
  get('/api/batches', (_request, url) => {
    const ingredientId = url.searchParams.get('ingredientId')
    return loadState().batches.filter((batch) => !ingredientId || batch.ingredientId === ingredientId)
  }),
  get('/api/movements', () => [...loadState().movements].sort((a, b) => b.createdAt.localeCompare(a.createdAt))),
  get('/api/dishes', () => dishesWithAvailability(loadState(), toDateOnly())),
  mutation('post', '/api/dishes', async (request) => {
    const body = await readJson<DishInput>(request)
    const draft = cloneState(loadState())
    const data = createDishInState(draft, body)
    saveState(draft)
    return { data, status: 201 }
  }),
  mutation('patch', '/api/dishes/:id', async (request) => {
    const body = await readJson<DishInput>(request)
    const id = new URL(request.url).pathname.split('/').at(-1)!
    const draft = cloneState(loadState())
    const data = updateDishInState(draft, id, body)
    saveState(draft)
    return { data }
  }),
  get('/api/orders', () => [...loadState().orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt))),
  mutation('post', '/api/orders/preview', async (request) => {
    const body = await readJson<{ items: OrderRequestItem[] }>(request)
    return { data: previewOrder(loadState(), body.items, toDateOnly()) }
  }),
  mutation('post', '/api/orders', async (request) => {
    const body = await readJson<{ items: OrderRequestItem[] }>(request)
    const draft = cloneState(loadState())
    const data = createOrderInState(draft, body.items, toDateOnly(), now())
    saveState(draft)
    return { data, status: 201 }
  }),
  get('/api/stop-list', () => stopList(loadState(), toDateOnly())),
  get('/api/restock', () => restock(loadState(), toDateOnly())),
  get('/api/recommendations', () => recommendations(loadState(), toDateOnly())),
  mutation('post', '/api/demo/reset', async () => ({ data: resetState() })),
]
