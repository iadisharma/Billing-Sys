import React, { useState, useEffect } from 'react'
import { Search, Sliders, AlertTriangle, X } from 'lucide-react'
import { useToast } from '../../store/toast.store'
import { formatCurrency, formatDate } from '../../lib/gst'
import useAuthStore from '../../store/auth.store'

function AdjustModal({ product, onSave, onClose }) {
    const [type, setType] = useState('ADD')
    const [qty, setQty] = useState('')
    const [reason, setReason] = useState('')
    const [saving, setSaving] = useState(false)
    const user = useAuthStore(s => s.user)
    const toast = useToast()

    const handleSave = async () => {
        if (!qty || parseFloat(qty) <= 0) { toast.error('Enter valid quantity'); return }
        setSaving(true)
        try {
            const res = await window.electronAPI.inventory.adjust({
                productId: product.id, adjustmentType: type,
                qty: parseFloat(qty), reason, userId: user.id
            })
            if (!res.success) throw new Error(res.error)
            toast.success(`Stock ${type === 'ADD' ? 'added' : 'reduced'}: ${qty} ${product.uom}`)
            onSave()
        } catch (e) { toast.error(e.message) }
        finally { setSaving(false) }
    }

    return (
        <div className="modal-overlay">
            <div className="modal modal-sm">
                <div className="modal-header">
                    <h3 className="modal-title">Adjust Stock — {product.name}</h3>
                    <button className="btn btn-ghost btn-icon" onClick={onClose}><X size={18} /></button>
                </div>
                <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    <div style={{ background: 'var(--bg-base)', borderRadius: 8, padding: '12px 16px', display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>Current Stock</span>
                        <span style={{ fontWeight: 700 }}>{product.current_stock} {product.uom}</span>
                    </div>
                    <div className="form-group">
                        <label className="form-label">Adjustment Type</label>
                        <div style={{ display: 'flex', gap: 8 }}>
                            <button className={`btn btn-sm ${type === 'ADD' ? 'btn-success' : 'btn-secondary'}`} onClick={() => setType('ADD')}>+ Add Stock</button>
                            <button className={`btn btn-sm ${type === 'REMOVE' ? 'btn-danger' : 'btn-secondary'}`} onClick={() => setType('REMOVE')}>- Remove Stock</button>
                        </div>
                    </div>
                    <div className="form-group">
                        <label className="form-label required">Quantity</label>
                        <input className="input" type="number" value={qty} onChange={e => setQty(e.target.value)} placeholder={`Enter qty in ${product.uom}`} autoFocus min="0" step="0.01" />
                    </div>
                    <div className="form-group">
                        <label className="form-label">Reason</label>
                        <input className="input" value={reason} onChange={e => setReason(e.target.value)} placeholder="e.g. Physical count correction, Damage..." />
                    </div>
                </div>
                <div className="modal-footer">
                    <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
                    <button className="btn btn-primary" onClick={handleSave} disabled={saving}>{saving ? 'Saving...' : 'Save Adjustment'}</button>
                </div>
            </div>
        </div>
    )
}

export default function InventoryPage() {
    const [stock, setStock] = useState([])
    const [lowStockOnly, setLowStockOnly] = useState(false)
    const [search, setSearch] = useState('')
    const [adjustProduct, setAdjustProduct] = useState(null)
    const [loading, setLoading] = useState(true)

    useEffect(() => { load() }, [lowStockOnly])

    async function load(s = search) {
        setLoading(true)
        const res = await window.electronAPI.inventory.stockSummary({ search: s, lowStock: lowStockOnly })
        setStock(res.data || [])
        setLoading(false)
    }

    const stockBadge = (current, reorder) => {
        if (current <= 0) return <span className="badge badge-danger">Out of Stock</span>
        if (current <= reorder) return <span className="badge badge-warning">Low Stock</span>
        return <span className="badge badge-success">OK</span>
    }

    return (
        <div className="page-container">
            <div className="page-header">
                <div><div className="page-title">Inventory</div><div className="page-subtitle">Real-time stock levels</div></div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer', color: 'var(--text-secondary)' }}>
                        <input type="checkbox" checked={lowStockOnly} onChange={e => setLowStockOnly(e.target.checked)} />
                        <AlertTriangle size={14} color="var(--warning)" /> Low Stock Only
                    </label>
                </div>
            </div>

            <div className="table-wrapper">
                <div className="table-toolbar">
                    <div className="input-group" style={{ flex: 1, maxWidth: 300 }}>
                        <Search size={16} className="input-icon" />
                        <input className="input" placeholder="Search products..." value={search} onChange={e => { setSearch(e.target.value); load(e.target.value) }} />
                    </div>
                </div>

                {loading ? <div className="loading-center"><div className="spinner" /></div>
                    : stock.length === 0 ? (
                        <div className="empty-state"><h3>No products found</h3></div>
                    ) : (
                        <table className="data-table">
                            <thead>
                                <tr>
                                    <th>Product</th><th>Category</th><th>UOM</th>
                                    <th className="right">Current Stock</th>
                                    <th className="right">Reorder Lvl</th>
                                    <th className="right">Stock Value</th>
                                    <th>Status</th><th></th>
                                </tr>
                            </thead>
                            <tbody>
                                {stock.map(p => (
                                    <tr key={p.id}>
                                        <td><div style={{ fontWeight: 600 }}>{p.name}</div><div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{p.sku}</div></td>
                                        <td style={{ fontSize: 12 }}>{p.category_name || '-'}</td>
                                        <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{p.uom}</td>
                                        <td className="right" style={{ fontWeight: 700, fontSize: 15 }}>{p.current_stock}</td>
                                        <td className="right" style={{ color: 'var(--text-muted)' }}>{p.reorder_level}</td>
                                        <td className="right currency">{formatCurrency(p.stock_value)}</td>
                                        <td>{stockBadge(p.current_stock, p.reorder_level)}</td>
                                        <td>
                                            <button className="btn btn-ghost btn-sm" onClick={() => setAdjustProduct(p)}>
                                                <Sliders size={13} /> Adjust
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
            </div>

            {adjustProduct && <AdjustModal product={adjustProduct} onSave={() => { setAdjustProduct(null); load() }} onClose={() => setAdjustProduct(null)} />}
        </div>
    )
}
