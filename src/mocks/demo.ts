import { addDays, toDateOnly } from '../domain/dates'
import { createOrderInState } from '../domain/orders'
import type { AppState, Delivery, Ingredient, Unit } from '../types'

const ingredients: Ingredient[] = [
  { id: 'coffee', name: 'Кофейные зерна', unit: 'г', targetStock: 2000 },
  { id: 'milk', name: 'Молоко', unit: 'мл', targetStock: 1000 },
  { id: 'cream', name: 'Сливки', unit: 'мл', targetStock: 1000 },
  { id: 'cocoa', name: 'Какао', unit: 'г', targetStock: 500 },
  { id: 'sugar', name: 'Сахар', unit: 'г', targetStock: 3000 },
  { id: 'vanilla', name: 'Ванильный сироп', unit: 'мл', targetStock: 1000 },
  { id: 'caramel', name: 'Карамельный сироп', unit: 'мл', targetStock: 1000 },
  { id: 'flour', name: 'Мука', unit: 'г', targetStock: 3000 },
  { id: 'eggs', name: 'Яйца', unit: 'шт', targetStock: 10 },
  { id: 'butter', name: 'Сливочное масло', unit: 'г', targetStock: 1000 },
  { id: 'chocolate', name: 'Шоколад', unit: 'г', targetStock: 500 },
  { id: 'berries', name: 'Ягоды', unit: 'г', targetStock: 800 },
  { id: 'cottage-cheese', name: 'Творог', unit: 'г', targetStock: 1000 },
  { id: 'baking-powder', name: 'Разрыхлитель', unit: 'г', targetStock: 500 },
  { id: 'water', name: 'Вода', unit: 'мл', targetStock: 5000 },
]

type SeedItem = [string, string, Unit, number, number, number]

function isoAt(date: string, time: string): string {
  return new Date(`${date}T${time}:00`).toISOString()
}

