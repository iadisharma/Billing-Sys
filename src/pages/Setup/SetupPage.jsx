import React, { useState } from 'react'
import { Zap, Building2, Calendar, User, Printer, CheckCircle, ChevronRight, ChevronLeft } from 'lucide-react'
import { useToast } from '../../store/toast.store'
import { useNavigate } from 'react-router-dom'

const INDIAN_STATES = [
    ['Andhra Pradesh', '28'], ['Arunachal Pradesh', '12'], ['Assam', '18'], ['Bihar', '10'],
    ['Chhattisgarh', '22'], ['Goa', '30'], ['Gujarat', '24'], ['Haryana', '06'],
    ['Himachal Pradesh', '02'], ['Jharkhand', '20'], ['Karnataka', '29'], ['Kerala', '32'],
    ['Madhya Pradesh', '23'], ['Maharashtra', '27'], ['Manipur', '14'], ['Meghalaya', '17'],
    ['Mizoram', '15'], ['Nagaland', '13'], ['Odisha', '21'], ['Punjab', '03'],
    ['Rajasthan', '08'], ['Sikkim', '11'], ['Tamil Nadu', '33'], ['Telangana', '36'],
    ['Tripura', '16'], ['Uttar Pradesh', '09'], ['Uttarakhand', '05'], ['West Bengal', '19'],
    ['Delhi', '07'], ['Jammu and Kashmir', '01'], ['Ladakh', '38'],
    ['Chandigarh', '04'], ['Puducherry', '34'],
]

const steps = [
    { id: 1, label: 'Business Info', icon: Building2 },
    { id: 2, label: 'Financial Year', icon: Calendar },
    { id: 3, label: 'Admin Password', icon: User },
    { id: 4, label: 'Printer Setup', icon: Printer },
    { id: 5, label: 'Done', icon: CheckCircle },
]

