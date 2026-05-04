import React, { useState, useEffect } from 'react'
import { Plus, Edit2, Search, Users, X } from 'lucide-react'
import { useToast } from '../../store/toast.store'
import { formatCurrency } from '../../lib/gst'

const INDIAN_STATES = [
    'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat',
    'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh',
    'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab',
    'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh',
    'Uttarakhand', 'West Bengal', 'Delhi', 'Jammu and Kashmir', 'Ladakh'
]

const empty = { id: null, name: '', mobile: '', email: '', address: '', city: '', state: 'Gujarat', stateCode: '24', gstin: '', creditLimit: 0 }

function CustomerModal({ customer, onSave, onClose }) {
    const [form, setForm] = useState(customer || empty)
    const [saving, setSaving] = useState(false)
    const toast = useToast()
    const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

    const handleSave = async () => {
        if (!form.name) { toast.error('Name is required'); return }
        setSaving(true)
        try {
            const res = form.id
                ? await window.electronAPI.customers.update(form)
                : await window.electronAPI.customers.create(form)
            if (!res.success) throw new Error(res.error)
            toast.success(form.id ? 'Customer updated' : 'Customer added')
            onSave()
        } catch (e) { toast.error(e.message) }
        finally { setSaving(false) }
    }

    return (
        <div className="modal-overlay">
            <div className="modal modal-md">
                <div className="modal-header">
                    <h3 className="modal-title">{form.id ? 'Edit Customer' : 'Add Customer'}</h3>
                    <button className="btn btn-ghost btn-icon" onClick={onClose}><X size={18} /></button>
                </div>
                <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    <div className="form-grid form-grid-2">
                        <div className="form-group" style={{ gridColumn: '1/-1' }}>
                            <label className="form-label required">Customer Name</label>
                            <input className="input" value={form.name} onChange={e => set('name', e.target.value)} autoFocus />
                        </div>
                        <div className="form-group">
                            <label className="form-label">Mobile</label>
                            <input className="input" value={form.mobile} onChange={e => set('mobile', e.target.value)} placeholder="9876543210" />
                        </div>
                        <div className="form-group">
                            <label className="form-label">Email</label>
                            <input className="input" value={form.email} onChange={e => set('email', e.target.value)} placeholder="customer@email.com" />
                        </div>
                        <div className="form-group" style={{ gridColumn: '1/-1' }}>
                            <label className="form-label">Address</label>
                            <input className="input" value={form.address} onChange={e => set('address', e.target.value)} placeholder="Street address" />
                        </div>
                        <div className="form-group">
                            <label className="form-label">City</label>
                            <input className="input" value={form.city} onChange={e => set('city', e.target.value)} />
                        </div>
                        <div className="form-group">
                            <label className="form-label">State</label>
                            <select className="select" value={form.state} onChange={e => set('state', e.target.value)}>
                                {INDIAN_STATES.map(s => <option key={s}>{s}</option>)}
                            </select>
                        </div>
                        <div className="form-group">
                            <label className="form-label">GSTIN (B2B)</label>
                            <input className="input" value={form.gstin} onChange={e => set('gstin', e.target.value.toUpperCase())} placeholder="27AAAAA0000A1Z5" style={{ textTransform: 'uppercase' }} />
                        </div>
                        <div className="form-group">
                            <label className="form-label">Credit Limit (₹)</label>
                            <input className="input" type="number" value={form.creditLimit} onChange={e => set('creditLimit', parseFloat(e.target.value) || 0)} />
                        </div>
                    </div>
                </div>
                <div className="modal-footer">
                    <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
                    <button className="btn btn-primary" onClick={handleSave} disabled={saving}>{saving ? 'Saving...' : form.id ? 'Update' : 'Add Customer'}</button>
                </div>
            </div>
        </div>
    )
}

export default function CustomersPage() {
    const [customers, setCustomers] = useState([])
    const [search, setSearch] = useState('')
    const [modal, setModal] = useState(null)
    const [loading, setLoading] = useState(true)
    const toast = useToast()

    useEffect(() => { load() }, [])

    async function load(s = search) {
        setLoading(true)
        const res = await window.electronAPI.customers.list({ search: s })
        setCustomers(res.data || [])
        setLoading(false)
    }

    return (
        <div className="page-container">
            <div className="page-header">
                <div>
                    <div className="page-title">Customers</div>
                    <div className="page-subtitle">{customers.length} customers</div>
                </div>
                <button className="btn btn-primary" onClick={() => setModal('add')}><Plus size={16} /> Add Customer</button>
            </div>

            <div className="table-wrapper">
                <div className="table-toolbar">
                    <div className="input-group" style={{ flex: 1, maxWidth: 300 }}>
                        <Search size={16} className="input-icon" />
                        <input className="input" placeholder="Search by name or mobile..." value={search} onChange={e => { setSearch(e.target.value); load(e.target.value) }} />
                    </div>
                </div>

                {loading ? <div className="loading-center"><div className="spinner" /></div>
                    : customers.length === 0 ? (
                        <div className="empty-state"><Users size={48} /><h3>No customers</h3><p>Add your first customer</p></div>
                    ) : (
                        <table className="data-table">
                            <thead>
                                <tr><th>Name</th><th>Mobile</th><th>City</th><th>GSTIN</th><th className="right">Credit Limit</th><th></th></tr>
                            </thead>
                            <tbody>
                                {customers.map(c => (
                                    <tr key={c.id}>
                                        <td><div style={{ fontWeight: 600 }}>{c.name}</div></td>
                                        <td>{c.mobile || '-'}</td>
                                        <td>{c.city || '-'}</td>
                                        <td style={{ fontSize: 12, fontFamily: 'monospace' }}>{c.gstin || '-'}</td>
                                        <td className="right currency">{c.credit_limit > 0 ? formatCurrency(c.credit_limit) : '-'}</td>
                                        <td>
                                            <button className="btn btn-ghost btn-icon btn-sm" onClick={() => setModal({
                                                ...c, creditLimit: c.credit_limit, stateCode: c.state_code
                                            })}><Edit2 size={14} /></button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
            </div>

            {modal && <CustomerModal customer={modal === 'add' ? null : modal} onSave={() => { setModal(null); load() }} onClose={() => setModal(null)} />}
        </div>
    )
}
