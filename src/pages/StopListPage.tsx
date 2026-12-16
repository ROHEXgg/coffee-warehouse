import { Ban, Truck } from 'lucide-react'
import { Link } from 'react-router'
import { api } from '../api/client'
import { EmptyState, ErrorState, LoadingState, PageHeader, StatusBadge } from '../components/Common'
import { useApi } from '../hooks/useApi'
import { formatMoney, formatNumber } from '../lib/format'

export function StopListPage() {
  const { data, loading, error, retry } = useApi(() => Promise.all([api.stopList(), api.ingredients()]).then(([dishes, ingredients]) => ({ dishes, ingredients })), 'stop-list')
  if (loading && !data) return <LoadingState />
  if (error) return <ErrorState error={error} onRetry={retry} />
  if (!data) return null
  const { dishes, ingredients } = data
  return <>
    <PageHeader title="Стоп-лист" description="Формируется автоматически: ручное переключение статуса недоступно" actions={<Link className="button button-primary" to="/restock"><Truck size={18} />План закупок</Link>} />
    <div className="info-banner"><Ban size={21} /><p>Блюдо возвращается в меню после поступления недостающих продуктов. Если запаса хватает на одну порцию, но не на весь заказ, блокируется только этот заказ.</p></div>
    {dishes.length ? <div className="stop-list">{dishes.map((dish) => <article className="stop-item" key={dish.id}><div className="stop-heading"><div><span>{dish.category}</span><h2>{dish.name}</h2><p>{formatMoney(dish.priceKopecks)}</p></div><StatusBadge tone="red">Недоступно</StatusBadge></div><div className="deficit-list"><h3>Причины</h3>{dish.deficits.map((deficit) => { const ingredient = ingredients.find((item) => item.id === deficit.ingredientId); return <div className="deficit-row" key={deficit.ingredientId}><strong>{ingredient?.name}</strong><span>нужно {formatNumber(deficit.required)} {ingredient?.unit}, доступно {formatNumber(deficit.available)} {ingredient?.unit}</span><b>не хватает {formatNumber(deficit.missing)} {ingredient?.unit}</b></div> })}</div><Link className="text-link" to={`/restock?ingredient=${dish.deficits[0]?.ingredientId ?? ''}`}>Перейти к закупкам</Link></article>)}</div> : <EmptyState title="Стоп-лист пуст" text="Для всех блюд доступна хотя бы одна порция." />}
  </>
}
