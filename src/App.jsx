import React, { useEffect, useState } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import useAuthStore from './store/auth.store'
import useToastStore from './store/toast.store'
import Layout from './components/Layout/Layout'
import LoginPage from './pages/Login/LoginPage'
import SetupPage from './pages/Setup/SetupPage'
import DashboardPage from './pages/Dashboard/DashboardPage'
import POSPage from './pages/POS/POSPage'
import ProductsPage from './pages/Products/ProductsPage'
import CustomersPage from './pages/Customers/CustomersPage'
import SuppliersPage from './pages/Suppliers/SuppliersPage'
import InventoryPage from './pages/Inventory/InventoryPage'
import PurchasesPage from './pages/Purchases/PurchasesPage'
import ReportsPage from './pages/Reports/ReportsPage'
import SettingsPage from './pages/Settings/SettingsPage'
import { CheckCircle, XCircle, AlertTriangle } from 'lucide-react'

function ToastContainer() {
    const toasts = useToastStore((s) => s.toasts)
    const remove = useToastStore((s) => s.remove)
    const icons = { success: CheckCircle, error: XCircle, warning: AlertTriangle }

    if (!toasts.length) return null
    return (
        <div className="toast-container">
            {toasts.map(t => {
                const Icon = icons[t.type] || CheckCircle
                return (
                    <div key={t.id} className={`toast toast-${t.type}`} onClick={() => remove(t.id)}>
                        <Icon size={16} />
                        {t.message}
                    </div>
                )
            })}
        </div>
    )
}

function ProtectedRoute({ children }) {
    const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
    return isAuthenticated ? children : <Navigate to="/login" replace />
}

export default function App() {
    const [setupComplete, setSetupComplete] = useState(null)
    const isAuthenticated = useAuthStore((s) => s.isAuthenticated)

    useEffect(() => {
        window.electronAPI.settings.isSetupComplete().then(res => {
            setSetupComplete(res.complete)
        })
    }, [])

    if (setupComplete === null) {
        return (
            <div style={{ display: 'flex', height: '100vh', alignItems: 'center', justifyContent: 'center' }}>
                <div className="spinner" />
            </div>
        )
    }

    return (
        <BrowserRouter>
            <ToastContainer />
            <Routes>
                {!setupComplete ? (
                    <Route path="*" element={<SetupPage onComplete={() => setSetupComplete(true)} />} />
                ) : (
                    <>
                        <Route path="/login" element={
                            isAuthenticated ? <Navigate to="/" replace /> : <LoginPage />
                        } />
                        <Route path="/" element={
                            <ProtectedRoute>
                                <Layout />
                            </ProtectedRoute>
                        }>
                            <Route index element={<DashboardPage />} />
                            <Route path="pos" element={<POSPage />} />
                            <Route path="products" element={<ProductsPage />} />
                            <Route path="customers" element={<CustomersPage />} />
                            <Route path="suppliers" element={<SuppliersPage />} />
                            <Route path="inventory" element={<InventoryPage />} />
                            <Route path="purchases" element={<PurchasesPage />} />
                            <Route path="reports" element={<ReportsPage />} />
                            <Route path="settings" element={<SettingsPage />} />
                        </Route>
                        <Route path="*" element={<Navigate to="/" replace />} />
                    </>
                )}
            </Routes>
        </BrowserRouter>
    )
}
