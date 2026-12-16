import { ArrowRight, ShoppingBasket } from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router'
import { api } from '../api/client'
import { EmptyState, ErrorState, LoadingState, PageHeader } from '../components/Common'
import { useApi } from '../hooks/useApi'
import { formatNumber } from '../lib/format'

export function RestockPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const focus = searchParams.get('ingredient')
  const { data, loading, error, retry } = useApi(() => Promise.all([api.restock(), api.ingredients()]).then(([items, ingredients]) => ({ items, ingredients })), 'restock')
  if (loading && !data) return <LoadingState />
  if (error) return <ErrorState error={error} onRetry={retry} />
  if (!data) return null
  const { items, ingredients } = data
  const createDelivery = () => navigate('/deliveries?new=1', { state: { items: items.map((item) => ({ ingredientId: item.ingredientId, quantity: item.missing })) } })
  return <>
    <PageHeader title="План закупок" description="Потребность = max(0, целевой запас − пригодный остаток)" actions={<button className="button button-primary" disabled={!items.length} onClick={createDelivery}><ShoppingBasket size={18} />Создать поставку по списку</button>} />
    <div className="info-banner"><p>Сначала показаны ингредиенты, которые блокируют больше блюд; затем — с большей долей недостающего запаса. Поступление произойдет только после ввода сроков и подтверждения поставки.</p></div>
    {items.length ? <div className="table-wrap panel"><table className="data-table responsive-table"><thead><tr><th>Ингредиент</th><th>Целевой запас</th><th>Доступно</th><th>Закупить</th><th>Блокирует блюда</th><th></th></tr></thead><tbody>{items.map((item) => { const ingredient = ingredients.find((candidate) => candidate.id === item.ingredientId); return <tr key={item.ingredientId} className={focus === item.ingredientId ? 'highlight-row' : ''}><td data-label="Ингредиент"><strong>{ingredient?.name}</strong></td><td data-label="Целевой запас">{formatNumber(item.targetStock)} {ingredient?.unit}</td><td data-label="Доступно">{formatNumber(item.available)} {ingredient?.unit}</td><td data-label="Закупить"><strong className="text-accent">{formatNumber(item.missing)} {ingredient?.unit}</strong></td><td data-label="Блокирует блюда">{item.blockedDishes.length ? <span>{item.blockedDishes.join(', ')} <small>({item.blockedDishes.length})</small></span> : '—'}</td><td><button className="icon-button" aria-label={`Создать поставку: ${ingredient?.name}`} onClick={() => navigate('/deliveries?new=1', { state: { items: [{ ingredientId: item.ingredientId, quantity: item.missing }] } })}><ArrowRight size={19} /></button></td></tr> })}</tbody></table></div> : <EmptyState title="Закупки не требуются" text="Пригодные остатки достигли целевого запаса по всем ингредиентам." />}
  </>
}
