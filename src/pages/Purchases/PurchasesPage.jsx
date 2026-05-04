import React, { useState, useEffect } from 'react'
import { Plus, X, ShoppingBag } from 'lucide-react'
import { useToast } from '../../store/toast.store'
import { formatCurrency, formatDate, todayStr } from '../../lib/gst'
import useAuthStore from '../../store/auth.store'

function POModal({ suppliers, onSave, onClose }) {
    const [form, setForm] = useState({ supplierId: '', poDate: todayStr(), expectedDate: '', notes: '' })
    const [lines, setLines] = useState([{ productId: '', productName: '', qty: 1, rate: 0, gstRate: 0, uom: 'pcs', amount: 0 }])
    const [allProducts, setAllProducts] = useState([])
    const [saving, setSaving] = useState(false)
    const user = useAuthStore(s => s.user)
    const toast = useToast()

    useEffect(() => {
        window.electronAPI.products.list({}).then(r => setAllProducts(r.data || []))
    }, [])

    const updateLine = (idx, k, v) => setLines(prev => {
        const updated = prev.map((l, i) => {
            if (i !== idx) return l
            const nl = { ...l, [k]: v }
            if (k === 'productId') {
                const p = allProducts.find(p => p.id === v)
                if (p) { nl.productName = p.name; nl.rate = p.purchase_price; nl.gstRate = p.gst_rate; nl.uom = p.uom }
            }
            nl.amount = (parseFloat(nl.qty) || 0) * (parseFloat(nl.rate) || 0)
            return nl
        })
        return updated
    })

    const total = lines.reduce((s, l) => s + l.amount, 0)

    const handleSave = async () => {
        if (!form.supplierId) { toast.error('Select a supplier'); return }
        if (!lines[0].productId) { toast.error('Add at least one product'); return }
        setSaving(true)
        try {
            const res = await window.electronAPI.purchases.createPO({
                ...form, lines, subtotal: total, total, createdBy: user.id
            })
            if (!res.success) throw new Error(res.error)
            toast.success(`PO ${res.poNo} created`)
            onSave()
        } catch (e) { toast.error(e.message) }
        finally { setSaving(false) }
    }

    return (
        <div className="modal-overlay">
            <div className="modal modal-xl">
                <div className="modal-header">
                    <h3 className="modal-title">New Purchase Order</h3>
                    <button className="btn btn-ghost btn-icon" onClick={onClose}><X size={18} /></button>
                </div>
                <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                    <div className="form-grid form-grid-3">
                        <div className="form-group">
                            <label className="form-label required">Supplier</label>
                            <select className="select" value={form.supplierId} onChange={e => setForm(f => ({ ...f, supplierId: e.target.value }))}>
                                <option value="">-- Select Supplier --</option>
                                {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                            </select>
                        </div>
                        <div className="form-group">
                            <label className="form-label">PO Date</label>
                            <input className="input" type="date" value={form.poDate} onChange={e => setForm(f => ({ ...f, poDate: e.target.value }))} />
                        </div>
                        <div className="form-group">
                            <label className="form-label">Expected Delivery</label>
                            <input className="input" type="date" value={form.expectedDate} onChange={e => setForm(f => ({ ...f, expectedDate: e.target.value }))} />
                        </div>
                    </div>

                    <table className="data-table" style={{ background: 'var(--bg-base)', borderRadius: 8, overflow: 'hidden' }}>
                        <thead>
                            <tr><th>Product</th><th>UOM</th><th style={{ width: 80 }}>Qty</th><th style={{ width: 100 }}>Rate</th><th style={{ width: 70 }}>GST%</th><th className="right">Amount</th><th style={{ width: 40 }}></th></tr>
                        </thead>
                        <tbody>
                            {lines.map((line, idx) => (
                                <tr key={idx}>
                                    <td>
                                        <select className="select" value={line.productId} onChange={e => updateLine(idx, 'productId', e.target.value)} style={{ minWidth: 160 }}>
                                            <option value="">Select Product</option>
                                            {allProducts.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                                        </select>
                                    </td>
                                    <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{line.uom}</td>
                                    <td><input type="number" className="input" value={line.qty} min="1" onChange={e => updateLine(idx, 'qty', parseFloat(e.target.value) || 1)} style={{ width: 70, padding: '4px 8px' }} /></td>
                                    <td><input type="number" className="input" value={line.rate} onChange={e => updateLine(idx, 'rate', parseFloat(e.target.value) || 0)} style={{ width: 90, padding: '4px 8px' }} /></td>
                                    <td style={{ color: 'var(--text-muted)', fontSize: 12 }}>{line.gstRate}%</td>
                                    <td className="right currency">{formatCurrency(line.amount)}</td>
                                    <td>
                                        {lines.length > 1 && <button className="btn btn-ghost btn-icon btn-sm" style={{ color: 'var(--danger)' }} onClick={() => setLines(prev => prev.filter((_, i) => i !== idx))}><X size={14} /></button>}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <button className="btn btn-outline btn-sm" onClick={() => setLines(prev => [...prev, { productId: '', productName: '', qty: 1, rate: 0, gstRate: 0, uom: 'pcs', amount: 0 }])}>
                            <Plus size={14} /> Add Line
                        </button>
                        <div style={{ fontWeight: 700, fontSize: 16 }}>Total: {formatCurrency(total)}</div>
                    </div>
                </div>
                <div className="modal-footer">
                    <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
                    <button className="btn btn-primary" onClick={handleSave} disabled={saving}>{saving ? 'Saving...' : 'Create PO'}</button>
                </div>
            </div>
        </div>
    )
}

export default function PurchasesPage() {
    const [tab, setTab] = useState('po')
    const [orders, setOrders] = useState([])
    const [grns, setGrns] = useState([])
    const [suppliers, setSuppliers] = useState([])
    const [showPO, setShowPO] = useState(false)
    const [loading, setLoading] = useState(true)

    useEffect(() => { loadAll() }, [tab])

    async function loadAll() {
        setLoading(true)
        const [sup, po, grn] = await Promise.all([
            window.electronAPI.suppliers.list({}),
            window.electronAPI.purchases.listPO({}),
            window.electronAPI.purchases.listGRN({}),
        ])
        setSuppliers(sup.data || [])
        setOrders(po.data || [])
        setGrns(grn.data || [])
        setLoading(false)
    }

    const statusBadge = (s) => {
        const map = { OPEN: 'accent', PARTIAL: 'warning', RECEIVED: 'success', FINAL: 'success', CANCELLED: 'danger' }
        return <span className={`badge badge-${map[s] || 'muted'}`}>{s}</span>
    }

    return (
        <div className="page-container">
            <div className="page-header">
                <div><div className="page-title">Purchases</div><div className="page-subtitle">Purchase orders & goods received</div></div>
                {tab === 'po' && <button className="btn btn-primary" onClick={() => setShowPO(true)}><Plus size={16} /> New PO</button>}
            </div>

            {/* Tabs */}
            <div style={{ display: 'flex', gap: 4, marginBottom: 20, borderBottom: '1px solid var(--border)' }}>
                {[['po', 'Purchase Orders'], ['grn', 'Goods Received (GRN)']].map(([id, label]) => (
                    <button key={id} className="btn btn-ghost" onClick={() => setTab(id)} style={{
                        borderRadius: '8px 8px 0 0', borderBottom: tab === id ? '2px solid var(--accent)' : 'none',
                        color: tab === id ? 'var(--accent-hover)' : 'var(--text-secondary)',
                        background: tab === id ? 'var(--accent-light)' : 'transparent'
                    }}>{label}</button>
                ))}
            </div>

            <div className="table-wrapper">
                {loading ? <div className="loading-center"><div className="spinner" /></div>
                    : tab === 'po' ? (
                        orders.length === 0 ? (
                            <div className="empty-state"><ShoppingBag size={48} /><h3>No purchase orders</h3><p>Create your first PO</p></div>
                        ) : (
                            <table className="data-table">
                                <thead><tr><th>PO #</th><th>Supplier</th><th>Date</th><th>Expected</th><th>Status</th><th className="right">Total</th></tr></thead>
                                <tbody>
                                    {orders.map(o => (
                                        <tr key={o.id}>
                                            <td style={{ fontWeight: 600, color: 'var(--accent-hover)' }}>{o.po_no}</td>
                                            <td>{o.supplier_name}</td>
                                            <td>{formatDate(o.po_date)}</td>
                                            <td>{o.expected_date ? formatDate(o.expected_date) : '-'}</td>
                                            <td>{statusBadge(o.status)}</td>
                                            <td className="right currency">{formatCurrency(o.total)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )
                    ) : (
                        grns.length === 0 ? (
                            <div className="empty-state"><h3>No GRNs yet</h3></div>
                        ) : (
                            <table className="data-table">
                                <thead><tr><th>GRN #</th><th>Supplier</th><th>Date</th><th>Supplier Inv#</th><th className="right">Total</th></tr></thead>
                                <tbody>
                                    {grns.map(g => (
                                        <tr key={g.id}>
                                            <td style={{ fontWeight: 600, color: 'var(--accent-hover)' }}>{g.grn_no}</td>
                                            <td>{g.supplier_name}</td>
                                            <td>{formatDate(g.grn_date)}</td>
                                            <td>{g.supplier_invoice_no || '-'}</td>
                                            <td className="right currency">{formatCurrency(g.total)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )
                    )}
            </div>

            {showPO && <POModal suppliers={suppliers} onSave={() => { setShowPO(false); loadAll() }} onClose={() => setShowPO(false)} />}
        </div>
    )
}
