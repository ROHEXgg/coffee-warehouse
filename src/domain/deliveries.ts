import type { AppState, Delivery, DeliveryInput, Ingredient, Unit } from '../types'
import { addDays } from './dates'
import { DomainError } from './errors'
import { createId } from './id'

export function createDeliveryInState(state: AppState, input: DeliveryInput, today: string, createdAt: string): Delivery {
  const number = input.number.trim()
  const supplier = input.supplier.trim()
  if (!number) throw new DomainError('INVALID_NUMBER', 'Укажите номер поставки')
  if (state.deliveries.some((delivery) => delivery.number.toLowerCase() === number.toLowerCase())) {
    throw new DomainError('DUPLICATE_DELIVERY', 'Поставка с таким номером уже существует', 409)
  }
  if (!supplier) throw new DomainError('INVALID_SUPPLIER', 'Укажите поставщика')
  if (!input.receivedDate || input.receivedDate > today) {
    throw new DomainError('INVALID_DATE', 'Дата поступления не может быть в будущем')
  }
  if (!input.items.length) throw new DomainError('EMPTY_DELIVERY', 'Добавьте хотя бы одну строку поставки')
  for (const item of input.items) {
    if (!state.ingredients.some((ingredient) => ingredient.id === item.ingredientId)) {
      throw new DomainError('INGREDIENT_NOT_FOUND', 'Выберите ингредиент из справочника', 404)
    }
    if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
      throw new DomainError('INVALID_QUANTITY', 'Количество должно быть положительным целым числом')
    }
    if (!Number.isInteger(item.shelfLifeDays) || item.shelfLifeDays <= 0) {
      throw new DomainError('INVALID_SHELF_LIFE', 'Срок хранения должен быть положительным целым числом')
    }
  }
  const delivery: Delivery = {
    id: createId('delivery'),
    number,
    supplier,
    receivedDate: input.receivedDate,
    createdAt,
    items: input.items.map((item) => ({ ...item, id: createId('delivery-item') })),
  }
  state.deliveries.push(delivery)
  for (const item of delivery.items) {
    const batch = {
      id: createId('batch'),
      deliveryId: delivery.id,
      deliveryItemId: item.id,
      ingredientId: item.ingredientId,
      receivedQuantity: item.quantity,
      remainingQuantity: item.quantity,
      expiresAt: addDays(delivery.receivedDate, item.shelfLifeDays),
    }
    state.batches.push(batch)
    state.movements.push({
      id: createId('movement'),
      createdAt,
      type: 'delivery',
      ingredientId: item.ingredientId,
      batchId: batch.id,
      quantity: item.quantity,
      documentId: delivery.id,
    })
  }
  return delivery
}

export function createIngredientInState(state: AppState, name: string, unit: Unit, targetStock: number): Ingredient {
  const normalized = name.trim()
  if (!normalized) throw new DomainError('INVALID_NAME', 'Укажите название ингредиента')
  if (state.ingredients.some((item) => item.name.toLowerCase() === normalized.toLowerCase())) {
    throw new DomainError('DUPLICATE_INGREDIENT', 'Такой ингредиент уже есть', 409)
  }
  if (!Number.isInteger(targetStock) || targetStock < 0) {
    throw new DomainError('INVALID_TARGET', 'Целевой запас должен быть неотрицательным целым числом')
  }
  const ingredient: Ingredient = { id: createId('ingredient'), name: normalized, unit, targetStock }
  state.ingredients.push(ingredient)
  return ingredient
}

export function updateTargetInState(state: AppState, id: string, targetStock: number): Ingredient {
  if (!Number.isInteger(targetStock) || targetStock < 0) {
    throw new DomainError('INVALID_TARGET', 'Целевой запас должен быть неотрицательным целым числом')
  }
  const ingredient = state.ingredients.find((item) => item.id === id)
  if (!ingredient) throw new DomainError('INGREDIENT_NOT_FOUND', 'Ингредиент не найден', 404)
  ingredient.targetStock = targetStock
  return ingredient
}