export function createDemoState(today = toDateOnly()): AppState {
  const state: AppState = {
    version: 1,
    ingredients: structuredClone(ingredients),
    deliveries: [],
    batches: [],
    dishes: [
      { id: 'espresso', name: 'Эспрессо', category: 'Кофе', priceKopecks: 15000, recipe: [{ ingredientId: 'coffee', quantityPerServing: 18 }] },
      { id: 'americano', name: 'Американо', category: 'Кофе', priceKopecks: 18000, recipe: [{ ingredientId: 'coffee', quantityPerServing: 18 }, { ingredientId: 'water', quantityPerServing: 150 }] },
      { id: 'cappuccino', name: 'Капучино', category: 'Кофе', priceKopecks: 25000, recipe: [{ ingredientId: 'coffee', quantityPerServing: 18 }, { ingredientId: 'milk', quantityPerServing: 150 }] },
      { id: 'latte', name: 'Латте', category: 'Кофе', priceKopecks: 28000, recipe: [{ ingredientId: 'coffee', quantityPerServing: 18 }, { ingredientId: 'milk', quantityPerServing: 200 }] },
      { id: 'cocoa', name: 'Какао', category: 'Напитки', priceKopecks: 22000, recipe: [{ ingredientId: 'milk', quantityPerServing: 200 }, { ingredientId: 'cocoa', quantityPerServing: 20 }, { ingredientId: 'sugar', quantityPerServing: 10 }] },
      { id: 'hot-chocolate', name: 'Горячий шоколад', category: 'Напитки', priceKopecks: 29000, recipe: [{ ingredientId: 'milk', quantityPerServing: 150 }, { ingredientId: 'chocolate', quantityPerServing: 50 }, { ingredientId: 'cream', quantityPerServing: 30 }] },
      { id: 'syrniki', name: 'Сырники', category: 'Десерты', priceKopecks: 32000, recipe: [{ ingredientId: 'cottage-cheese', quantityPerServing: 200 }, { ingredientId: 'eggs', quantityPerServing: 2 }, { ingredientId: 'flour', quantityPerServing: 40 }, { ingredientId: 'sugar', quantityPerServing: 20 }] },
      { id: 'waffles', name: 'Вафли', category: 'Десерты', priceKopecks: 28000, recipe: [{ ingredientId: 'flour', quantityPerServing: 150 }, { ingredientId: 'eggs', quantityPerServing: 2 }, { ingredientId: 'butter', quantityPerServing: 50 }, { ingredientId: 'sugar', quantityPerServing: 30 }, { ingredientId: 'baking-powder', quantityPerServing: 5 }, { ingredientId: 'water', quantityPerServing: 100 }] },
      { id: 'muffin', name: 'Ягодный кекс', category: 'Десерты', priceKopecks: 24000, recipe: [{ ingredientId: 'flour', quantityPerServing: 120 }, { ingredientId: 'eggs', quantityPerServing: 2 }, { ingredientId: 'butter', quantityPerServing: 50 }, { ingredientId: 'sugar', quantityPerServing: 50 }, { ingredientId: 'baking-powder', quantityPerServing: 5 }, { ingredientId: 'berries', quantityPerServing: 50 }] },
      { id: 'brownie', name: 'Брауни', category: 'Десерты', priceKopecks: 27000, recipe: [{ ingredientId: 'chocolate', quantityPerServing: 80 }, { ingredientId: 'butter', quantityPerServing: 80 }, { ingredientId: 'eggs', quantityPerServing: 2 }, { ingredientId: 'flour', quantityPerServing: 60 }, { ingredientId: 'sugar', quantityPerServing: 80 }] },
    ],
    orders: [],
    movements: [],
  }

  const addDelivery = (id: string, number: string, receivedOffset: number, supplier: string, items: SeedItem[]) => {
    const receivedDate = addDays(today, receivedOffset)
    const delivery: Delivery = {
      id, number, receivedDate, supplier, createdAt: isoAt(receivedDate, '09:30'),
      items: items.map(([itemId, ingredientId, , quantity, shelfLifeDays]) => ({ id: itemId, ingredientId, quantity, shelfLifeDays })),
    }
    state.deliveries.push(delivery)
    for (const [index, item] of delivery.items.entries()) {
      const seed = items[index]
      const batch = {
        id: `batch-${item.id}`,
        deliveryId: id,
        deliveryItemId: item.id,
        ingredientId: item.ingredientId,
        receivedQuantity: item.quantity,
        remainingQuantity: seed[5],
        expiresAt: addDays(receivedDate, item.shelfLifeDays),
      }
      state.batches.push(batch)
      state.movements.push({
        id: `movement-${item.id}`,
        createdAt: delivery.createdAt,
        type: 'delivery',
        ingredientId: item.ingredientId,
        batchId: batch.id,
        quantity: item.quantity,
        documentId: id,
      })
    }
  }

  addDelivery('delivery-1', 'П-1001', -10, 'Молочный дом', [
    ['milk-a', 'milk', 'мл', 200, 11, 200],
    ['cream-a', 'cream', 'мл', 600, 12, 600],
    ['eggs-a', 'eggs', 'шт', 2, 20, 2],
    ['butter-a', 'butter', 'г', 1000, 30, 1000],
  ])
  addDelivery('delivery-2', 'П-1002', -8, 'Кофе Трейд', [
    ['coffee-a', 'coffee', 'г', 1000, 68, 1000],
    ['cocoa-a', 'cocoa', 'г', 500, 38, 500],
    ['chocolate-a', 'chocolate', 'г', 100, 2, 100],
    ['sugar-a', 'sugar', 'г', 3000, 108, 3000],
  ])
  addDelivery('delivery-3', 'П-1003', -6, 'Бакалея', [
    ['flour-a', 'flour', 'г', 2000, 26, 2000],
    ['baking-a', 'baking-powder', 'г', 500, 106, 500],
    ['cottage-a', 'cottage-cheese', 'г', 1000, 12, 1000],
    ['berries-a', 'berries', 'г', 500, 7, 500],
  ])
  addDelivery('delivery-4', 'П-1004', -3, 'Кофе Трейд', [
    ['milk-b', 'milk', 'мл', 300, 8, 300],
    ['coffee-b', 'coffee', 'г', 1000, 93, 1000],
    ['vanilla-a', 'vanilla', 'мл', 1000, 43, 1000],
    ['caramel-a', 'caramel', 'мл', 1000, 18, 1000],
  ])
  addDelivery('delivery-5', 'П-1005', -3, 'Сладкий мир', [
    ['milk-c', 'milk', 'мл', 100, 2, 100],
    ['cream-b', 'cream', 'мл', 400, 13, 400],
    ['flour-b', 'flour', 'г', 1000, 33, 1000],
    ['berries-b', 'berries', 'г', 100, 1, 100],
    ['water-a', 'water', 'мл', 5000, 368, 5000],
  ])

  createOrderInState(state, [
    { dishId: 'espresso', portions: 2 },
    { dishId: 'americano', portions: 1 },
  ], today, isoAt(addDays(today, -1), '11:20'))
  createOrderInState(state, [{ dishId: 'waffles', portions: 1 }], today, isoAt(today, '08:40'))
  return state
}
