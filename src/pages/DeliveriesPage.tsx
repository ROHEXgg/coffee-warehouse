import { useState } from 'react'
import { ChevronDown, Plus, Search, Truck } from 'lucide-react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { api } from '../api/client'
import { EmptyState, ErrorState, LoadingState, PageHeader } from '../components/Common'
import { DeliveryForm } from '../components/DeliveryForm'
import { formatDate, formatDateTime } from '../domain/dates'
import { useApi } from '../hooks/useApi'
import { formatNumber } from '../lib/format'

export function DeliveriesPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [expanded, setExpanded] = useState<string | null>(null)
  const location = useLocation()
  const navigate = useNavigate()
  const search = searchParams.get('search') ?? ''
  const initialItems = (location.state as { items?: Array<{ ingredientId: string; quantity: number }> } | null)?.items
  const { data, loading, error, retry } = useApi(() => Promise.all([api.deliveries(), api.ingredients()]).then(([deliveries, ingredients]) => ({ deliveries, ingredients })), 'deliveries')
  if (loading && !data) return <LoadingState />
  if (error) return <ErrorState error={error} onRetry={retry} />
  if (!data) return null
  const { deliveries, ingredients } = data
  const filtered = deliveries.filter((delivery) => `${delivery.number} ${delivery.supplier} ${delivery.receivedDate}`.toLowerCase().includes(search.toLowerCase()))
  const closeForm = () => {
    setSearchParams({})
    navigate('/deliveries', { replace: true, state: null })
  }
  return <>
    <PageHeader title="Поставки" description="История поступлений и создание новых партий" actions={<button className="button button-primary" onClick={() => setSearchParams({ new: '1' })}><Plus size={18} />Принять поставку</button>} />
    <div className="toolbar"><label className="search-field"><Search size={18} /><span className="sr-only">Поиск поставок</span><input value={search} onChange={(e) => setSearchParams(e.target.value ? { search: e.target.value } : {})} placeholder="Номер, дата или поставщик" /></label><span className="toolbar-count">Найдено: {filtered.length}</span></div>
    {filtered.length ? <div className="document-list">{filtered.map((delivery) => <article className="document" key={delivery.id}>
      <button className="document-summary" onClick={() => setExpanded((value) => value === delivery.id ? null : delivery.id)} aria-expanded={expanded === delivery.id}>
        <span className="document-icon"><Truck size={21} /></span>
        <span><strong>{delivery.number}</strong><small>{delivery.supplier}</small></span>
        <span><small>Дата поступления</small><strong>{formatDate(delivery.receivedDate)}</strong></span>
        <span><small>Позиций</small><strong>{delivery.items.length}</strong></span>
        <ChevronDown className={expanded === delivery.id ? 'rotate' : ''} size={20} />
      </button>
      {expanded === delivery.id && <div className="document-details"><div className="details-meta">Создана: {formatDateTime(delivery.createdAt)} · ID: {delivery.id}</div><div className="table-wrap"><table className="data-table responsive-table"><thead><tr><th>Ингредиент</th><th>Количество</th><th>Срок хранения</th></tr></thead><tbody>{delivery.items.map((item) => { const ingredient = ingredients.find((candidate) => candidate.id === item.ingredientId); return <tr key={item.id}><td data-label="Ингредиент">{ingredient?.name ?? item.ingredientId}</td><td data-label="Количество">{formatNumber(item.quantity)} {ingredient?.unit}</td><td data-label="Срок хранения">{item.shelfLifeDays} дн.</td></tr> })}</tbody></table></div></div>}
    </article>)}</div> : <EmptyState title="Поставки не найдены" text="Измените поисковый запрос или примите первую поставку." />}
    {(searchParams.get('new') === '1' || initialItems) && <DeliveryForm ingredients={ingredients} initialItems={initialItems} onClose={closeForm} />}
  </>
}
