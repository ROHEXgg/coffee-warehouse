import type { AppState, Order, OrderPreview, OrderRequestItem } from '../types'
import { DomainError } from './errors'
import { createId } from './id'
import { inventoryFor, isUsable } from './inventory'

export function previewOrder(state: AppState, input: OrderRequestItem[], today: string): OrderPreview {
  if (!input.length) throw new DomainError('EMPTY_ORDER', 'Добавьте хотя бы одно блюдо в заказ')
  const merged = new Map<string, number>()
  for (const item of input) {
    if (!Number.isInteger(item.portions) || item.portions <= 0) {
      throw new DomainError('INVALID_PORTIONS', 'Количество порций должно быть положительным целым числом')
    }
    merged.set(item.dishId, (merged.get(item.dishId) ?? 0) + item.portions)
  }
  const items = [...merged].map(([dishId, portions]) => {
    const dish = state.dishes.find((item) => item.id === dishId)
    if (!dish) throw new DomainError('DISH_NOT_FOUND', 'Блюдо не найдено', 404)
    return { dishId, name: dish.name, portions, unitPriceKopecks: dish.priceKopecks }
  })
  const requiredByIngredient = new Map<string, number>()
  for (const item of items) {
    const dish = state.dishes.find((candidate) => candidate.id === item.dishId)!
    for (const recipeItem of dish.recipe) {
      requiredByIngredient.set(
        recipeItem.ingredientId,
        (requiredByIngredient.get(recipeItem.ingredientId) ?? 0) + recipeItem.quantityPerServing * item.portions,
      )
    }
  }
  const requirements = [...requiredByIngredient].map(([ingredientId, required]) => {
    const ingredient = state.ingredients.find((item) => item.id === ingredientId)
    if (!ingredient) throw new DomainError('INGREDIENT_NOT_FOUND', 'Ингредиент рецепта не найден', 404)
    const available = inventoryFor(state, ingredientId, today).available
    return {
      ingredientId,
      name: ingredient.name,
      unit: ingredient.unit,
      required,
      available,
      missing: Math.max(0, required - available),
    }
  }).sort((a, b) => b.missing - a.missing || a.name.localeCompare(b.name, 'ru'))
  return {
    items,
    totalKopecks: items.reduce((sum, item) => sum + item.portions * item.unitPriceKopecks, 0),
    requirements,
    canSubmit: requirements.every((item) => item.missing === 0),
  }
}

export function createOrderInState(state: AppState, input: OrderRequestItem[], today: string, createdAt: string): Order {
  const preview = previewOrder(state, input, today)
  const shortages = preview.requirements.filter((item) => item.missing > 0)
  if (shortages.length) {
    throw new DomainError(
      'INSUFFICIENT_STOCK',
      'Недостаточно ингредиентов. Заказ не сохранен, остатки не изменены.',
      409,
      shortages.map(({ ingredientId, required, available, missing }) => ({ ingredientId, required, available, missing })),
    )
  }
  const allocations: Order['allocations'] = []
  for (const requirement of preview.requirements) {
    let remaining = requirement.required
    const batches = state.batches
      .filter((batch) => batch.ingredientId === requirement.ingredientId && isUsable(batch, today))
      .sort((a, b) => {
        const deliveryA = state.deliveries.find((delivery) => delivery.id === a.deliveryId)
        const deliveryB = state.deliveries.find((delivery) => delivery.id === b.deliveryId)
        return a.expiresAt.localeCompare(b.expiresAt)
          || (deliveryA?.receivedDate ?? '').localeCompare(deliveryB?.receivedDate ?? '')
          || a.id.localeCompare(b.id)
      })
    for (const batch of batches) {
      if (!remaining) break
      const quantity = Math.min(remaining, batch.remainingQuantity)
      if (!quantity) continue
      batch.remainingQuantity -= quantity
      remaining -= quantity
      allocations.push({ batchId: batch.id, ingredientId: batch.ingredientId, quantity })
    }
    if (remaining > 0) throw new DomainError('STOCK_CHANGED', 'Остатки изменились. Повторите проверку заказа.', 409)
  }
  const order: Order = {
    id: createId('order'),
    number: `З-${String(state.orders.length + 1).padStart(4, '0')}`,
    createdAt,
    items: preview.items,
    totalKopecks: preview.totalKopecks,
    allocations,
  }
  state.orders.push(order)
  for (const allocation of allocations) {
    state.movements.push({
      id: createId('movement'),
      createdAt,
      type: 'order',
      ingredientId: allocation.ingredientId,
      batchId: allocation.batchId,
      quantity: allocation.quantity,
      documentId: order.id,
    })
  }
  return order
}
