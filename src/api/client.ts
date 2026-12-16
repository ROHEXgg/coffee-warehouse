import type {
  ApiErrorBody, AppState, Batch, Delivery, DeliveryInput, Dish, DishInput,
  DishWithAvailability, Ingredient, InventoryItem, Movement, Order, OrderPreview,
  OrderRequestItem, Recommendation, RestockItem, Unit,
} from '../types'

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '')

export class ApiError extends Error {
  status: number
  code: string
  details?: unknown

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const shouldFail = sessionStorage.getItem('coffee-demo-fail-next') === '1'
  if (shouldFail) sessionStorage.removeItem('coffee-demo-fail-next')
  let response: Response
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: {
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
        ...(shouldFail ? { 'x-demo-failure': '1' } : {}),
        ...init?.headers,
      },
    })
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'API недоступен. Проверьте соединение и настройки VITE_API_BASE_URL.')
  }
  const body = await response.json().catch(() => null) as ApiErrorBody | T | null
  if (!response.ok) {
    const error = body as ApiErrorBody | null
    throw new ApiError(response.status, error?.code ?? 'HTTP_ERROR', error?.message ?? `Ошибка запроса: ${response.status}`, error?.details)
  }
  return body as T
}

const json = (method: string, body: unknown): RequestInit => ({ method, body: JSON.stringify(body) })

export const api = {
  ingredients: () => request<Ingredient[]>('/ingredients'),
  createIngredient: (body: { name: string; unit: Unit; targetStock: number }) => request<Ingredient>('/ingredients', json('POST', body)),
  updateTarget: (id: string, targetStock: number) => request<Ingredient>(`/ingredients/${id}`, json('PATCH', { targetStock })),
  deliveries: () => request<Delivery[]>('/deliveries'),
  createDelivery: (body: DeliveryInput) => request<Delivery>('/deliveries', json('POST', body)),
  inventory: () => request<InventoryItem[]>('/inventory'),
  batches: (ingredientId?: string) => request<Batch[]>(`/batches${ingredientId ? `?ingredientId=${encodeURIComponent(ingredientId)}` : ''}`),
  movements: () => request<Movement[]>('/movements'),
  dishes: () => request<DishWithAvailability[]>('/dishes'),
  createDish: (body: DishInput) => request<Dish>('/dishes', json('POST', body)),
  updateDish: (id: string, body: DishInput) => request<Dish>(`/dishes/${id}`, json('PATCH', body)),
  orders: () => request<Order[]>('/orders'),
  previewOrder: (items: OrderRequestItem[]) => request<OrderPreview>('/orders/preview', json('POST', { items })),
  createOrder: (items: OrderRequestItem[]) => request<Order>('/orders', json('POST', { items })),
  stopList: () => request<DishWithAvailability[]>('/stop-list'),
  restock: () => request<RestockItem[]>('/restock'),
  recommendations: () => request<Recommendation[]>('/recommendations'),
  reset: () => request<AppState>('/demo/reset', json('POST', {})),
}

export function scheduleDemoFailure(): void {
  sessionStorage.setItem('coffee-demo-fail-next', '1')
}
