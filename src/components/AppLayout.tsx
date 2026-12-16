import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import {
  Ban, ClipboardList, Coffee, Flame, LayoutDashboard, Menu, Package,
  RotateCcw, ShoppingCart, Truck, TriangleAlert, X,
} from 'lucide-react'
import { api, scheduleDemoFailure } from '../api/client'
import { useData } from '../hooks/DataContext'
import { useToast } from '../hooks/ToastContext'
import { Modal } from './Modal'

const navigation = [
  { to: '/', label: 'Обзор', icon: LayoutDashboard, end: true },
  { to: '/inventory', label: 'Склад и партии', icon: Package },
  { to: '/deliveries', label: 'Поставки', icon: Truck },
  { to: '/menu', label: 'Меню и рецептуры', icon: Coffee },
  { to: '/orders', label: 'Заказы', icon: ShoppingCart },
  { to: '/stop-list', label: 'Стоп-лист', icon: Ban },
  { to: '/restock', label: 'План закупок', icon: ClipboardList },
  { to: '/recommendations', label: 'Горячие предложения', icon: Flame },
]

export function AppLayout() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [resetOpen, setResetOpen] = useState(false)
  const [resetting, setResetting] = useState(false)
  const location = useLocation()
  const { refreshData } = useData()
  const notify = useToast()
  useEffect(() => setMenuOpen(false), [location.pathname])

  const reset = async () => {
    setResetting(true)
    try {
      await api.reset()
      refreshData()
      setResetOpen(false)
      notify('Демонстрационные данные восстановлены')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Не удалось сбросить данные', 'error')
    } finally {
      setResetting(false)
    }
  }

  return (
    <div className="app-shell">
      <header className="mobile-header">
        <NavLink to="/" className="brand brand-mobile"><Coffee size={24} /><span>Склад кофейни</span></NavLink>
        <button className="icon-button" onClick={() => setMenuOpen((value) => !value)} aria-expanded={menuOpen} aria-controls="main-navigation" aria-label={menuOpen ? 'Закрыть меню' : 'Открыть меню'}>
          {menuOpen ? <X size={25} /> : <Menu size={25} />}
        </button>
      </header>
      {menuOpen && <button className="nav-scrim" aria-label="Закрыть меню" onClick={() => setMenuOpen(false)} />}
      <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
        <NavLink to="/" className="brand"><span className="brand-mark"><Coffee size={25} /></span><span>Склад<br />кофейни</span></NavLink>
        <div className="demo-label">Учебная демонстрация</div>
        <nav id="main-navigation" className="main-nav" aria-label="Основная навигация">
          {navigation.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <Icon size={19} /><span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-tools">
          <button className="tool-link" onClick={() => { scheduleDemoFailure(); refreshData(); notify('Следующий запрос завершится демонстрационной ошибкой', 'error') }}>
            <TriangleAlert size={18} />Проверить ошибку API
          </button>
          <button className="tool-link" onClick={() => setResetOpen(true)}><RotateCcw size={18} />Сбросить демо-данные</button>
        </div>
        <div className="storage-note">Данные хранятся только в этом браузере</div>
      </aside>
      <main className="main-content"><Outlet /></main>
      {resetOpen && (
        <Modal title="Восстановить демонстрационные данные?" onClose={() => { if (!resetting) setResetOpen(false) }}>
          <p className="modal-description">Все добавленные поставки, заказы и изменения рецептур в этом браузере будут заменены исходными данными. Другие данные браузера не затрагиваются.</p>
          <div className="modal-actions">
            <button className="button button-secondary" disabled={resetting} onClick={() => setResetOpen(false)}>Отмена</button>
            <button className="button button-danger" disabled={resetting} onClick={reset}>{resetting ? 'Восстанавливаем…' : 'Восстановить данные'}</button>
          </div>
        </Modal>
      )}
    </div>
  )
}
