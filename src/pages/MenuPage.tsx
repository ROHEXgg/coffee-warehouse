import { useState } from 'react'
import { ChevronDown, Pencil, Plus, Search } from 'lucide-react'
import { api } from '../api/client'
import { EmptyState, ErrorState, LoadingState, PageHeader, StatusBadge } from '../components/Common'
import { DishForm } from '../components/DishForm'
import { useApi } from '../hooks/useApi'
import { formatMoney, formatNumber } from '../lib/format'
import type { DishWithAvailability } from '../types'

export function MenuPage() {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('all')
  const [onlyAvailable, setOnlyAvailable] = useState(false)
  const [editing, setEditing] = useState<DishWithAvailability | null>(null)
  const [creating, setCreating] = useState(false)
  const { data, loading, error, retry } = useApi(() => Promise.all([api.dishes(), api.ingredients()]).then(([dishes, ingredients]) => ({ dishes, ingredients })), 'menu')
  if (loading && !data) return <LoadingState />
  if (error) return <ErrorState error={error} onRetry={retry} />
  if (!data) return null
  const { dishes, ingredients } = data
  const categories = [...new Set(dishes.map((dish) => dish.category))].sort()
  const filtered = dishes.filter((dish) => dish.name.toLowerCase().includes(query.toLowerCase()) && (category === 'all' || dish.category === category) && (!onlyAvailable || dish.availablePortions > 0))
  return <>
    <PageHeader title="Меню и рецептуры" description="Доступность рассчитывается по пригодным остаткам и нормам на порцию" actions={<button className="button button-primary" onClick={() => setCreating(true)}><Plus size={18} />Добавить блюдо</button>} />
    <div className="toolbar toolbar-wrap"><label className="search-field"><Search size={18} /><span className="sr-only">Поиск блюд</span><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Найти блюдо" /></label><label className="select-field"><span className="sr-only">Категория</span><select value={category} onChange={(e) => setCategory(e.target.value)}><option value="all">Все категории</option>{categories.map((item) => <option key={item}>{item}</option>)}</select></label><label className="check-field"><input type="checkbox" checked={onlyAvailable} onChange={(e) => setOnlyAvailable(e.target.checked)} />Только доступные</label></div>
    {filtered.length ? <div className="dish-grid">{filtered.map((dish) => <article className="dish-card" key={dish.id}>
      <div className="dish-top"><div><span className="dish-category">{dish.category}</span><h2>{dish.name}</h2></div><button className="icon-button" onClick={() => setEditing(dish)} aria-label={`Изменить ${dish.name}`}><Pencil size={18} /></button></div>
      <div className="dish-price">{formatMoney(dish.priceKopecks)}</div>
      <div className="dish-availability">{dish.availablePortions > 0 ? <StatusBadge tone="green">Доступно: {dish.availablePortions} порц.</StatusBadge> : <StatusBadge tone="red">В стоп-листе</StatusBadge>}</div>
      <details className="recipe-details"><summary>Состав и остатки<ChevronDown size={17} /></summary><div className="recipe-list">{dish.recipe.map((item) => { const ingredient = ingredients.find((candidate) => candidate.id === item.ingredientId); const deficit = dish.deficits.find((current) => current.ingredientId === item.ingredientId); return <div key={item.ingredientId}><span>{ingredient?.name}<small>Норма: {formatNumber(item.quantityPerServing)} {ingredient?.unit}</small></span><span className={deficit ? 'text-danger' : ''}>{deficit ? `не хватает ${deficit.missing}` : 'достаточно'} {deficit ? ingredient?.unit : ''}</span></div> })}</div></details>
    </article>)}</div> : <EmptyState title="Ничего не найдено" text="Измените поиск, категорию или отключите фильтр доступности." />}
    {creating && <DishForm ingredients={ingredients} onClose={() => setCreating(false)} />}
    {editing && <DishForm ingredients={ingredients} dish={editing} onClose={() => setEditing(null)} />}
  </>
}
