import { Fragment, useState } from 'react'
import { ChevronDown, PackagePlus, Pencil, Search } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { api } from '../api/client'
import { EmptyState, ErrorState, FieldError, LoadingState, PageHeader, StatusBadge } from '../components/Common'
import { Modal } from '../components/Modal'
import { expiryLabel, formatDate, formatDateTime } from '../domain/dates'
import { batchStatus } from '../domain/inventory'
import { useData } from '../hooks/DataContext'
import { useToast } from '../hooks/ToastContext'
import { useApi } from '../hooks/useApi'
import { formatNumber } from '../lib/format'
import type { Ingredient, Unit } from '../types'

function IngredientForm({ ingredient, onClose }: { ingredient?: Ingredient; onClose: () => void }) {
  const [name, setName] = useState(ingredient?.name ?? '')
  const [unit, setUnit] = useState<Unit>(ingredient?.unit ?? 'г')
  const [target, setTarget] = useState(String(ingredient?.targetStock ?? 0))
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const { refreshData } = useData()
  const notify = useToast()
  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!ingredient && !name.trim()) { setError('Укажите название ингредиента'); return }
    if (!Number.isInteger(Number(target)) || Number(target) < 0) { setError('Целевой запас должен быть неотрицательным целым числом'); return }
    setSaving(true)
    try {
      if (ingredient) await api.updateTarget(ingredient.id, Number(target))
      else await api.createIngredient({ name, unit, targetStock: Number(target) })
      refreshData()
      notify(ingredient ? 'Целевой запас обновлен' : 'Ингредиент добавлен без изменения остатка')
      onClose()
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Ошибка сохранения') } finally { setSaving(false) }
  }
  return <Modal title={ingredient ? `Целевой запас: ${ingredient.name}` : 'Новый ингредиент'} onClose={() => { if (!saving) onClose() }}><form onSubmit={submit} noValidate>
    {!ingredient && <><label className="field"><span>Название</span><input value={name} onChange={(e) => setName(e.target.value)} /></label><label className="field"><span>Единица измерения</span><select value={unit} onChange={(e) => setUnit(e.target.value as Unit)}><option value="г">Граммы (г)</option><option value="мл">Миллилитры (мл)</option><option value="шт">Штуки (шт)</option></select></label></>}
    <label className="field"><span>Целевой запас{ingredient ? `, ${ingredient.unit}` : ''}</span><input type="number" min="0" step="1" value={target} onChange={(e) => setTarget(e.target.value)} /></label>
    <p className="field-hint">Остаток изменяется только поставками и заказами, произвольная правка количества запрещена.</p><FieldError>{error}</FieldError>
    <div className="modal-actions"><button type="button" className="button button-secondary" onClick={onClose} disabled={saving}>Отмена</button><button className="button button-primary" disabled={saving}>{saving ? 'Сохраняем…' : 'Сохранить'}</button></div>
  </form></Modal>
}

