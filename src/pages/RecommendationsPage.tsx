import { CalendarClock, Flame } from 'lucide-react'
import { Link } from 'react-router'
import { api } from '../api/client'
import { EmptyState, ErrorState, LoadingState, PageHeader, StatusBadge } from '../components/Common'
import { useApi } from '../hooks/useApi'
import { formatNumber } from '../lib/format'

export function RecommendationsPage() {
  const { data, loading, error, retry } = useApi(() => Promise.all([api.recommendations(), api.ingredients()]).then(([items, ingredients]) => ({ items, ingredients })), 'recommendations')
  if (loading && !data) return <LoadingState />
  if (error) return <ErrorState error={error} onRetry={retry} />
  if (!data) return null
  const { items, ingredients } = data
  return <>
    <PageHeader title="Горячие предложения" description="Доступные блюда с пригодными партиями, срок которых истекает в ближайшие три дня" />
    <div className="info-banner"><Flame size={21} /><p>Приоритет зависит от оставшихся дней и доли срочной партии, расходуемой за одну порцию. Список пересчитывается после поставок, заказов, изменения рецептур и смены даты.</p></div>
    {items.length ? <div className="recommendation-list">{items.map((item, index) => <article className="recommendation" key={`${item.dishId}-${item.batchId}`}><div className="recommendation-rank">{index + 1}</div><div className="recommendation-main"><div className="recommendation-title"><h2>{item.dishName}</h2><StatusBadge tone={item.daysLeft === 0 ? 'red' : 'amber'}><CalendarClock size={14} />{item.daysLeft === 0 ? 'Сегодня' : `${item.daysLeft} дн.`}</StatusBadge></div><p>{item.explanation}</p><div className="recommendation-meta"><span>Партия: <Link to={`/inventory?ingredient=${item.ingredientId}&batch=${item.batchId}`}>{item.batchId}</Link></span><span>Расход порции: {(item.share * 100).toFixed(1)}% срочной партии</span><span>Остаток: {formatNumber(item.batchRemaining)} {ingredients.find((ingredient) => ingredient.id === item.ingredientId)?.unit}</span></div></div></article>)}</div> : <EmptyState title="Срочных предложений нет" text="Нет доступных блюд с пригодными партиями, срок которых истекает в ближайшие три дня." />}
  </>
}
