import { useEffect, useState } from 'react'
import { Plus, ShoppingCart, Trash2 } from 'lucide-react'
import { api } from '../api/client'
import { useData } from '../hooks/DataContext'
import { useToast } from '../hooks/ToastContext'
import { formatMoney, formatNumber } from '../lib/format'
import type { DishWithAvailability, OrderPreview } from '../types'
import { EmptyState, FieldError, StatusBadge } from './Common'
import { Modal } from './Modal'

export function OrderForm({ dishes, onClose }: { dishes: DishWithAvailability[]; onClose: () => void }) {
  const [dishId, setDishId] = useState(dishes[0]?.id ?? '')
  const [portions, setPortions] = useState('1')
  const [cart, setCart] = useState<Array<{ dishId: string; portions: number }>>([])
  const [preview, setPreview] = useState<OrderPreview | null>(null)
  const [previewError, setPreviewError] = useState('')
  const [previewPending, setPreviewPending] = useState(false)
  const [saving, setSaving] = useState(false)
  const { refreshData } = useData()
  const notify = useToast()

  useEffect(() => {
    if (!cart.length) { setPreview(null); setPreviewError(''); setPreviewPending(false); return }
    setPreviewPending(true)
    let active = true
    const timer = window.setTimeout(() => {
      api.previewOrder(cart).then((data) => {
        if (active) { setPreview(data); setPreviewError(''); setPreviewPending(false) }
      }).catch((error: unknown) => {
        if (active) { setPreviewError(error instanceof Error ? error.message : 'Ошибка проверки'); setPreviewPending(false) }
      })
    }, 250)
    return () => { active = false; window.clearTimeout(timer) }
  }, [cart])

  const add = () => {
    const count = Number(portions)
    if (!dishId || !Number.isInteger(count) || count <= 0) { setPreviewError('Выберите блюдо и положительное целое количество'); return }
    setCart((items) => {
      const existing = items.find((item) => item.dishId === dishId)
      return existing ? items.map((item) => item.dishId === dishId ? { ...item, portions: item.portions + count } : item) : [...items, { dishId, portions: count }]
    })
    setPreviewError('')
  }

  const submit = async () => {
    if (!cart.length || saving || previewPending) return
    setSaving(true)
    setPreviewError('')
    try {
      const order = await api.createOrder(cart)
      refreshData()
      notify(`Заказ ${order.number} оформлен, ингредиенты списаны по FEFO`)
      onClose()
    } catch (error) {
      setPreviewError(error instanceof Error ? error.message : 'Не удалось оформить заказ')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal title="Создать заказ" onClose={() => { if (!saving) onClose() }} wide>
      <div className="order-builder">
        <div className="order-add-row">
          <label className="field"><span>Блюдо</span><select value={dishId} onChange={(e) => setDishId(e.target.value)}>{dishes.map((dish) => <option key={dish.id} value={dish.id}>{dish.name} — {formatMoney(dish.priceKopecks)}</option>)}</select></label>
          <label className="field portions-field"><span>Порции</span><input type="number" min="1" step="1" value={portions} onChange={(e) => setPortions(e.target.value)} /></label>
          <button className="button button-secondary" onClick={add}><Plus size={17} />Добавить</button>
        </div>
        {!cart.length ? <EmptyState title="Корзина пуста" text="Добавьте одно или несколько блюд, чтобы проверить потребность в ингредиентах." /> : (
          <div className="cart-list">
            {cart.map((item) => {
              const dish = dishes.find((candidate) => candidate.id === item.dishId)
              return <div className="cart-line" key={item.dishId}>
                <div><strong>{dish?.name}</strong><span>{formatMoney(dish?.priceKopecks ?? 0)} за порцию</span></div>
                <label><span className="sr-only">Порции: {dish?.name}</span><input type="number" min="1" step="1" value={item.portions} onChange={(e) => setCart((items) => items.map((current) => current.dishId === item.dishId ? { ...current, portions: Math.max(1, Math.floor(Number(e.target.value) || 1)) } : current))} /></label>
                <strong>{formatMoney((dish?.priceKopecks ?? 0) * item.portions)}</strong>
                <button className="icon-button" onClick={() => setCart((items) => items.filter((current) => current.dishId !== item.dishId))} aria-label={`Удалить ${dish?.name}`}><Trash2 size={18} /></button>
              </div>
            })}
          </div>
        )}
        {preview && <>
          <div className="order-total"><span>Итого</span><strong>{formatMoney(preview.totalKopecks)}</strong></div>
          <h3 className="requirements-title">Потребность в ингредиентах</h3>
          <div className="requirements-list">
            {preview.requirements.map((item) => <div className="requirement-line" key={item.ingredientId}>
              <div><strong>{item.name}</strong><span>Нужно {formatNumber(item.required)} {item.unit} · доступно {formatNumber(item.available)} {item.unit}</span></div>
              {item.missing ? <StatusBadge tone="red">Не хватает {formatNumber(item.missing)} {item.unit}</StatusBadge> : <StatusBadge tone="green">Достаточно</StatusBadge>}
            </div>)}
          </div>
        </>}
        {previewError && <div className="form-alert" role="alert">{previewError}</div>}
        {previewPending && <p className="form-hint" role="status">Обновляем расчёт потребности…</p>}
        <FieldError>{!previewPending && !preview?.canSubmit && preview ? 'Оформление заблокировано до пополнения запасов или изменения корзины.' : ''}</FieldError>
        <div className="modal-actions"><button className="button button-secondary" disabled={saving} onClick={onClose}>Отмена</button><button className="button button-primary" disabled={!cart.length || !preview?.canSubmit || previewPending || saving || Boolean(previewError)} onClick={submit}><ShoppingCart size={18} />{saving ? 'Оформляем…' : 'Подтвердить заказ'}</button></div>
      </div>
    </Modal>
  )
}
