import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { api } from '../api/client'
import { useData } from '../hooks/DataContext'
import { useToast } from '../hooks/ToastContext'
import type { DishWithAvailability, Ingredient } from '../types'
import { FieldError } from './Common'
import { Modal } from './Modal'

interface RecipeRow { key: string; ingredientId: string; quantity: string }

export function DishForm({ ingredients, dish, onClose }: { ingredients: Ingredient[]; dish?: DishWithAvailability; onClose: () => void }) {
  const [name, setName] = useState(dish?.name ?? '')
  const [category, setCategory] = useState(dish?.category ?? 'Кофе')
  const [price, setPrice] = useState(dish ? String(dish.priceKopecks / 100) : '')
  const [rows, setRows] = useState<RecipeRow[]>(() => dish?.recipe.map((item) => ({ key: crypto.randomUUID(), ingredientId: item.ingredientId, quantity: String(item.quantityPerServing) })) ?? [{ key: crypto.randomUUID(), ingredientId: ingredients[0]?.id ?? '', quantity: '' }])
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const { refreshData } = useData()
  const notify = useToast()
  const updateRow = (key: string, patch: Partial<RecipeRow>) => setRows((items) => items.map((item) => item.key === key ? { ...item, ...patch } : item))

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    const next: Record<string, string> = {}
    if (!name.trim()) next.name = 'Укажите название'
    if (!category.trim()) next.category = 'Укажите категорию'
    if (price === '' || Number(price) < 0 || !Number.isFinite(Number(price))) next.price = 'Введите неотрицательную цену'
    if (!rows.length) next.recipe = 'Добавьте ингредиенты в рецепт'
    const seen = new Set<string>()
    rows.forEach((row) => {
      if (seen.has(row.ingredientId)) next[`${row.key}-ingredient`] = 'Ингредиент уже добавлен'
      seen.add(row.ingredientId)
      if (!Number.isInteger(Number(row.quantity)) || Number(row.quantity) <= 0) next[`${row.key}-quantity`] = 'Введите положительную целую норму'
    })
    setErrors(next)
    if (Object.keys(next).length) return
    setSaving(true)
    try {
      const body = {
        name, category, priceKopecks: Math.round(Number(price) * 100),
        recipe: rows.map((row) => ({ ingredientId: row.ingredientId, quantityPerServing: Number(row.quantity) })),
      }
      if (dish) await api.updateDish(dish.id, body)
      else await api.createDish(body)
      refreshData()
      notify(dish ? 'Рецептура обновлена' : 'Блюдо добавлено в меню')
      onClose()
    } catch (error) {
      setErrors({ form: error instanceof Error ? error.message : 'Не удалось сохранить рецептуру' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal title={dish ? `Изменить: ${dish.name}` : 'Новое блюдо'} onClose={() => { if (!saving) onClose() }} wide>
      <form onSubmit={submit} noValidate>
        <div className="form-grid form-grid-3">
          <label className="field"><span>Название</span><input value={name} onChange={(e) => setName(e.target.value)} /><FieldError>{errors.name}</FieldError></label>
          <label className="field"><span>Категория</span><input list="dish-categories" value={category} onChange={(e) => setCategory(e.target.value)} /><datalist id="dish-categories"><option value="Кофе" /><option value="Напитки" /><option value="Десерты" /></datalist><FieldError>{errors.category}</FieldError></label>
          <label className="field"><span>Цена, ₽</span><input type="number" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} /><FieldError>{errors.price}</FieldError></label>
        </div>
        <div className="form-section-title"><h3>Нормы на одну порцию</h3><button type="button" className="button button-quiet" onClick={() => setRows((items) => [...items, { key: crypto.randomUUID(), ingredientId: ingredients[0]?.id ?? '', quantity: '' }])}><Plus size={17} />Добавить ингредиент</button></div>
        <FieldError>{errors.recipe}</FieldError>
        <div className="recipe-lines">
          {rows.map((row, index) => {
            const unit = ingredients.find((item) => item.id === row.ingredientId)?.unit
            return <div className="recipe-line" key={row.key}>
              <label className="field"><span>Ингредиент</span><select value={row.ingredientId} onChange={(e) => updateRow(row.key, { ingredientId: e.target.value })}>{ingredients.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select><FieldError>{errors[`${row.key}-ingredient`]}</FieldError></label>
              <label className="field"><span>Количество{unit ? `, ${unit}` : ''}</span><input type="number" min="1" step="1" value={row.quantity} onChange={(e) => updateRow(row.key, { quantity: e.target.value })} /><FieldError>{errors[`${row.key}-quantity`]}</FieldError></label>
              <button type="button" className="icon-button remove-line" onClick={() => setRows((items) => items.filter((item) => item.key !== row.key))} aria-label={`Удалить ингредиент ${index + 1}`}><Trash2 size={19} /></button>
            </div>
          })}
        </div>
        {errors.form && <div className="form-alert" role="alert">{errors.form}</div>}
        <div className="modal-actions"><button type="button" className="button button-secondary" disabled={saving} onClick={onClose}>Отмена</button><button className="button button-primary" disabled={saving}>{saving ? 'Сохраняем…' : 'Сохранить рецептуру'}</button></div>
      </form>
    </Modal>
  )
}
