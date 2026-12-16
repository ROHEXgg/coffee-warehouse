import { Link, useNavigate } from 'react-router'
import { ArrowRight, Ban, CalendarClock, Package, Plus, ShoppingCart, TriangleAlert } from 'lucide-react'
import { api } from '../api/client'
import { EmptyState, ErrorState, LoadingState, PageHeader, StatusBadge } from '../components/Common'
import { daysLeft, formatDate, formatDateTime } from '../domain/dates'
import { isUsable } from '../domain/inventory'
import { useData } from '../hooks/DataContext'
import { useApi } from '../hooks/useApi'
import { formatNumber } from '../lib/format'

export function OverviewPage() {
  const { today } = useData()
  const navigate = useNavigate()
  const { data, loading, error, retry } = useApi(() => Promise.all([
    api.ingredients(), api.inventory(), api.batches(), api.movements(), api.stopList(), api.deliveries(), api.orders(),
  ]).then(([ingredients, inventory, batches, movements, stopList, deliveries, orders]) => ({ ingredients, inventory, batches, movements, stopList, deliveries, orders })), 'overview')
  if (loading && !data) return <LoadingState />
  if (error) return <ErrorState error={error} onRetry={retry} />
  if (!data) return null
  const { ingredients, inventory, batches, movements, stopList, deliveries, orders } = data
  const expiring = batches.filter((batch) => isUsable(batch, today) && daysLeft(batch.expiresAt, today) <= 3)
  const expired = batches.filter((batch) => batch.remainingQuantity > 0 && daysLeft(batch.expiresAt, today) < 0)
  const nearest = [...expiring].sort((a, b) => a.expiresAt.localeCompare(b.expiresAt)).slice(0, 5)
  const ingredientName = (id: string) => ingredients.find((item) => item.id === id)?.name ?? id
  const unit = (id: string) => ingredients.find((item) => item.id === id)?.unit ?? ''
  const metrics = [
    { label: 'Ингредиентов в наличии', value: inventory.filter((item) => item.available > 0).length, icon: Package, tone: 'green', to: '/inventory?filter=available' },
    { label: 'Партий с близким сроком', value: expiring.length, icon: CalendarClock, tone: 'amber', to: '/inventory?filter=expiring' },
    { label: 'Просроченных партий с остатком', value: expired.length, icon: TriangleAlert, tone: 'red', to: '/inventory?filter=expired' },
    { label: 'Блюд в стоп-листе', value: stopList.length, icon: Ban, tone: 'red', to: '/stop-list' },
  ] as const
  return <>
    <PageHeader title="Обзор склада" description={`Актуальные остатки и сроки на ${formatDate(today)}`} actions={<>
      <button className="button button-secondary" onClick={() => navigate('/deliveries?new=1')}><Plus size={18} />Принять поставку</button>
      <button className="button button-primary" onClick={() => navigate('/orders?new=1')}><ShoppingCart size={18} />Создать заказ</button>
    </>} />
    <section className="metric-grid" aria-label="Показатели склада">
      {metrics.map(({ label, value, icon: Icon, tone, to }) => <Link to={to} className={`metric metric-${tone}`} key={label}><div className="metric-top"><span>{label}</span><Icon size={21} /></div><strong>{formatNumber(value)}</strong><span className="metric-link">Открыть список <ArrowRight size={15} /></span></Link>)}
    </section>
    <div className="dashboard-grid">
      <section className="panel">
        <div className="section-heading"><div><h2>Ближайшие сроки</h2><p>Пригодные партии, которые следует использовать первыми</p></div><Link to="/inventory?filter=expiring">Все партии</Link></div>
        {nearest.length ? <div className="compact-list">{nearest.map((batch) => <Link className="compact-row" to={`/inventory?ingredient=${batch.ingredientId}&batch=${batch.id}`} key={batch.id}>
          <div><strong>{ingredientName(batch.ingredientId)}</strong><span>{batch.id} · остаток {formatNumber(batch.remainingQuantity)} {unit(batch.ingredientId)}</span></div>
          <StatusBadge tone={daysLeft(batch.expiresAt, today) === 0 ? 'red' : 'amber'}>{daysLeft(batch.expiresAt, today) === 0 ? 'Сегодня' : `${daysLeft(batch.expiresAt, today)} дн.`}</StatusBadge>
        </Link>)}</div> : <EmptyState title="Срочных партий нет" text="Партии со сроком до трех дней появятся здесь." />}
      </section>
      <section className="panel">
        <div className="section-heading"><div><h2>Стоп-лист</h2><p>Позиции, для которых не хватает ингредиентов</p></div><Link to="/stop-list">Подробнее</Link></div>
        {stopList.length ? <div className="compact-list">{stopList.slice(0, 5).map((dish) => <Link to="/stop-list" className="compact-row" key={dish.id}><div><strong>{dish.name}</strong><span>{dish.deficits.map((item) => ingredientName(item.ingredientId)).join(', ')}</span></div><StatusBadge tone="red">Недоступно</StatusBadge></Link>)}</div> : <EmptyState title="Все блюда доступны" text="Для каждой позиции хватает хотя бы одной порции." />}
      </section>
    </div>
    <section className="panel">
      <div className="section-heading"><div><h2>Последние операции</h2><p>Приход и расход по конкретным партиям</p></div><Link to="/inventory?view=movements">Журнал движения</Link></div>
      <div className="table-wrap"><table className="data-table responsive-table"><thead><tr><th>Дата</th><th>Операция</th><th>Ингредиент</th><th>Количество</th><th>Документ</th></tr></thead><tbody>
        {movements.slice(0, 8).map((movement) => {
          const delivery = deliveries.find((item) => item.id === movement.documentId)
          const order = orders.find((item) => item.id === movement.documentId)
          return <tr key={movement.id}><td data-label="Дата">{formatDateTime(movement.createdAt)}</td><td data-label="Операция"><StatusBadge tone={movement.type === 'delivery' ? 'green' : 'gray'}>{movement.type === 'delivery' ? 'Приход' : 'Расход'}</StatusBadge></td><td data-label="Ингредиент">{ingredientName(movement.ingredientId)}</td><td data-label="Количество" className={movement.type === 'delivery' ? 'quantity-in' : 'quantity-out'}>{movement.type === 'delivery' ? '+' : '−'}{formatNumber(movement.quantity)} {unit(movement.ingredientId)}</td><td data-label="Документ"><Link to={delivery ? `/deliveries?search=${delivery.number}` : `/orders?order=${order?.id ?? ''}`}>{delivery?.number ?? order?.number ?? 'Документ'}</Link></td></tr>
        })}
      </tbody></table></div>
    </section>
  </>
}
