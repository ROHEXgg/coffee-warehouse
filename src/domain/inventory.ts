import type {
  AppState, Batch, Deficit, Dish, DishWithAvailability, Ingredient,
  InventoryItem, Recommendation, RestockItem,
} from '../types'
import { daysLeft } from './dates'

export type BatchStatus = 'consumed' | 'expired' | 'today' | 'soon' | 'ok'

export function batchStatus(batch: Batch, today: string): BatchStatus {
  if (batch.remainingQuantity === 0) return 'consumed'
  const left = daysLeft(batch.expiresAt, today)
  if (left < 0) return 'expired'
  if (left === 0) return 'today'
  if (left <= 3) return 'soon'
  return 'ok'
}

export function isUsable(batch: Batch, today: string): boolean {
  return batch.remainingQuantity > 0 && daysLeft(batch.expiresAt, today) >= 0
}

export function inventoryFor(state: AppState, ingredientId: string, today: string): InventoryItem {
  const ingredient = state.ingredients.find((item) => item.id === ingredientId)
  const batches = state.batches.filter((batch) => batch.ingredientId === ingredientId)
  const usable = batches.filter((batch) => isUsable(batch, today))
  const available = usable.reduce((sum, batch) => sum + batch.remainingQuantity, 0)
  const physical = batches.reduce((sum, batch) => sum + batch.remainingQuantity, 0)
  const nearestExpiresAt = usable.length
    ? [...usable].sort((a, b) => a.expiresAt.localeCompare(b.expiresAt))[0].expiresAt
    : null
  const expiring = usable.some((batch) => daysLeft(batch.expiresAt, today) <= 3)
  return {
    ingredientId,
    physical,
    available,
    expired: physical - available,
    nearestExpiresAt,
    status: available === 0 ? 'out' : expiring ? 'expiring' : available < (ingredient?.targetStock ?? 0) ? 'low' : 'ok',
  }
}

export function inventory(state: AppState, today: string): InventoryItem[] {
  return state.ingredients.map((ingredient) => inventoryFor(state, ingredient.id, today))
}

export function deficitsForDish(state: AppState, dish: Dish, today: string, portions = 1): Deficit[] {
  return dish.recipe.flatMap((item) => {
    const required = item.quantityPerServing * portions
    const available = inventoryFor(state, item.ingredientId, today).available
    return available >= required
      ? []
      : [{ ingredientId: item.ingredientId, required, available, missing: required - available }]
  })
}

export function availablePortions(state: AppState, dish: Dish, today: string): number {
  if (!dish.recipe.length) return 0
  return Math.min(...dish.recipe.map((item) => {
    const available = inventoryFor(state, item.ingredientId, today).available
    return item.quantityPerServing > 0 ? Math.floor(available / item.quantityPerServing) : 0
  }))
}

export function dishesWithAvailability(state: AppState, today: string): DishWithAvailability[] {
  return state.dishes.map((dish) => ({
    ...dish,
    availablePortions: availablePortions(state, dish, today),
    deficits: deficitsForDish(state, dish, today),
  }))
}

export function stopList(state: AppState, today: string): DishWithAvailability[] {
  return dishesWithAvailability(state, today).filter((dish) => dish.availablePortions === 0)
}

export function restock(state: AppState, today: string): RestockItem[] {
  const unavailable = stopList(state, today)
  return state.ingredients.flatMap((ingredient) => {
    const available = inventoryFor(state, ingredient.id, today).available
    const missing = Math.max(0, ingredient.targetStock - available)
    if (!missing) return []
    const blockedDishes = unavailable
      .filter((dish) => dish.deficits.some((deficit) => deficit.ingredientId === ingredient.id))
      .map((dish) => dish.name)
    return [{
      ingredientId: ingredient.id,
      targetStock: ingredient.targetStock,
      available,
      missing,
      blockedDishes,
    }]
  }).sort((a, b) =>
    b.blockedDishes.length - a.blockedDishes.length
    || (b.missing / (state.ingredients.find((i) => i.id === b.ingredientId)?.targetStock || 1))
      - (a.missing / (state.ingredients.find((i) => i.id === a.ingredientId)?.targetStock || 1))
    || a.ingredientId.localeCompare(b.ingredientId))
}

export function recommendations(state: AppState, today: string): Recommendation[] {
  return dishesWithAvailability(state, today).flatMap((dish) => {
    if (dish.availablePortions < 1) return []
    const candidates = dish.recipe.flatMap((recipeItem) => {
      const ingredient = state.ingredients.find((item) => item.id === recipeItem.ingredientId)
      return state.batches
        .filter((batch) => batch.ingredientId === recipeItem.ingredientId && isUsable(batch, today))
        .filter((batch) => daysLeft(batch.expiresAt, today) <= 3)
        .map((batch) => ({
          dishId: dish.id,
          dishName: dish.name,
          batchId: batch.id,
          ingredientId: batch.ingredientId,
          ingredientName: ingredient?.name ?? 'Ингредиент',
          daysLeft: daysLeft(batch.expiresAt, today),
          batchRemaining: batch.remainingQuantity,
          quantityPerServing: recipeItem.quantityPerServing,
          share: Math.min(recipeItem.quantityPerServing, batch.remainingQuantity) / batch.remainingQuantity,
        }))
    })
    if (!candidates.length) return []
    candidates.sort((a, b) => a.daysLeft - b.daysLeft || b.share - a.share || a.batchId.localeCompare(b.batchId))
    const best = candidates[0]
    const dateText = best.daysLeft === 0 ? 'сегодня' : best.daysLeft === 1 ? 'завтра' : `через ${best.daysLeft} дня`
    return [{
      ...best,
      explanation: `${best.dishName} — ${dateText} истекает срок ${best.batchRemaining} ${state.ingredients.find((i) => i.id === best.ingredientId)?.unit ?? ''} ${best.ingredientName.toLowerCase()}. Одна порция расходует ${best.quantityPerServing} ${state.ingredients.find((i) => i.id === best.ingredientId)?.unit ?? ''}`,
    }]
  }).sort((a, b) => a.daysLeft - b.daysLeft || b.share - a.share || a.dishName.localeCompare(b.dishName, 'ru'))
}

export function ingredientById(state: AppState, id: string): Ingredient {
  const ingredient = state.ingredients.find((item) => item.id === id)
  if (!ingredient) throw new Error(`Ингредиент ${id} не найден`)
  return ingredient
}
