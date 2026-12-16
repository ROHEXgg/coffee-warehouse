import type { AppState, Dish, DishInput } from '../types'
import { DomainError } from './errors'
import { createId } from './id'

function validateDish(state: AppState, input: DishInput, currentId?: string): void {
  if (!input.name.trim()) throw new DomainError('INVALID_NAME', 'Укажите название блюда')
  if (!input.category.trim()) throw new DomainError('INVALID_CATEGORY', 'Укажите категорию')
  if (!Number.isInteger(input.priceKopecks) || input.priceKopecks < 0) {
    throw new DomainError('INVALID_PRICE', 'Цена должна быть неотрицательным числом')
  }
  if (state.dishes.some((dish) => dish.id !== currentId && dish.name.toLowerCase() === input.name.trim().toLowerCase())) {
    throw new DomainError('DUPLICATE_DISH', 'Блюдо с таким названием уже существует', 409)
  }
  if (!input.recipe.length) throw new DomainError('EMPTY_RECIPE', 'Добавьте хотя бы один ингредиент')
  const ids = new Set<string>()
  for (const item of input.recipe) {
    if (ids.has(item.ingredientId)) throw new DomainError('DUPLICATE_INGREDIENT', 'Ингредиент не должен повторяться в рецепте')
    ids.add(item.ingredientId)
    if (!state.ingredients.some((ingredient) => ingredient.id === item.ingredientId)) {
      throw new DomainError('INGREDIENT_NOT_FOUND', 'Ингредиент не найден', 404)
    }
    if (!Number.isInteger(item.quantityPerServing) || item.quantityPerServing <= 0) {
      throw new DomainError('INVALID_RECIPE_QUANTITY', 'Норма должна быть положительным целым числом')
    }
  }
}

export function createDishInState(state: AppState, input: DishInput): Dish {
  validateDish(state, input)
  const dish: Dish = { ...input, id: createId('dish'), name: input.name.trim(), category: input.category.trim() }
  state.dishes.push(dish)
  return dish
}

export function updateDishInState(state: AppState, id: string, input: DishInput): Dish {
  validateDish(state, input, id)
  const dish = state.dishes.find((item) => item.id === id)
  if (!dish) throw new DomainError('DISH_NOT_FOUND', 'Блюдо не найдено', 404)
  Object.assign(dish, input, { name: input.name.trim(), category: input.category.trim() })
  return dish
}
