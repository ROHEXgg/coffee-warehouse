import { describe, expect, it } from 'vitest'
import { addDays } from '../src/domain/dates'
import { createDeliveryInState, createIngredientInState } from '../src/domain/deliveries'
import { DomainError } from '../src/domain/errors'
import { availablePortions, inventoryFor, isUsable, recommendations, restock, stopList } from '../src/domain/inventory'
import { createOrderInState, previewOrder } from '../src/domain/orders'
import { createDemoState } from '../src/mocks/demo'
import { cloneState, loadState, saveState, STORAGE_KEY } from '../src/mocks/store'

const TODAY = '2026-12-16'
const NOW = '2026-12-16T09:00:00.000Z'
const milk = (state: ReturnType<typeof createDemoState>) => inventoryFor(state, 'milk', TODAY)
const batch = (state: ReturnType<typeof createDemoState>, id: string) => state.batches.find((item) => item.id === id)!

describe('Контрольный пример со складом и FEFO', () => {
  it('отделяет физический остаток 600 мл от доступных 500 мл', () => {
    const state = createDemoState(TODAY)
    expect(milk(state)).toMatchObject({ physical: 600, available: 500, expired: 100 })
  })

  it('рассчитывает 2 латте и 3 капучино', () => {
    const state = createDemoState(TODAY)
    expect(availablePortions(state, state.dishes.find((dish) => dish.id === 'latte')!, TODAY)).toBe(2)
    expect(availablePortions(state, state.dishes.find((dish) => dish.id === 'cappuccino')!, TODAY)).toBe(3)
  })

  it('списывает 350 мл: первая партия пуста, во второй остается 150 мл', () => {
    const state = createDemoState(TODAY)
    const draft = cloneState(state)
    createOrderInState(draft, [{ dishId: 'latte', portions: 1 }, { dishId: 'cappuccino', portions: 1 }], TODAY, NOW)
    expect(milk(draft).available).toBe(150)
    expect(batch(draft, 'batch-milk-a').remainingQuantity).toBe(0)
    expect(batch(draft, 'batch-milk-b').remainingQuantity).toBe(150)
    expect(batch(draft, 'batch-milk-c').remainingQuantity).toBe(100)
    const milkAllocations = draft.orders.at(-1)!.allocations.filter((item) => item.ingredientId === 'milk')
    expect(milkAllocations).toEqual([
      { batchId: 'batch-milk-a', ingredientId: 'milk', quantity: 200 },
      { batchId: 'batch-milk-b', ingredientId: 'milk', quantity: 150 },
    ])
    expect(stopList(draft, TODAY).map((dish) => dish.id)).toContain('latte')
    expect(availablePortions(draft, draft.dishes.find((dish) => dish.id === 'cappuccino')!, TODAY)).toBe(1)
  })

  it('возвращает латте после поставки 50 мл', () => {
    const state = createDemoState(TODAY)
    createOrderInState(state, [{ dishId: 'latte', portions: 1 }, { dishId: 'cappuccino', portions: 1 }], TODAY, NOW)
    createDeliveryInState(state, {
      number: 'П-NEW', receivedDate: TODAY, supplier: 'Тест',
      items: [{ ingredientId: 'milk', quantity: 50, shelfLifeDays: 5 }],
    }, TODAY, NOW)
    expect(milk(state).available).toBe(200)
    expect(availablePortions(state, state.dishes.find((dish) => dish.id === 'latte')!, TODAY)).toBe(1)
  })

  it('отклоняет заказ на 550 мл без изменения состояния', () => {
    const state = createDemoState(TODAY)
    const draft = cloneState(state)
    const before = JSON.stringify(draft)
    const items = [{ dishId: 'latte', portions: 2 }, { dishId: 'cappuccino', portions: 1 }]
    const preview = previewOrder(draft, items, TODAY)
    expect(preview.requirements.find((item) => item.ingredientId === 'milk')).toMatchObject({ required: 550, available: 500, missing: 50 })
    expect(() => createOrderInState(draft, items, TODAY, NOW)).toThrowError(DomainError)
    expect(JSON.stringify(draft)).toBe(before)
  })
})

describe('Сроки, поставки и производные списки', () => {
  it('партия доступна в последний день и исключается на следующий', () => {
    const state = createDemoState(TODAY)
    const item = batch(state, 'batch-milk-a')
    item.expiresAt = TODAY
    expect(isUsable(item, TODAY)).toBe(true)
    expect(isUsable(item, addDays(TODAY, 1))).toBe(false)
  })

  it('не принимает повторный номер поставки', () => {
    const state = createDemoState(TODAY)
    const before = JSON.stringify(state)
    expect(() => createDeliveryInState(state, {
      number: 'п-1001', receivedDate: TODAY, supplier: 'Тест',
      items: [{ ingredientId: 'milk', quantity: 50, shelfLifeDays: 5 }],
    }, TODAY, NOW)).toThrowError(expect.objectContaining({ status: 409 }))
    expect(JSON.stringify(state)).toBe(before)
  })

  it('создает отдельные партии для одинакового ингредиента', () => {
    const state = createDemoState(TODAY)
    const count = state.batches.length
    const delivery = createDeliveryInState(state, {
      number: 'П-DOUBLE', receivedDate: TODAY, supplier: 'Тест',
      items: [
        { ingredientId: 'milk', quantity: 50, shelfLifeDays: 2 },
        { ingredientId: 'milk', quantity: 70, shelfLifeDays: 5 },
      ],
    }, TODAY, NOW)
    expect(state.batches.length).toBe(count + 2)
    expect(delivery.items[0].id).not.toBe(delivery.items[1].id)
  })

  it('новый ингредиент имеет нулевой остаток и попадает в закупки', () => {
    const state = createDemoState(TODAY)
    const ingredient = createIngredientInState(state, 'Миндаль', 'г', 500)
    expect(inventoryFor(state, ingredient.id, TODAY).available).toBe(0)
    expect(restock(state, TODAY).find((item) => item.ingredientId === ingredient.id)?.missing).toBe(500)
  })

  it('предлагает закупить 500 мл при цели 1000 и запасе 500', () => {
    const state = createDemoState(TODAY)
    expect(restock(state, TODAY).find((item) => item.ingredientId === 'milk')).toMatchObject({ targetStock: 1000, available: 500, missing: 500 })
  })

  it('пересчитывает рекомендации после расхода срочной партии', () => {
    const state = createDemoState(TODAY)
    expect(recommendations(state, TODAY).some((item) => item.batchId === 'batch-milk-a')).toBe(true)
    createOrderInState(state, [{ dishId: 'latte', portions: 1 }, { dishId: 'cappuccino', portions: 1 }], TODAY, NOW)
    expect(recommendations(state, TODAY).some((item) => item.batchId === 'batch-milk-a')).toBe(false)
  })

  it('сохраняет историю и остатки без повторного добавления демо-данных', () => {
    const state = createDemoState(TODAY)
    saveState(state)
    const orderCount = state.orders.length
    const batchCount = state.batches.length
    const restored = loadState()
    expect(restored.orders.length).toBe(orderCount)
    expect(restored.batches.length).toBe(batchCount)
    expect(localStorage.getItem(STORAGE_KEY)).toBe(JSON.stringify(state))
  })
})
