import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { ApiError, api } from '../api/client'
import { addDays, formatDate, toDateOnly } from '../domain/dates'
import { useData } from '../hooks/DataContext'
import { useToast } from '../hooks/ToastContext'
import type { Ingredient } from '../types'
import { FieldError } from './Common'
import { Modal } from './Modal'

interface Row { key: string; ingredientId: string; quantity: string; shelfLifeDays: string }
interface Props {
  ingredients: Ingredient[]
  initialItems?: Array<{ ingredientId: string; quantity: number }>
  onClose: () => void
}

const emptyRow = (ingredientId = ''): Row => ({ key: crypto.randomUUID(), ingredientId, quantity: '', shelfLifeDays: '' })

export function DeliveryForm({ ingredients, initialItems, onClose }: Props) {
  const today = toDateOnly()
  const [number, setNumber] = useState(`П-${String(Date.now()).slice(-6)}`)
  const [receivedDate, setReceivedDate] = useState(today)
  const [supplier, setSupplier] = useState('')
  const [rows, setRows] = useState<Row[]>(() => initialItems?.length
    ? initialItems.map((item) => ({ key: crypto.randomUUID(), ingredientId: item.ingredientId, quantity: String(item.quantity), shelfLifeDays: '' }))
    : [emptyRow(ingredients[0]?.id)])
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const { refreshData } = useData()
  const notify = useToast()

  const updateRow = (key: string, patch: Partial<Row>) => setRows((items) => items.map((item) => item.key === key ? { ...item, ...patch } : item))

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    const nextErrors: Record<string, string> = {}
    if (!number.trim()) nextErrors.number = 'Укажите номер поставки'
    if (!receivedDate) nextErrors.receivedDate = 'Укажите дату поступления'
    else if (receivedDate > today) nextErrors.receivedDate = 'Дата не может быть в будущем'
    if (!supplier.trim()) nextErrors.supplier = 'Укажите поставщика'
    if (!rows.length) nextErrors.items = 'Добавьте хотя бы одну строку'
    for (const row of rows) {
      if (!row.ingredientId) nextErrors[`${row.key}-ingredient`] = 'Выберите ингредиент'
      if (!Number.isInteger(Number(row.quantity)) || Number(row.quantity) <= 0) nextErrors[`${row.key}-quantity`] = 'Введите положительное целое число'
      if (!Number.isInteger(Number(row.shelfLifeDays)) || Number(row.shelfLifeDays) <= 0) nextErrors[`${row.key}-shelf`] = 'Введите срок в полных днях'
    }
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return
    setSaving(true)
    try {
      const delivery = await api.createDelivery({
        number, receivedDate, supplier,
        items: rows.map((row) => ({ ingredientId: row.ingredientId, quantity: Number(row.quantity), shelfLifeDays: Number(row.shelfLifeDays) })),
      })
      refreshData()
      notify(`Поставка ${delivery.number} принята, склад обновлен`)
      onClose()
    } catch (error) {
      if (error instanceof ApiError && error.code === 'DUPLICATE_DELIVERY') setErrors({ number: error.message })
      else setErrors({ form: error instanceof Error ? error.message : 'Не удалось сохранить поставку' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal title="Принять поставку" onClose={() => { if (!saving) onClose() }} wide>
      <form onSubmit={submit} noValidate>
        <div className="form-grid form-grid-3">
          <label className="field"><span>Номер поставки</span><input value={number} onChange={(e) => setNumber(e.target.value)} aria-invalid={Boolean(errors.number)} /> <FieldError>{errors.number}</FieldError></label>
          <label className="field"><span>Дата поступления</span><input type="date" max={today} value={receivedDate} onChange={(e) => setReceivedDate(e.target.value)} aria-invalid={Boolean(errors.receivedDate)} /><FieldError>{errors.receivedDate}</FieldError></label>
          <label className="field"><span>Поставщик</span><input value={supplier} onChange={(e) => setSupplier(e.target.value)} placeholder="Например, Молочный дом" aria-invalid={Boolean(errors.supplier)} /><FieldError>{errors.supplier}</FieldError></label>
        </div>
        <div className="form-section-title"><h3>Состав поставки</h3><button type="button" className="button button-quiet" onClick={() => setRows((items) => [...items, emptyRow(ingredients[0]?.id)])}><Plus size={17} />Добавить строку</button></div>
        <FieldError>{errors.items}</FieldError>
        <div className="delivery-lines">
          {rows.map((row, index) => {
            const ingredient = ingredients.find((item) => item.id === row.ingredientId)
            const validShelf = Number.isInteger(Number(row.shelfLifeDays)) && Number(row.shelfLifeDays) > 0
            return (
              <div className="delivery-line" key={row.key}>
                <div className="line-number">{index + 1}</div>
                <label className="field"><span>Ингредиент</span><select value={row.ingredientId} onChange={(e) => updateRow(row.key, { ingredientId: e.target.value })}>{ingredients.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select><FieldError>{errors[`${row.key}-ingredient`]}</FieldError></label>
                <label className="field"><span>Количество{ingredient ? `, ${ingredient.unit}` : ''}</span><input type="number" min="1" step="1" value={row.quantity} onChange={(e) => updateRow(row.key, { quantity: e.target.value })} /><FieldError>{errors[`${row.key}-quantity`]}</FieldError></label>
                <label className="field"><span>Срок хранения, дней</span><input type="number" min="1" step="1" value={row.shelfLifeDays} onChange={(e) => updateRow(row.key, { shelfLifeDays: e.target.value })} /><FieldError>{errors[`${row.key}-shelf`]}</FieldError></label>
                <div className="expiry-preview"><span>Годен до</span><strong>{validShelf ? formatDate(addDays(receivedDate, Number(row.shelfLifeDays))) : '—'}</strong></div>
                <button type="button" className="icon-button remove-line" onClick={() => setRows((items) => items.filter((item) => item.key !== row.key))} aria-label={`Удалить строку ${index + 1}`}><Trash2 size={19} /></button>
              </div>
            )
          })}
        </div>
        {errors.form && <div className="form-alert" role="alert">{errors.form}</div>}
        <div className="modal-actions"><button type="button" className="button button-secondary" disabled={saving} onClick={onClose}>Отмена</button><button className="button button-primary" disabled={saving}>{saving ? 'Сохраняем…' : 'Подтвердить поставку'}</button></div>
      </form>
    </Modal>
  )
}
