import { Navigate, Route, Routes } from 'react-router'
import { AppLayout } from './components/AppLayout'
import { DataProvider } from './hooks/DataContext'
import { ToastProvider } from './hooks/ToastContext'
import { OverviewPage } from './pages/OverviewPage'
import { InventoryPage } from './pages/InventoryPage'
import { DeliveriesPage } from './pages/DeliveriesPage'
import { MenuPage } from './pages/MenuPage'
import { OrdersPage } from './pages/OrdersPage'
import { StopListPage } from './pages/StopListPage'
import { RestockPage } from './pages/RestockPage'
import { RecommendationsPage } from './pages/RecommendationsPage'

export default function App() {
  return (
    <ToastProvider>
      <DataProvider>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/" element={<OverviewPage />} />
            <Route path="/inventory" element={<InventoryPage />} />
            <Route path="/deliveries" element={<DeliveriesPage />} />
            <Route path="/menu" element={<MenuPage />} />
            <Route path="/orders" element={<OrdersPage />} />
            <Route path="/stop-list" element={<StopListPage />} />
            <Route path="/restock" element={<RestockPage />} />
            <Route path="/recommendations" element={<RecommendationsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </DataProvider>
    </ToastProvider>
  )
}
