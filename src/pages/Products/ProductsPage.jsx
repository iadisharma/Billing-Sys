import React, { useState, useEffect } from 'react'
import { Plus, Edit2, Trash2, Search, X, Upload, Package } from 'lucide-react'
import { useToast } from '../../store/toast.store'
import { formatCurrency } from '../../lib/gst'

const GST_RATES = [0, 5, 12, 18, 28]
const UOMS = ['pcs', 'kg', 'gm', 'litre', 'ml', 'box', 'carton', 'pack', 'meter', 'dozen']

const emptyProduct = {
    id: null, name: '', sku: '', barcode: '', categoryId: '', brand: '',
    uom: 'pcs', hsnCode: '', gstRate: 18, cessRate: 0,
    mrp: '', sellingPrice: '', purchasePrice: '', reorderLevel: 5,
    trackBatch: false, trackSerial: false
}

function ProductModal({ product, categories, onSave, onClose }) {
    const [form, setForm] = useState(product || emptyProduct)
    const [saving, setSaving] = useState(false)
    const toast = useToast()

    const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

    const handleSave = async () => {
        if (!form.name) { toast.error('Product name is required'); return }
        setSaving(true)
        try {
            const res = form.id
                ? await window.electronAPI.products.update(form)
                : await window.electronAPI.products.create(form)
            if (!res.success) throw new Error(res.error)
            toast.success(form.id ? 'Product updated' : 'Product created')
            onSave()
        } catch (e) { toast.error(e.message) }
        finally { setSaving(false) }
    }

    return (
        <div className="modal-overlay">
            <div className="modal modal-lg">
                <div className="modal-header">
                    <h3 className="modal-title">{form.id ? 'Edit Product' : 'Add New Product'}</h3>
                    <button className="btn btn-ghost btn-icon" onClick={onClose}><X size={18} /></button>
                </div>
                <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                    <div className="form-grid form-grid-2">
                        <div className="form-group" style={{ gridColumn: '1/-1' }}>
                            <label className="form-label required">Product Name</label>
                            <input className="input" value={form.name} onChange={e => set('name', e.target.value)} placeholder="Enter product name" autoFocus />
                        </div>
                        <div className="form-group">
                            <label className="form-label">SKU / Code</label>
                            <input className="input" value={form.sku} onChange={e => set('sku', e.target.value)} placeholder="AUTO" />
                        </div>
                        <div className="form-group">
                            <label className="form-label">Barcode</label>
                            <input className="input" value={form.barcode} onChange={e => set('barcode', e.target.value)} placeholder="Scan barcode" />
                        </div>
                        <div className="form-group">
                            <label className="form-label">Category</label>
                            <select className="select" value={form.categoryId} onChange={e => set('categoryId', e.target.value)}>
                                <option value="">-- Select --</option>
                                {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                            </select>
                        </div>
                        <div className="form-group">
                            <label className="form-label">Brand</label>
                            <input className="input" value={form.brand} onChange={e => set('brand', e.target.value)} placeholder="Brand name" />
                        </div>
                        <div className="form-group">
                            <label className="form-label">Unit of Measure</label>
                            <select className="select" value={form.uom} onChange={e => set('uom', e.target.value)}>
                                {UOMS.map(u => <option key={u} value={u}>{u}</option>)}
                            </select>
                        </div>
                        <div className="form-group">
                            <label className="form-label">HSN Code</label>
                            <input className="input" value={form.hsnCode} onChange={e => set('hsnCode', e.target.value)} placeholder="e.g. 10063090" />
                        </div>
                    </div>
                    <hr className="divider" />
                    <div className="form-grid form-grid-3">
                        <div className="form-group">
                            <label className="form-label">GST Rate (%)</label>
                            <select className="select" value={form.gstRate} onChange={e => set('gstRate', parseFloat(e.target.value))}>
                                {GST_RATES.map(r => <option key={r} value={r}>{r}%</option>)}
                            </select>
                        </div>
                        <div className="form-group">
                            <label className="form-label">MRP (₹)</label>
                            <input className="input" type="number" value={form.mrp} onChange={e => set('mrp', parseFloat(e.target.value) || 0)} placeholder="0.00" />
                        </div>
                        <div className="form-group">
                            <label className="form-label">Selling Price (₹)</label>
                            <input className="input" type="number" value={form.sellingPrice} onChange={e => set('sellingPrice', parseFloat(e.target.value) || 0)} placeholder="0.00" />
                        </div>
                        <div className="form-group">
                            <label className="form-label">Purchase Price (₹)</label>
                            <input className="input" type="number" value={form.purchasePrice} onChange={e => set('purchasePrice', parseFloat(e.target.value) || 0)} placeholder="0.00" />
                        </div>
                        <div className="form-group">
                            <label className="form-label">Reorder Level</label>
                            <input className="input" type="number" value={form.reorderLevel} onChange={e => set('reorderLevel', parseInt(e.target.value) || 0)} />
                        </div>
                    </div>
                </div>
                <div className="modal-footer">
                    <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
                    <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
                        {saving ? 'Saving...' : form.id ? 'Update Product' : 'Add Product'}
                    </button>
                </div>
            </div>
        </div>
    )
}

export default function ProductsPage() {
    const [products, setProducts] = useState([])
    const [categories, setCategories] = useState([])
    const [search, setSearch] = useState('')
    const [catFilter, setCatFilter] = useState('')
    const [modal, setModal] = useState(null) // null | 'add' | product
    const [loading, setLoading] = useState(true)
    const toast = useToast()

    useEffect(() => { loadAll() }, [])

    async function loadAll() {
        setLoading(true)
        const [p, c] = await Promise.all([
            window.electronAPI.products.list({ search, categoryId: catFilter }),
            window.electronAPI.products.getCategories()
        ])
        setProducts(p.data || [])
        setCategories(c.data || [])
        setLoading(false)
    }

    const handleDelete = async (id) => {
        if (!confirm('Delete this product?')) return
        const res = await window.electronAPI.products.delete(id)
        if (res.success) { toast.success('Product deleted'); loadAll() }
        else toast.error(res.error)
    }

    const stockBadge = (stock, reorder) => {
        if (stock <= 0) return <span className="badge badge-danger">Out of Stock</span>
        if (stock <= reorder) return <span className="badge badge-warning">Low</span>
        return <span className="badge badge-success">In Stock</span>
    }

    return (
        <div className="page-container">
            <div className="page-header">
                <div>
                    <div className="page-title">Products</div>
                    <div className="page-subtitle">{products.length} products</div>
                </div>
                <div style={{ display: 'flex', gap: 10 }}>
                    <button className="btn btn-secondary" onClick={async () => {
                        const res = await window.electronAPI.dialog.openFile({ filters: [{ name: 'CSV', extensions: ['csv'] }], properties: ['openFile'] })
                        if (!res.canceled && res.filePaths[0]) {
                            const r = await window.electronAPI.products.importCSV(res.filePaths[0])
                            if (r.success) { toast.success(`Imported ${r.imported} products`); loadAll() }
                            else toast.error(r.error)
                        }
                    }}>
                        <Upload size={16} /> Import CSV
                    </button>
                    <button className="btn btn-primary" onClick={() => setModal('add')}>
                        <Plus size={16} /> Add Product
                    </button>
                </div>
            </div>

            <div className="table-wrapper">
                <div className="table-toolbar">
                    <div className="input-group" style={{ flex: 1, maxWidth: 300 }}>
                        <Search size={16} className="input-icon" />
                        <input className="input" placeholder="Search products..." value={search} onChange={e => { setSearch(e.target.value); loadAll() }} />
                    </div>
                    <select className="select" value={catFilter} onChange={e => { setCatFilter(e.target.value); loadAll() }} style={{ width: 160 }}>
                        <option value="">All Categories</option>
                        {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                </div>

                {loading ? (
                    <div className="loading-center"><div className="spinner" /></div>
                ) : products.length === 0 ? (
                    <div className="empty-state">
                        <Package size={48} />
                        <h3>No products found</h3>
                        <p>Add your first product to get started</p>
                    </div>
                ) : (
                    <table className="data-table">
                        <thead>
                            <tr>
                                <th>Product</th>
                                <th>SKU</th>
                                <th>Category</th>
                                <th className="right">MRP</th>
                                <th className="right">Selling</th>
                                <th>GST</th>
                                <th className="right">Stock</th>
                                <th>Status</th>
                                <th></th>
                            </tr>
                        </thead>
                        <tbody>
                            {products.map(p => (
                                <tr key={p.id}>
                                    <td><div style={{ fontWeight: 600 }}>{p.name}</div><div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{p.brand}</div></td>
                                    <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{p.sku || '-'}</td>
                                    <td style={{ fontSize: 12 }}>{p.category_name || '-'}</td>
                                    <td className="right currency">{formatCurrency(p.mrp)}</td>
                                    <td className="right currency">{formatCurrency(p.selling_price)}</td>
                                    <td><span className="badge badge-muted">{p.gst_rate}%</span></td>
                                    <td className="right" style={{ fontWeight: 600 }}>{p.current_stock} {p.uom}</td>
                                    <td>{stockBadge(p.current_stock, p.reorder_level)}</td>
                                    <td>
                                        <div className="table-actions">
                                            <button className="btn btn-ghost btn-icon btn-sm" onClick={() => setModal(p)}><Edit2 size={14} /></button>
                                            <button className="btn btn-ghost btn-icon btn-sm" style={{ color: 'var(--danger)' }} onClick={() => handleDelete(p.id)}><Trash2 size={14} /></button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>

            {modal && (
                <ProductModal
                    product={modal === 'add' ? null : { ...modal, categoryId: modal.category_id, hsnCode: modal.hsn_code, gstRate: modal.gst_rate, cessRate: modal.cess_rate, sellingPrice: modal.selling_price, purchasePrice: modal.purchase_price, reorderLevel: modal.reorder_level, trackBatch: !!modal.track_batch, trackSerial: !!modal.track_serial }}
                    categories={categories}
                    onSave={() => { setModal(null); loadAll() }}
                    onClose={() => setModal(null)}
                />
            )}
        </div>
    )
}
