import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ShoppingCart, TrendingUp, Package, AlertTriangle, Plus, Eye } from 'lucide-react'
import { formatCurrency, formatDate, todayStr } from '../../lib/gst'

function KpiCard({ label, value, icon: Icon, variant = 'accent' }) {
    return (
        <div className={`kpi-card ${variant}`}>
            <div className={`kpi-icon ${variant}`}><Icon size={20} /></div>
            <div className="kpi-value">{value}</div>
            <div className="kpi-label">{label}</div>
        </div>
    )
}

export default function DashboardPage() {
    const [stats, setStats] = useState(null)
    const [recentInvoices, setRecentInvoices] = useState([])
    const [lowStock, setLowStock] = useState([])
    const navigate = useNavigate()
    const today = todayStr()

    useEffect(() => {
        loadData()
    }, [])

    async function loadData() {
        const [sales, invoices, ls] = await Promise.all([
            window.electronAPI.reports.dailySales({ fromDate: today, toDate: today }),
            window.electronAPI.invoices.list({ fromDate: today, toDate: today, limit: 10 }),
            window.electronAPI.inventory.lowStock(),
        ])

        const s = sales.data?.[0] || {}
        setStats({
            todaySales: s.net_total || 0,
            todayCount: s.transaction_count || 0,
            cashCollected: s.cash_collected || 0,
            upiCollected: s.upi_collected || 0,
        })
        setRecentInvoices(invoices.data || [])
        setLowStock(ls.data || [])
    }

    const payModeBadge = (mode) => {
        const map = { CASH: 'success', UPI: 'accent', CARD: 'warning', CREDIT: 'danger' }
        return <span className={`badge badge-${map[mode] || 'muted'}`}>{mode}</span>
    }

    return (
        <div className="page-container">
            <div className="page-header">
                <div>
                    <div className="page-title">Dashboard</div>
                    <div className="page-subtitle">Today: {formatDate(today)}</div>
                </div>
                <button className="btn btn-primary" onClick={() => navigate('/pos')}>
                    <Plus size={16} /> New Bill
                </button>
            </div>

            {/* KPI Grid */}
            <div className="kpi-grid">
                <KpiCard label="Today's Sales" value={formatCurrency(stats?.todaySales)} icon={TrendingUp} variant="accent" />
                <KpiCard label="Transactions" value={stats?.todayCount ?? '—'} icon={ShoppingCart} variant="success" />
                <KpiCard label="Cash Collected" value={formatCurrency(stats?.cashCollected)} icon={TrendingUp} variant="warning" />
                <KpiCard label="Low Stock Items" value={lowStock.length} icon={AlertTriangle} variant="danger" />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: 'var(--space-5)' }}>
                {/* Recent Invoices */}
                <div className="table-wrapper">
                    <div className="table-toolbar" style={{ justifyContent: 'space-between' }}>
                        <span style={{ fontWeight: 600 }}>Today's Bills</span>
                        <button className="btn btn-ghost btn-sm" onClick={() => navigate('/reports')}>
                            <Eye size={14} /> View All
                        </button>
                    </div>
                    {recentInvoices.length === 0 ? (
                        <div className="empty-state">
                            <ShoppingCart size={40} style={{ margin: '0 auto 12px', opacity: 0.3 }} />
                            <div>No bills today</div>
                        </div>
                    ) : (
                        <table className="data-table">
                            <thead>
                                <tr>
                                    <th>Invoice #</th>
                                    <th>Customer</th>
                                    <th>Payment</th>
                                    <th className="right">Total</th>
                                </tr>
                            </thead>
                            <tbody>
                                {recentInvoices.map(inv => (
                                    <tr key={inv.id}>
                                        <td style={{ fontWeight: 600, color: 'var(--accent-hover)' }}>{inv.invoice_no}</td>
                                        <td>{inv.customer_name}</td>
                                        <td>{payModeBadge(inv.payment_mode)}</td>
                                        <td className="right currency">{formatCurrency(inv.total)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>

                {/* Low Stock Alerts */}
                <div className="table-wrapper">
                    <div className="table-toolbar" style={{ justifyContent: 'space-between' }}>
                        <span style={{ fontWeight: 600 }}>⚠️ Low Stock</span>
                        <button className="btn btn-ghost btn-sm" onClick={() => navigate('/inventory')}>
                            View All
                        </button>
                    </div>
                    {lowStock.length === 0 ? (
                        <div className="empty-state" style={{ padding: 30 }}>
                            <Package size={32} style={{ margin: '0 auto 8px', opacity: 0.3 }} />
                            <div>All stock levels OK</div>
                        </div>
                    ) : (
                        <table className="data-table">
                            <thead>
                                <tr><th>Product</th><th className="right">Stock</th></tr>
                            </thead>
                            <tbody>
                                {lowStock.slice(0, 8).map(p => (
                                    <tr key={p.id}>
                                        <td style={{ fontSize: 12 }}>{p.name}</td>
                                        <td className="right">
                                            <span className={`badge ${p.current_stock <= 0 ? 'badge-danger' : 'badge-warning'}`}>
                                                {p.current_stock} {p.uom}
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>
        </div>
    )
}
