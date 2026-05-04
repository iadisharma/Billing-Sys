import React, { useState, useEffect, useRef } from 'react'
import { Search, Plus, Minus, Trash2, User, CreditCard, CheckCircle, Printer, X } from 'lucide-react'
import { calculateLineItem, calculateInvoiceTotals, formatCurrency, todayStr } from '../../lib/gst'
import useAuthStore from '../../store/auth.store'
import { useToast } from '../../store/toast.store'

const PAYMENT_MODES = ['CASH', 'UPI', 'CARD', 'CREDIT', 'SPLIT']

function PaymentModal({ totals, onConfirm, onClose }) {
    const [mode, setMode] = useState('CASH')
    const [amountGiven, setAmountGiven] = useState('')
    const [upiRef, setUpiRef] = useState('')
    const change = mode === 'CASH' ? Math.max(0, (parseFloat(amountGiven) || 0) - totals.total) : 0

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="modal modal-md" onClick={e => e.stopPropagation()}>
                <div className="modal-header">
                    <h3 className="modal-title">💳 Payment</h3>
                    <button className="btn btn-ghost btn-icon" onClick={onClose}><X size={18} /></button>
                </div>
                <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                    {/* Total */}
                    <div style={{
                        background: 'var(--accent-light)', border: '1px solid var(--accent-border)',
                        borderRadius: 10, padding: '16px 20px', textAlign: 'center'
                    }}>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Amount to Collect</div>
                        <div style={{ fontSize: 36, fontWeight: 800, color: 'var(--accent-hover)' }}>
                            {formatCurrency(totals.total)}
                        </div>
                    </div>

                    {/* Payment mode */}
                    <div>
                        <label className="form-label" style={{ marginBottom: 8, display: 'block' }}>Payment Mode</label>
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                            {PAYMENT_MODES.map(m => (
                                <button
                                    key={m}
                                    className={`btn btn-sm ${mode === m ? 'btn-primary' : 'btn-secondary'}`}
                                    onClick={() => setMode(m)}
                                >{m}</button>
                            ))}
                        </div>
                    </div>

                    {mode === 'CASH' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                            <div className="form-group">
                                <label className="form-label">Amount Given (₹)</label>
                                <input className="input" type="number" value={amountGiven} onChange={e => setAmountGiven(e.target.value)}
                                    placeholder={totals.total} autoFocus style={{ fontSize: 18, fontWeight: 700 }} />
                            </div>
                            {change > 0 && (
                                <div style={{ background: 'var(--success-light)', border: '1px solid var(--success)', borderRadius: 8, padding: '12px 16px', display: 'flex', justifyContent: 'space-between' }}>
                                    <span style={{ color: 'var(--success)', fontWeight: 600 }}>Change to Return</span>
                                    <span style={{ color: 'var(--success)', fontWeight: 800, fontSize: 18 }}>{formatCurrency(change)}</span>
                                </div>
                            )}
                        </div>
                    )}

                    {mode === 'UPI' && (
                        <div className="form-group">
                            <label className="form-label">UPI Reference / Transaction ID</label>
                            <input className="input" value={upiRef} onChange={e => setUpiRef(e.target.value)} placeholder="Optional" />
                        </div>
                    )}
                </div>
                <div className="modal-footer">
                    <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
                    <button className="btn btn-success" onClick={() => onConfirm({ mode, amountGiven: parseFloat(amountGiven) || totals.total, ref: upiRef, change })}>
                        <CheckCircle size={16} /> Confirm Payment
                    </button>
                </div>
            </div>
        </div>
    )
}

