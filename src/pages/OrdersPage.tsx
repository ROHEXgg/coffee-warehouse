import { useState } from 'react'
import { ChevronDown, Plus, ShoppingCart } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { api } from '../api/client'
import { EmptyState, ErrorState, LoadingState, PageHeader, StatusBadge } from '../components/Common'
import { OrderForm } from '../components/OrderForm'
import { formatDate, formatDateTime } from '../domain/dates'
import { useApi } from '../hooks/useApi'
import { formatMoney, formatNumber } from '../lib/format'

export function OrdersPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [expanded, setExpanded] = useState<string | null>(searchParams.get('order'))
  const { data, loading, error, retry } = useApi(() => Promise.all([api.orders(), api.dishes(), api.ingredients(), api.batches()]).then(([orders, dishes, ingredients, batches]) => ({ orders, dishes, ingredients, batches })), 'orders')
  if (loading && !data) return <LoadingState />
  if (error) return <ErrorState error={error} onRetry={retry} />
  if (!data) return null
  const { orders, dishes, ingredients, batches } = data
  return <>
    <PageHeader title="Заказы" description="Проверка корзины, оформление и история списаний по партиям" actions={<button className="button button-primary" onClick={() => setSearchParams({ new: '1' })}><Plus size={18} />Создать заказ</button>} />
    {orders.length ? <div className="document-list">{orders.map((order) => <article className="document" key={order.id}>
      <button className="document-summary order-summary" onClick={() => setExpanded((value) => value === order.id ? null : order.id)} aria-expanded={expanded === order.id}>
        <span className="document-icon"><ShoppingCart size={21} /></span><span><strong>{order.number}</strong><small>{formatDateTime(order.createdAt)}</small></span><span><small>Состав</small><strong>{order.items.map((item) => `${item.name} × ${item.portions}`).join(', ')}</strong></span><span><small>Сумма</small><strong>{formatMoney(order.totalKopecks)}</strong></span><ChevronDown className={expanded === order.id ? 'rotate' : ''} size={20} />
      </button>
      {expanded === order.id && <div className="document-details"><h3>Списание по партиям FEFO</h3><div className="table-wrap"><table className="data-table responsive-table"><thead><tr><th>Ингредиент</th><th>Списано</th><th>Партия</th><th>Годен до</th></tr></thead><tbody>{order.allocations.map((allocation, index) => { const ingredient = ingredients.find((item) => item.id === allocation.ingredientId); const batch = batches.find((item) => item.id === allocation.batchId); return <tr key={`${allocation.batchId}-${index}`}><td data-label="Ингредиент">{ingredient?.name}</td><td data-label="Списано" className="quantity-out">−{formatNumber(allocation.quantity)} {ingredient?.unit}</td><td data-label="Партия"><Link to={`/inventory?ingredient=${allocation.ingredientId}&batch=${allocation.batchId}`}>{allocation.batchId}</Link></td><td data-label="Годен до">{batch ? formatDate(batch.expiresAt) : '—'}</td></tr> })}</tbody></table></div><div className="order-history-note"><StatusBadge tone="gray">Снимок заказа</StatusBadge> Названия, цены и фактические списания сохранены на момент оформления и не меняются при редактировании рецептур.</div></div>}
    </article>)}</div> : <EmptyState title="Заказов пока нет" text="Создайте первый заказ, чтобы увидеть списание по конкретным партиям." />}
    {searchParams.get('new') === '1' && <OrderForm dishes={dishes} onClose={() => setSearchParams({})} />}
  </>
}
