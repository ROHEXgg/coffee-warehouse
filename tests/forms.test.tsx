import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { DeliveryForm } from '../src/components/DeliveryForm'
import { DataProvider } from '../src/hooks/DataContext'
import { ToastProvider } from '../src/hooks/ToastContext'
import type { Ingredient } from '../src/types'

const ingredients: Ingredient[] = [{ id: 'milk', name: 'Молоко', unit: 'мл', targetStock: 1000 }]

describe('Форма поставки', () => {
  it('показывает ошибки рядом с полями и не отправляет некорректную форму', async () => {
    const user = userEvent.setup()
    render(<ToastProvider><DataProvider><DeliveryForm ingredients={ingredients} onClose={vi.fn()} /></DataProvider></ToastProvider>)
    await user.clear(screen.getByLabelText(/Поставщик/))
    await user.click(screen.getByRole('button', { name: 'Подтвердить поставку' }))
    expect(await screen.findByText('Укажите поставщика')).toBeInTheDocument()
    expect(screen.getAllByText('Введите положительное целое число').length).toBeGreaterThan(0)
    expect(screen.getByText('Введите срок в полных днях')).toBeInTheDocument()
  })

  it('сохраняет заполненные значения при ошибках в других полях', async () => {
    const user = userEvent.setup()
    render(<ToastProvider><DataProvider><DeliveryForm ingredients={ingredients} onClose={vi.fn()} /></DataProvider></ToastProvider>)
    const supplier = screen.getByLabelText(/Поставщик/)
    await user.type(supplier, 'Молочный дом')
    await user.click(screen.getByRole('button', { name: 'Подтвердить поставку' }))
    expect(supplier).toHaveValue('Молочный дом')
    expect(screen.getByLabelText(/Количество/)).toHaveValue(null)
  })
})