export default function POSPage() {
    const [searchQuery, setSearchQuery] = useState('')
    const [searchResults, setSearchResults] = useState([])
    const [cart, setCart] = useState([])
    const [customer, setCustomer] = useState(null)
    const [customerSearch, setCustomerSearch] = useState('')
    const [customerResults, setCustomerResults] = useState([])
    const [showPayment, setShowPayment] = useState(false)
    const [saving, setSaving] = useState(false)
    const [lastInvoice, setLastInvoice] = useState(null)
    const user = useAuthStore(s => s.user)
    const toast = useToast()
    const searchRef = useRef(null)

    const totals = calculateInvoiceTotals(cart)

    useEffect(() => { searchRef.current?.focus() }, [])

    useEffect(() => {
        if (searchQuery.length < 2) { setSearchResults([]); return }
        const t = setTimeout(async () => {
            const res = await window.electronAPI.products.search(searchQuery)
            setSearchResults(res.data || [])
        }, 200)
        return () => clearTimeout(t)
    }, [searchQuery])

    useEffect(() => {
        if (customerSearch.length < 2) { setCustomerResults([]); return }
        const t = setTimeout(async () => {
            const res = await window.electronAPI.customers.list({ search: customerSearch })
            setCustomerResults(res.data || [])
        }, 200)
        return () => clearTimeout(t)
    }, [customerSearch])

    const addToCart = (product) => {
        setCart(prev => {
            const existing = prev.find(i => i.productId === product.id)
            if (existing) {
                return prev.map(i => i.productId === product.id
                    ? { ...i, ...calculateLineItem(i.qty + 1, i.rate, i.discountPct, i.gstRate) }
                    : i)
            }
            return [...prev, {
                productId: product.id,
                productName: product.name,
                hsnCode: product.hsn_code || '',
                uom: product.uom,
                mrp: product.mrp,
                gstRate: product.gst_rate,
                ...calculateLineItem(1, product.selling_price, 0, product.gst_rate)
            }]
        })
        setSearchQuery('')
        setSearchResults([])
        searchRef.current?.focus()
    }

    const updateQty = (idx, qty) => {
        if (qty <= 0) { removeItem(idx); return }
        setCart(prev => prev.map((item, i) => i !== idx ? item
            : { ...item, ...calculateLineItem(qty, item.rate, item.discountPct, item.gstRate) }))
    }

    const updateDiscount = (idx, pct) => {
        setCart(prev => prev.map((item, i) => i !== idx ? item
            : { ...item, ...calculateLineItem(item.qty, item.rate, parseFloat(pct) || 0, item.gstRate) }))
    }

    const removeItem = (idx) => setCart(prev => prev.filter((_, i) => i !== idx))

    const handlePayment = async ({ mode, amountGiven, ref }) => {
        if (cart.length === 0) { toast.error('Cart is empty'); return }
        setSaving(true)
        try {
            const invoiceData = {
                invoiceDate: todayStr(),
                invoiceType: customer?.gstin ? 'B2B' : 'B2C',
                customerId: customer?.id || null,
                customerName: customer?.name || 'Walk-in Customer',
                customerMobile: customer?.mobile || '',
                customerGstin: customer?.gstin || '',
                cashierId: user.id,
                paymentMode: mode,
                paymentRef: ref,
                lines: cart,
                ...totals,
                amountPaid: mode === 'CREDIT' ? 0 : amountGiven,
            }
            const res = await window.electronAPI.invoices.create(invoiceData)
            if (!res.success) throw new Error(res.error)
            setLastInvoice({ ...invoiceData, invoiceNo: res.invoiceNo, id: res.id })
            setCart([])
            setCustomer(null)
            setShowPayment(false)
            toast.success(`Bill ${res.invoiceNo} saved!`)
        } catch (e) {
            toast.error('Failed: ' + e.message)
        } finally {
            setSaving(false)
        }
    }

    return (
        <div style={{ display: 'flex', height: '100vh', overflow: 'hidden' }}>
            {/* Left: Product search + cart */}
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', borderRight: '1px solid var(--border)' }}>
                {/* Search bar */}
                <div style={{ padding: 16, borderBottom: '1px solid var(--border)', position: 'relative' }}>
                    <div className="input-group">
                        <Search size={16} className="input-icon" />
                        <input
                            ref={searchRef}
                            className="input"
                            style={{ fontSize: 15 }}
                            placeholder="Search product by name, SKU, or scan barcode..."
                            value={searchQuery}
                            onChange={e => setSearchQuery(e.target.value)}
                        />
                    </div>
                    {searchResults.length > 0 && (
                        <div style={{
                            position: 'absolute', left: 16, right: 16, top: '100%', zIndex: 10,
                            background: 'var(--bg-surface)', border: '1px solid var(--border)',
                            borderRadius: 10, boxShadow: 'var(--shadow-lg)', overflow: 'hidden'
                        }}>
                            {searchResults.map(p => (
                                <button key={p.id} onClick={() => addToCart(p)} style={{
                                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                                    width: '100%', padding: '10px 16px', background: 'none', border: 'none',
                                    color: 'var(--text-primary)', cursor: 'pointer', borderBottom: '1px solid var(--border)',
                                    textAlign: 'left'
                                }}
                                    onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-hover)'}
                                    onMouseLeave={e => e.currentTarget.style.background = 'none'}
                                >
                                    <div>
                                        <div style={{ fontWeight: 600, fontSize: 13 }}>{p.name}</div>
                                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>SKU: {p.sku || '-'} | Stock: {p.current_stock} {p.uom}</div>
                                    </div>
                                    <div style={{ textAlign: 'right' }}>
                                        <div style={{ fontWeight: 700, color: 'var(--accent-hover)' }}>{formatCurrency(p.selling_price)}</div>
                                        <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>GST {p.gst_rate}%</div>
                                    </div>
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                {/* Cart */}
                <div style={{ flex: 1, overflow: 'auto' }}>
                    {cart.length === 0 ? (
                        <div className="empty-state" style={{ paddingTop: 80 }}>
                            <Search size={48} />
                            <h3>Cart is empty</h3>
                            <p>Search for products above to add them to the bill</p>
                        </div>
                    ) : (
                        <table className="data-table">
                            <thead>
                                <tr>
                                    <th>#</th>
                                    <th>Product</th>
                                    <th style={{ width: 100 }}>Qty</th>
                                    <th style={{ width: 90 }}>Rate</th>
                                    <th style={{ width: 80 }}>Disc%</th>
                                    <th style={{ width: 60 }}>GST%</th>
                                    <th className="right" style={{ width: 100 }}>Total</th>
                                    <th style={{ width: 40 }}></th>
                                </tr>
                            </thead>
                            <tbody>
                                {cart.map((item, idx) => (
                                    <tr key={idx}>
                                        <td style={{ color: 'var(--text-muted)', fontSize: 12 }}>{idx + 1}</td>
                                        <td>
                                            <div style={{ fontWeight: 600, fontSize: 13 }}>{item.productName}</div>
                                            <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{item.uom} | HSN: {item.hsnCode || '-'}</div>
                                        </td>
                                        <td>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                                                <button className="btn btn-ghost btn-icon btn-sm" onClick={() => updateQty(idx, item.qty - 1)}><Minus size={12} /></button>
                                                <input type="number" className="input" value={item.qty} min="0.01" step="0.01"
                                                    onChange={e => updateQty(idx, parseFloat(e.target.value) || 0)}
                                                    style={{ width: 56, textAlign: 'center', padding: '4px 6px', fontSize: 13 }} />
                                                <button className="btn btn-ghost btn-icon btn-sm" onClick={() => updateQty(idx, item.qty + 1)}><Plus size={12} /></button>
                                            </div>
                                        </td>
                                        <td><input type="number" className="input" value={item.rate} onChange={e => setCart(prev => prev.map((it, i) => i !== idx ? it : { ...it, ...calculateLineItem(it.qty, parseFloat(e.target.value) || 0, it.discountPct, it.gstRate) }))} style={{ width: 80, padding: '4px 8px', fontSize: 13 }} /></td>
                                        <td><input type="number" className="input" value={item.discountPct} min="0" max="100" onChange={e => updateDiscount(idx, e.target.value)} style={{ width: 60, padding: '4px 8px', fontSize: 13 }} /></td>
                                        <td style={{ color: 'var(--text-muted)', fontSize: 12 }}>{item.gstRate}%</td>
                                        <td className="right currency">{formatCurrency(item.lineTotal)}</td>
                                        <td><button className="btn btn-ghost btn-icon btn-sm" onClick={() => removeItem(idx)} style={{ color: 'var(--danger)' }}><Trash2 size={14} /></button></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>

            {/* Right: Customer + Totals + Actions */}
            <div style={{ width: 300, display: 'flex', flexDirection: 'column', background: 'var(--bg-surface)' }}>
                {/* Customer */}
                <div style={{ padding: 16, borderBottom: '1px solid var(--border)' }}>
                    <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                        <User size={14} /> Customer
                    </div>
                    {customer ? (
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'var(--accent-light)', borderRadius: 8, padding: '8px 12px' }}>
                            <div>
                                <div style={{ fontWeight: 600, fontSize: 13 }}>{customer.name}</div>
                                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{customer.mobile}</div>
                            </div>
                            <button className="btn btn-ghost btn-icon btn-sm" onClick={() => setCustomer(null)}><X size={14} /></button>
                        </div>
                    ) : (
                        <div style={{ position: 'relative' }}>
                            <input className="input" placeholder="Search customer..." value={customerSearch} onChange={e => setCustomerSearch(e.target.value)} />
                            {customerResults.length > 0 && (
                                <div style={{ position: 'absolute', left: 0, right: 0, zIndex: 20, background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 8, overflow: 'hidden', boxShadow: 'var(--shadow)' }}>
                                    {customerResults.slice(0, 5).map(c => (
                                        <button key={c.id} onClick={() => { setCustomer(c); setCustomerSearch(''); setCustomerResults([]) }}
                                            style={{ display: 'block', width: '100%', padding: '8px 12px', background: 'none', border: 'none', color: 'var(--text-primary)', cursor: 'pointer', textAlign: 'left', fontSize: 13 }}
                                            onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-hover)'}
                                            onMouseLeave={e => e.currentTarget.style.background = 'none'}
                                        >
                                            <div style={{ fontWeight: 600 }}>{c.name}</div>
                                            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{c.mobile}</div>
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}
                </div>

                {/* Totals */}
                <div style={{ flex: 1, padding: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 4 }}>Bill Summary</div>
                    {[
                        ['Subtotal', formatCurrency(totals.subtotal)],
                        ['Discount', formatCurrency(totals.discountAmount)],
                        ['Taxable Value', formatCurrency(totals.taxableValue)],
                        ['CGST', formatCurrency(totals.cgst)],
                        ['SGST', formatCurrency(totals.sgst)],
                        totals.igst > 0 && ['IGST', formatCurrency(totals.igst)],
                        ['Round Off', formatCurrency(totals.roundOff)],
                    ].filter(Boolean).map(([label, val]) => (
                        <div key={label} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: 'var(--text-secondary)' }}>
                            <span>{label}</span><span>{val}</span>
                        </div>
                    ))}
                    <hr className="divider" />
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 18, fontWeight: 800 }}>
                        <span>Total</span>
                        <span style={{ color: 'var(--accent-hover)' }}>{formatCurrency(totals.total)}</span>
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                        {cart.length} item(s) | GST: {formatCurrency(totals.cgst + totals.sgst + totals.igst)}
                    </div>
                </div>

                {/* Actions */}
                <div style={{ padding: 16, borderTop: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {lastInvoice && (
                        <button className="btn btn-secondary" onClick={() => window.print()}>
                            <Printer size={16} /> Print Last Bill
                        </button>
                    )}
                    <button className="btn btn-secondary" onClick={() => { setCart([]); setCustomer(null) }}>
                        Clear Bill
                    </button>
                    <button
                        className="btn btn-primary btn-lg"
                        disabled={cart.length === 0 || saving}
                        onClick={() => setShowPayment(true)}
                        style={{ justifyContent: 'center' }}
                    >
                        {saving ? <span className="spinner" style={{ width: 18, height: 18 }} /> : <CreditCard size={18} />}
                        {saving ? 'Saving...' : 'Proceed to Payment'}
                    </button>
                </div>
            </div>

            {showPayment && (
                <PaymentModal
                    totals={totals}
                    onConfirm={handlePayment}
                    onClose={() => setShowPayment(false)}
                />
            )}
        </div>
    )
}