export default function SetupPage({ onComplete }) {
    const [step, setStep] = useState(1)
    const [loading, setLoading] = useState(false)
    const toast = useToast()
    const navigate = useNavigate()

    const [business, setBusiness] = useState({
        business_name: '', business_address: '', business_city: '',
        business_state: 'Gujarat', business_state_code: '24',
        business_gstin: '', business_mobile: '', business_email: ''
    })
    const [fy, setFy] = useState({ financial_year_start: '2025-04-01' })
    const [admin, setAdmin] = useState({ password: '', confirm: '' })
    const [printer, setPrinter] = useState({ printer_type: 'thermal', printer_width: '80', invoice_prefix: 'INV' })

    const handleStateChange = (e, field, codeField) => {
        const selected = INDIAN_STATES.find(s => s[0] === e.target.value)
        setBusiness(b => ({ ...b, [field]: e.target.value, [codeField]: selected ? selected[1] : '' }))
    }

    const handleFinish = async () => {
        setLoading(true)
        try {
            if (admin.password !== admin.confirm) {
                toast.error('Passwords do not match')
                setStep(3)
                return
            }

            const allSettings = {
                ...business, ...fy, ...printer, setup_complete: '1',
                seller_state: business.business_state,
                seller_state_code: business.business_state_code,
            }
            await window.electronAPI.settings.setBulk(allSettings)

            if (admin.password) {
                const users = await window.electronAPI.auth.getUsers()
                const adminUser = users.data?.find(u => u.username === 'admin')
                if (adminUser) {
                    await window.electronAPI.auth.changePassword({ userId: adminUser.id, newPassword: admin.password })
                }
            }

            toast.success('Setup complete! Welcome to BillPro.')
            onComplete()
            navigate('/login')
        } catch (e) {
            toast.error('Setup failed: ' + e.message)
        } finally {
            setLoading(false)
        }
    }

    return (
        <div style={{
            height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 50%, #0f172a 100%)'
        }}>
            <div style={{
                background: 'var(--bg-surface)', border: '1px solid var(--border)',
                borderRadius: 'var(--radius-xl)', width: 620,
                boxShadow: '0 25px 60px rgba(0,0,0,0.5)', overflow: 'hidden'
            }}>
                {/* Header */}
                <div style={{
                    background: 'linear-gradient(135deg, #4f46e5, #7c3aed)',
                    padding: '28px 36px'
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
                        <div style={{ width: 44, height: 44, borderRadius: 12, background: 'rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <Zap size={22} color="white" />
                        </div>
                        <div>
                            <div style={{ fontSize: 20, fontWeight: 800, color: 'white' }}>BillPro Setup</div>
                            <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.7)' }}>Configure your billing system</div>
                        </div>
                    </div>
                    {/* Steps */}
                    <div style={{ display: 'flex', gap: 8 }}>
                        {steps.map(s => (
                            <div key={s.id} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                                <div style={{
                                    width: 32, height: 32, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    background: step >= s.id ? 'white' : 'rgba(255,255,255,0.2)',
                                    color: step >= s.id ? '#4f46e5' : 'rgba(255,255,255,0.6)',
                                    fontSize: 11, fontWeight: 700, transition: 'all 0.2s'
                                }}>
                                    {step > s.id ? <CheckCircle size={16} /> : s.id}
                                </div>
                                <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.7)', textAlign: 'center' }}>{s.label}</div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Body */}
                <div style={{ padding: '32px 36px' }}>
                    {step === 1 && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                            <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 4 }}>Business Information</h2>
                            <div className="form-grid form-grid-2">
                                <div className="form-group">
                                    <label className="form-label required">Business Name</label>
                                    <input className="input" value={business.business_name} onChange={e => setBusiness(b => ({ ...b, business_name: e.target.value }))} placeholder="Enter business name" />
                                </div>
                                <div className="form-group">
                                    <label className="form-label">GSTIN</label>
                                    <input className="input" value={business.business_gstin} onChange={e => setBusiness(b => ({ ...b, business_gstin: e.target.value.toUpperCase() }))} placeholder="27AAAAA0000A1Z5" style={{ textTransform: 'uppercase' }} />
                                </div>
                            </div>
                            <div className="form-group">
                                <label className="form-label">Business Address</label>
                                <input className="input" value={business.business_address} onChange={e => setBusiness(b => ({ ...b, business_address: e.target.value }))} placeholder="Shop / Building name, Street" />
                            </div>
                            <div className="form-grid form-grid-3">
                                <div className="form-group">
                                    <label className="form-label">City</label>
                                    <input className="input" value={business.business_city} onChange={e => setBusiness(b => ({ ...b, business_city: e.target.value }))} placeholder="City" />
                                </div>
                                <div className="form-group">
                                    <label className="form-label">State</label>
                                    <select className="select" value={business.business_state} onChange={e => handleStateChange(e, 'business_state', 'business_state_code')}>
                                        {INDIAN_STATES.map(s => <option key={s[0]} value={s[0]}>{s[0]}</option>)}
                                    </select>
                                </div>
                                <div className="form-group">
                                    <label className="form-label">State Code</label>
                                    <input className="input" value={business.business_state_code} readOnly style={{ opacity: 0.7 }} />
                                </div>
                            </div>
                            <div className="form-grid form-grid-2">
                                <div className="form-group">
                                    <label className="form-label">Mobile</label>
                                    <input className="input" value={business.business_mobile} onChange={e => setBusiness(b => ({ ...b, business_mobile: e.target.value }))} placeholder="9876543210" />
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Email</label>
                                    <input className="input" value={business.business_email} onChange={e => setBusiness(b => ({ ...b, business_email: e.target.value }))} placeholder="shop@example.com" />
                                </div>
                            </div>
                        </div>
                    )}

                    {step === 2 && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                            <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 4 }}>Financial Year & Invoice</h2>
                            <div className="form-grid form-grid-2">
                                <div className="form-group">
                                    <label className="form-label">Financial Year Start</label>
                                    <input className="input" type="date" value={fy.financial_year_start} onChange={e => setFy(f => ({ ...f, financial_year_start: e.target.value }))} />
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Invoice Prefix</label>
                                    <input className="input" value={printer.invoice_prefix} onChange={e => setPrinter(p => ({ ...p, invoice_prefix: e.target.value }))} placeholder="INV" />
                                </div>
                            </div>
                            <div style={{ background: 'var(--accent-light)', border: '1px solid var(--accent-border)', borderRadius: 8, padding: '12px 16px', fontSize: 13, color: 'var(--text-secondary)' }}>
                                📋 Invoice numbers will be generated as: <strong style={{ color: 'var(--accent-hover)' }}>{printer.invoice_prefix}/2526/00001</strong>
                            </div>
                        </div>
                    )}

                    {step === 3 && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                            <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 4 }}>Set Admin Password</h2>
                            <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>Change the default admin password for security.</p>
                            <div className="form-group">
                                <label className="form-label required">New Password</label>
                                <input className="input" type="password" value={admin.password} onChange={e => setAdmin(a => ({ ...a, password: e.target.value }))} placeholder="Min 6 characters" />
                            </div>
                            <div className="form-group">
                                <label className="form-label required">Confirm Password</label>
                                <input className="input" type="password" value={admin.confirm} onChange={e => setAdmin(a => ({ ...a, confirm: e.target.value }))} placeholder="Re-enter password" />
                            </div>
                            {admin.password && admin.confirm && admin.password !== admin.confirm && (
                                <div style={{ color: 'var(--danger)', fontSize: 13 }}>Passwords do not match</div>
                            )}
                        </div>
                    )}

                    {step === 4 && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                            <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 4 }}>Printer Configuration</h2>
                            <div className="form-grid form-grid-2">
                                <div className="form-group">
                                    <label className="form-label">Printer Type</label>
                                    <select className="select" value={printer.printer_type} onChange={e => setPrinter(p => ({ ...p, printer_type: e.target.value }))}>
                                        <option value="thermal">Thermal Printer (ESC/POS)</option>
                                        <option value="a4">A4 Laser / Inkjet</option>
                                        <option value="both">Both</option>
                                    </select>
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Thermal Width</label>
                                    <select className="select" value={printer.printer_width} onChange={e => setPrinter(p => ({ ...p, printer_width: e.target.value }))}>
                                        <option value="58">58mm</option>
                                        <option value="80">80mm</option>
                                    </select>
                                </div>
                            </div>
                            <div style={{ background: 'var(--bg-base)', border: '1px solid var(--border)', borderRadius: 8, padding: '12px 16px', fontSize: 13, color: 'var(--text-muted)' }}>
                                💡 You can change printer settings later from Settings → Printers
                            </div>
                        </div>
                    )}

                    {step === 5 && (
                        <div style={{ textAlign: 'center', padding: '20px 0' }}>
                            <div style={{
                                width: 80, height: 80, borderRadius: '50%', background: 'var(--success-light)',
                                display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px'
                            }}>
                                <CheckCircle size={40} color="var(--success)" />
                            </div>
                            <h2 style={{ fontSize: 22, fontWeight: 800, marginBottom: 8 }}>Setup Complete!</h2>
                            <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginBottom: 8 }}>
                                Your billing system is ready. Click <strong>Finish</strong> to start using BillPro.
                            </p>
                            <p style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                                Login with username: <strong>admin</strong> and your new password.
                            </p>
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div style={{ padding: '20px 36px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between' }}>
                    <button className="btn btn-secondary" onClick={() => setStep(s => s - 1)} disabled={step === 1}>
                        <ChevronLeft size={16} /> Back
                    </button>
                    {step < 5 ? (
                        <button className="btn btn-primary" onClick={() => setStep(s => s + 1)} disabled={step === 1 && !business.business_name}>
                            Next <ChevronRight size={16} />
                        </button>
                    ) : (
                        <button className="btn btn-success" onClick={handleFinish} disabled={loading}>
                            {loading ? <><span className="spinner" style={{ width: 16, height: 16 }} /> Saving...</> : <><CheckCircle size={16} /> Finish</>}
                        </button>
                    )}
                </div>
            </div>
        </div>
    )
}