export function InventoryPage() {
  const { today } = useData()
  const [searchParams, setSearchParams] = useSearchParams()
  const [selected, setSelected] = useState<string | null>(searchParams.get('ingredient'))
  const [batchFilter, setBatchFilter] = useState('all')
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<Ingredient | null>(null)
  const [sort, setSort] = useState('name')
  const view = searchParams.get('view') ?? 'stock'
  const filter = searchParams.get('filter') ?? 'all'
  const query = searchParams.get('q') ?? ''
  const highlightedBatch = searchParams.get('batch')
  const { data, loading, error, retry } = useApi(() => Promise.all([api.ingredients(), api.inventory(), api.batches(), api.movements(), api.deliveries(), api.orders()]).then(([ingredients, inventory, batches, movements, deliveries, orders]) => ({ ingredients, inventory, batches, movements, deliveries, orders })), 'inventory')
  if (loading && !data) return <LoadingState />
  if (error) return <ErrorState error={error} onRetry={retry} />
  if (!data) return null
  const { ingredients, inventory, batches, movements, deliveries, orders } = data
  const rows = ingredients.map((ingredient) => ({ ingredient, stock: inventory.find((item) => item.ingredientId === ingredient.id)! })).filter(({ ingredient, stock }) => {
    if (!ingredient.name.toLowerCase().includes(query.toLowerCase())) return false
    if (filter === 'available') return stock.available > 0
    if (filter === 'low') return stock.status === 'low' || stock.status === 'out'
    if (filter === 'out') return stock.available === 0
    if (filter === 'expiring') return stock.status === 'expiring'
    if (filter === 'expired') return stock.expired > 0
    if (filter === 'no-deliveries') return !batches.some((batch) => batch.ingredientId === ingredient.id)
    return true
  }).sort((a, b) => sort === 'available' ? a.stock.available - b.stock.available : sort === 'target' ? b.ingredient.targetStock - a.ingredient.targetStock : sort === 'expiry' ? (a.stock.nearestExpiresAt ?? '9999').localeCompare(b.stock.nearestExpiresAt ?? '9999') : a.ingredient.name.localeCompare(b.ingredient.name, 'ru'))
  const updateParams = (patch: Record<string, string>) => {
    const next = Object.fromEntries(searchParams.entries())
    Object.entries(patch).forEach(([key, value]) => value ? next[key] = value : delete next[key])
    setSearchParams(next)
  }
  const ingredientName = (id: string) => ingredients.find((item) => item.id === id)?.name ?? id
  const unit = (id: string) => ingredients.find((item) => item.id === id)?.unit ?? ''
  return <>
    <PageHeader title="Склад и партии" description="Пригодный и просроченный остатки учитываются отдельно" actions={<button className="button button-primary" onClick={() => setCreating(true)}><PackagePlus size={18} />Добавить ингредиент</button>} />
    <div className="tabs" role="tablist" aria-label="Разделы склада"><button role="tab" aria-selected={view === 'stock'} className={view === 'stock' ? 'active' : ''} onClick={() => updateParams({ view: '' })}>Остатки и партии</button><button role="tab" aria-selected={view === 'movements'} className={view === 'movements' ? 'active' : ''} onClick={() => updateParams({ view: 'movements' })}>Журнал движения</button></div>
    {view === 'stock' ? <>
      <div className="toolbar toolbar-wrap"><label className="search-field"><Search size={18} /><span className="sr-only">Поиск ингредиентов</span><input value={query} onChange={(e) => updateParams({ q: e.target.value })} placeholder="Найти ингредиент" /></label><label className="select-field"><span className="sr-only">Состояние запаса</span><select value={filter} onChange={(e) => updateParams({ filter: e.target.value === 'all' ? '' : e.target.value })}><option value="all">Все состояния</option><option value="available">В наличии</option><option value="low">Ниже целевого запаса</option><option value="out">Нет пригодного остатка</option><option value="expiring">Скоро истекает</option><option value="expired">Есть просрочка</option><option value="no-deliveries">Без поставок</option></select></label><label className="select-field"><span className="sr-only">Сортировка</span><select value={sort} onChange={(e) => setSort(e.target.value)}><option value="name">По названию</option><option value="available">По доступному остатку</option><option value="target">По целевому запасу</option><option value="expiry">По ближайшему сроку</option></select></label></div>
      {rows.length ? <div className="table-wrap panel"><table className="data-table responsive-table inventory-table"><thead><tr><th>Ингредиент</th><th>Доступно</th><th>Целевой запас</th><th>Просрочено</th><th>Ближайший срок</th><th>Статус</th><th></th></tr></thead><tbody>{rows.map(({ ingredient, stock }) => <Fragment key={ingredient.id}>
        <tr className={selected === ingredient.id ? 'selected-row' : ''}><td data-label="Ингредиент"><button className="table-main-button" onClick={() => setSelected((value) => value === ingredient.id ? null : ingredient.id)}><ChevronDown className={selected === ingredient.id ? 'rotate' : ''} size={17} /><strong>{ingredient.name}</strong></button></td><td data-label="Доступно"><strong>{formatNumber(stock.available)} {ingredient.unit}</strong><small className="cell-note">физически {formatNumber(stock.physical)}</small></td><td data-label="Целевой запас"><span className="target-value">{formatNumber(ingredient.targetStock)} {ingredient.unit}<button className="icon-button small" onClick={() => setEditing(ingredient)} aria-label={`Изменить цель: ${ingredient.name}`}><Pencil size={15} /></button></span></td><td data-label="Просрочено">{stock.expired ? <span className="text-danger">{formatNumber(stock.expired)} {ingredient.unit}</span> : '—'}</td><td data-label="Ближайший срок">{stock.nearestExpiresAt ? formatDate(stock.nearestExpiresAt) : '—'}</td><td data-label="Статус">{stock.status === 'out' ? <StatusBadge tone="red">Нет в наличии</StatusBadge> : stock.status === 'expiring' ? <StatusBadge tone="amber">Срочный срок</StatusBadge> : stock.status === 'low' ? <StatusBadge tone="amber">Ниже цели</StatusBadge> : <StatusBadge tone="green">В норме</StatusBadge>}</td><td><button className="button button-quiet" onClick={() => setSelected((value) => value === ingredient.id ? null : ingredient.id)}>{selected === ingredient.id ? 'Скрыть' : 'Партии'}</button></td></tr>
        {selected === ingredient.id && <tr className="batch-detail-row"><td colSpan={7}><div className="batch-panel"><div className="batch-toolbar"><div><strong>Партии: {ingredient.name}</strong><span>Доступно {formatNumber(stock.available)} {ingredient.unit} · просрочено {formatNumber(stock.expired)} {ingredient.unit}</span></div><label className="select-field"><span className="sr-only">Фильтр партий</span><select value={batchFilter} onChange={(e) => setBatchFilter(e.target.value)}><option value="all">Все партии</option><option value="soon">Скоро истекает</option><option value="expired">Просрочено</option><option value="consumed">Израсходовано</option></select></label></div>
          {batches.filter((batch) => batch.ingredientId === ingredient.id).filter((batch) => batchFilter === 'all' || batchFilter === 'soon' ? (batchFilter === 'all' || ['today', 'soon'].includes(batchStatus(batch, today))) : batchStatus(batch, today) === batchFilter).length ? <div className="table-wrap"><table className="data-table batch-table"><thead><tr><th>Партия / поставка</th><th>Поступление</th><th>Исходно</th><th>Остаток</th><th>Годен до</th><th>Статус</th></tr></thead><tbody>{batches.filter((batch) => batch.ingredientId === ingredient.id).filter((batch) => batchFilter === 'all' || batchFilter === 'soon' ? (batchFilter === 'all' || ['today', 'soon'].includes(batchStatus(batch, today))) : batchStatus(batch, today) === batchFilter).map((batch) => { const status = batchStatus(batch, today); const delivery = deliveries.find((item) => item.id === batch.deliveryId); return <tr key={batch.id} className={highlightedBatch === batch.id ? 'highlight-row' : ''} id={batch.id}><td><strong>{batch.id}</strong><small className="cell-note">{delivery?.number}</small></td><td>{delivery ? formatDate(delivery.receivedDate) : '—'}</td><td>{formatNumber(batch.receivedQuantity)} {ingredient.unit}</td><td><strong>{formatNumber(batch.remainingQuantity)} {ingredient.unit}</strong></td><td>{formatDate(batch.expiresAt)}</td><td>{status === 'consumed' ? <StatusBadge tone="gray">Израсходовано</StatusBadge> : status === 'expired' ? <StatusBadge tone="red">Просрочено</StatusBadge> : status === 'today' ? <StatusBadge tone="red">Истекает сегодня</StatusBadge> : status === 'soon' ? <StatusBadge tone="amber">1–3 дня</StatusBadge> : <StatusBadge tone="green">В норме</StatusBadge>}<small className="cell-note">{status !== 'consumed' ? expiryLabel(batch.expiresAt, today) : ''}</small></td></tr> })}</tbody></table></div> : <p className="empty-inline">По выбранному фильтру партий нет.</p>}
        </div></td></tr>}
      </Fragment>)}</tbody></table></div> : <EmptyState title="Ингредиенты не найдены" text="Измените поиск или фильтр состояния запаса." />}
    </> : <section className="panel"><div className="section-heading"><div><h2>Журнал движения</h2><p>Каждая запись связана с партией и документом</p></div></div><div className="table-wrap"><table className="data-table responsive-table"><thead><tr><th>Дата</th><th>Тип</th><th>Ингредиент</th><th>Количество</th><th>Партия</th><th>Документ</th></tr></thead><tbody>{movements.map((movement) => { const delivery = deliveries.find((item) => item.id === movement.documentId); const order = orders.find((item) => item.id === movement.documentId); return <tr key={movement.id}><td data-label="Дата">{formatDateTime(movement.createdAt)}</td><td data-label="Тип"><StatusBadge tone={movement.type === 'delivery' ? 'green' : 'gray'}>{movement.type === 'delivery' ? 'Приход' : 'Расход'}</StatusBadge></td><td data-label="Ингредиент">{ingredientName(movement.ingredientId)}</td><td data-label="Количество" className={movement.type === 'delivery' ? 'quantity-in' : 'quantity-out'}>{movement.type === 'delivery' ? '+' : '−'}{formatNumber(movement.quantity)} {unit(movement.ingredientId)}</td><td data-label="Партия"><Link to={`/inventory?ingredient=${movement.ingredientId}&batch=${movement.batchId}`} onClick={() => setSelected(movement.ingredientId)}>{movement.batchId}</Link></td><td data-label="Документ"><Link to={delivery ? `/deliveries?search=${delivery.number}` : `/orders?order=${order?.id}`}>{delivery?.number ?? order?.number}</Link></td></tr> })}</tbody></table></div></section>}
    {creating && <IngredientForm onClose={() => setCreating(false)} />}{editing && <IngredientForm ingredient={editing} onClose={() => setEditing(null)} />}
  </>
}
