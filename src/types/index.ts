export type Unit = 'г' | 'мл' | 'шт'
export type MovementType = 'delivery' | 'order'

export interface Ingredient {
  id: string
  name: string
  unit: Unit
  targetStock: number
}

export interface DeliveryItem {
  id: string
  ingredientId: string
  quantity: number
  shelfLifeDays: number
}

export interface Delivery {
  id: string
  number: string
  createdAt: string
  receivedDate: string
  supplier: string
  items: DeliveryItem[]
}

export interface Batch {
  id: string
  deliveryId: string
  deliveryItemId: string
  ingredientId: string
  receivedQuantity: number
  remainingQuantity: number
  expiresAt: string
}

export interface RecipeItem {
  ingredientId: string
  quantityPerServing: number
}

export interface Dish {
  id: string
  name: string
  category: string
  priceKopecks: number
  recipe: RecipeItem[]
}

export interface OrderItem {
  dishId: string
  name: string
  portions: number
  unitPriceKopecks: number
}

export interface Allocation {
  batchId: string
  ingredientId: string
  quantity: number
}

export interface Order {
  id: string
  number: string
  createdAt: string
  items: OrderItem[]
  totalKopecks: number
  allocations: Allocation[]
}

export interface Movement {
  id: string
  createdAt: string
  type: MovementType
  ingredientId: string
  batchId: string
  quantity: number
  documentId: string
}

export interface AppState {
  version: 1
  ingredients: Ingredient[]
  deliveries: Delivery[]
  batches: Batch[]
  dishes: Dish[]
  orders: Order[]
  movements: Movement[]
}

export interface Deficit {
  ingredientId: string
  required: number
  available: number
  missing: number
}

export interface DishWithAvailability extends Dish {
  availablePortions: number
  deficits: Deficit[]
}

export interface InventoryItem {
  ingredientId: string
  physical: number
  available: number
  expired: number
  nearestExpiresAt: string | null
  status: 'ok' | 'low' | 'out' | 'expiring'
}

export interface OrderRequestItem {
  dishId: string
  portions: number
}

export interface OrderPreview {
  items: OrderItem[]
  totalKopecks: number
  requirements: Array<Deficit & { unit: Unit; name: string }>
  canSubmit: boolean
}

export interface RestockItem {
  ingredientId: string
  targetStock: number
  available: number
  missing: number
  blockedDishes: string[]
}

export interface Recommendation {
  dishId: string
  dishName: string
  batchId: string
  ingredientId: string
  ingredientName: string
  daysLeft: number
  batchRemaining: number
  quantityPerServing: number
  share: number
  explanation: string
}

export interface ApiErrorBody {
  code: string
  message: string
  details?: unknown
}

export interface DeliveryInput {
  number: string
  receivedDate: string
  supplier: string
  items: Array<{
    ingredientId: string
    quantity: number
    shelfLifeDays: number
  }>
}

export interface DishInput {
  name: string
  category: string
  priceKopecks: number
  recipe: RecipeItem[]
}
