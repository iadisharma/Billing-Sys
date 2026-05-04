import React, { useState } from 'react'
import { BarChart2, Download } from 'lucide-react'
import { formatCurrency, formatDate, todayStr } from '../../lib/gst'
import { useToast } from '../../store/toast.store'

const REPORT_TABS = [
    { id: 'daily', label: 'Daily Sales' },
    { id: 'items', label: 'Item-wise Sales' },
    { id: 'gst', label: 'GST Summary' },
    { id: 'stock', label: 'Stock Report' },
    { id: 'receivables', label: 'Receivables' },
]

function DateFilter({ fromDate, toDate, onChange }) {
    return (
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <label style={{ fontSize: 12, color: 'var(--text-muted)' }}>From:</label>
                <input className="input" type="date" value={fromDate} onChange={e => onChange('from', e.target.value)} style={{ width: 140 }} />
            </div>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <label style={{ fontSize: 12, color: 'var(--text-muted)' }}>To:</label>
                <input className="input" type="date" value={toDate} onChange={e => onChange('to', e.target.value)} style={{ width: 140 }} />
            </div>
        </div>
    )
}

export default function ReportsPage() {
    const [tab, setTab] = useState('daily')
    const [fromDate, setFromDate] = useState(todayStr())
    const [toDate, setToDate] = useState(todayStr())
    const [data, setData] = useState([])
    const [loading, setLoading] = useState(false)
    const toast = useToast()

    const filterChange = (key, val) => {
        if (key === 'from') setFromDate(val)
        else setToDate(val)
    }

    const loadReport = async () => {
        setLoading(true)
        setData([])
        try {
            const filters = { fromDate, toDate }
            let res
            if (tab === 'daily') res = await window.electronAPI.reports.dailySales(filters)
            else if (tab === 'items') res = await window.electronAPI.reports.itemWiseSales(filters)
            else if (tab === 'gst') res = await window.electronAPI.reports.gstSummary(filters)
            else if (tab === 'stock') res = await window.electronAPI.reports.stockReport()
            else if (tab === 'receivables') res = await window.electronAPI.reports.customerReceivables()
            setData(res.data || [])
        } catch (e) { toast.error(e.message) }
        finally { setLoading(false) }
    }

    const exportJSON = async () => {
        if (tab === 'gst') {
            const res = await window.electronAPI.reports.gstr1Json({ fromDate, toDate })
            const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' })
            const a = document.createElement('a')
            a.href = URL.createObjectURL(blob)
            a.download = `GSTR1_${fromDate}_${toDate}.json`
            a.click()
            toast.success('GSTR-1 JSON downloaded')
        }
    }

    const renderTable = () => {
        if (loading) return <div className="loading-center"><div className="spinner" /></div>
        if (!data.length) return <div className="empty-state"><BarChart2 size={48} /><h3>No data</h3><p>Select date range and click Run Report</p></div>

        if (tab === 'daily') return (
            <table className="data-table">
                <thead><tr><th>Date</th><th className="right">Bills</th><th className="right">Gross</th><th className="right">Tax</th><th className="right">Cash</th><th className="right">UPI</th><th className="right">Credit</th></tr></thead>
                <tbody>
                    {data.map((r, i) => (
                        <tr key={i}>
                            <td>{formatDate(r.date)}</td>
                            <td className="right">{r.transaction_count}</td>
                            <td className="right currency">{formatCurrency(r.gross_total)}</td>
                            <td className="right currency">{formatCurrency((r.total_cgst || 0) + (r.total_sgst || 0) + (r.total_igst || 0))}</td>
                            <td className="right currency">{formatCurrency(r.cash_collected)}</td>
                            <td className="right currency">{formatCurrency(r.upi_collected)}</td>
                            <td className="right currency">{formatCurrency(r.credit_sales)}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        )

        if (tab === 'items') return (
            <table className="data-table">
                <thead><tr><th>Product</th><th>HSN</th><th className="right">Qty</th><th className="right">Taxable</th><th className="right">CGST</th><th className="right">SGST</th><th className="right">Total</th></tr></thead>
                <tbody>
                    {data.map((r, i) => (
                        <tr key={i}>
                            <td style={{ fontWeight: 600 }}>{r.product_name}</td>
                            <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{r.hsn_code || '-'}</td>
                            <td className="right">{r.total_qty} {r.uom}</td>
                            <td className="right currency">{formatCurrency(r.taxable_value)}</td>
                            <td className="right currency">{formatCurrency(r.cgst)}</td>
                            <td className="right currency">{formatCurrency(r.sgst)}</td>
                            <td className="right currency">{formatCurrency(r.gross_total)}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        )

        if (tab === 'gst') return (
            <table className="data-table">
                <thead><tr><th>GST Rate</th><th className="right">Taxable Value</th><th className="right">CGST</th><th className="right">SGST</th><th className="right">IGST</th><th className="right">Total GST</th></tr></thead>
                <tbody>
                    {data.map((r, i) => (
                        <tr key={i}>
                            <td><span className="badge badge-accent">{r.gst_rate}%</span></td>
                            <td className="right currency">{formatCurrency(r.taxable_value)}</td>
                            <td className="right currency">{formatCurrency(r.cgst)}</td>
                            <td className="right currency">{formatCurrency(r.sgst)}</td>
                            <td className="right currency">{formatCurrency(r.igst)}</td>
                            <td className="right currency" style={{ fontWeight: 700 }}>{formatCurrency(r.total_gst)}</td>
                        </tr>
                    ))}
                    <tr style={{ fontWeight: 700, background: 'var(--bg-hover)' }}>
                        <td>Total</td>
                        <td className="right currency">{formatCurrency(data.reduce((s, r) => s + r.taxable_value, 0))}</td>
                        <td className="right currency">{formatCurrency(data.reduce((s, r) => s + r.cgst, 0))}</td>
                        <td className="right currency">{formatCurrency(data.reduce((s, r) => s + r.sgst, 0))}</td>
                        <td className="right currency">{formatCurrency(data.reduce((s, r) => s + r.igst, 0))}</td>
                        <td className="right currency">{formatCurrency(data.reduce((s, r) => s + r.total_gst, 0))}</td>
                    </tr>
                </tbody>
            </table>
        )

        if (tab === 'stock') return (
            <table className="data-table">
                <thead><tr><th>Product</th><th>Category</th><th className="right">Stock</th><th>UOM</th><th className="right">Purchase Price</th><th className="right">Stock Value</th></tr></thead>
                <tbody>
                    {data.map((r, i) => (
                        <tr key={i}>
                            <td style={{ fontWeight: 600 }}>{r.name}</td>
                            <td style={{ fontSize: 12 }}>{r.category_name || '-'}</td>
                            <td className="right" style={{ fontWeight: 700 }}>{r.current_stock}</td>
                            <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{r.uom}</td>
                            <td className="right currency">{formatCurrency(r.purchase_price)}</td>
                            <td className="right currency" style={{ fontWeight: 700 }}>{formatCurrency(r.stock_value)}</td>
                        </tr>
                    ))}
                    <tr style={{ fontWeight: 700, background: 'var(--bg-hover)' }}>
                        <td colSpan={5}>Total Stock Value</td>
                        <td className="right currency">{formatCurrency(data.reduce((s, r) => s + (r.stock_value || 0), 0))}</td>
                    </tr>
                </tbody>
            </table>
        )

        if (tab === 'receivables') return (
            <table className="data-table">
                <thead><tr><th>Customer</th><th>Mobile</th><th className="right">Total Credit</th><th className="right">Paid</th><th className="right">Outstanding</th></tr></thead>
                <tbody>
                    {data.map((r, i) => (
                        <tr key={i}>
                            <td style={{ fontWeight: 600 }}>{r.name}</td>
                            <td>{r.mobile || '-'}</td>
                            <td className="right currency">{formatCurrency(r.total_credit)}</td>
                            <td className="right currency">{formatCurrency(r.total_paid)}</td>
                            <td className="right currency" style={{ fontWeight: 700, color: 'var(--danger)' }}>{formatCurrency(r.outstanding)}</td>
                        </tr>
                    ))}
                    <tr style={{ fontWeight: 700, background: 'var(--bg-hover)' }}>
                        <td colSpan={4}>Total Outstanding</td>
                        <td className="right currency" style={{ color: 'var(--danger)' }}>{formatCurrency(data.reduce((s, r) => s + (r.outstanding || 0), 0))}</td>
                    </tr>
                </tbody>
            </table>
        )
    }

    return (
        <div className="page-container">
            <div className="page-header">
                <div><div className="page-title">Reports</div><div className="page-subtitle">Business analytics & exports</div></div>
                {tab === 'gst' && (
                    <button className="btn btn-secondary" onClick={exportJSON}>
                        <Download size={16} /> GSTR-1 JSON
                    </button>
                )}
            </div>

            {/* Tab nav */}
            <div style={{ display: 'flex', gap: 4, marginBottom: 16, borderBottom: '1px solid var(--border)', flexWrap: 'wrap' }}>
                {REPORT_TABS.map(t => (
                    <button key={t.id} className="btn btn-ghost" onClick={() => setTab(t.id)} style={{
                        borderRadius: '8px 8px 0 0', borderBottom: tab === t.id ? '2px solid var(--accent)' : 'none',
                        color: tab === t.id ? 'var(--accent-hover)' : 'var(--text-secondary)',
                        background: tab === t.id ? 'var(--accent-light)' : 'transparent'
                    }}>{t.label}</button>
                ))}
            </div>

            <div className="table-wrapper">
                {/* Toolbar */}
                {tab !== 'stock' && tab !== 'receivables' && (
                    <div className="table-toolbar" style={{ justifyContent: 'space-between' }}>
                        <DateFilter fromDate={fromDate} toDate={toDate} onChange={filterChange} />
                        <button className="btn btn-primary" onClick={loadReport}>Run Report</button>
                    </div>
                )}
                {(tab === 'stock' || tab === 'receivables') && (
                    <div className="table-toolbar">
                        <button className="btn btn-primary" onClick={loadReport}>Load Report</button>
                    </div>
                )}
                {renderTable()}
            </div>
        </div>
    )
}
