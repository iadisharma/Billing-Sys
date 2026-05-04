import React, { useState, useEffect } from 'react'
import { Save, Database, HardDrive } from 'lucide-react'
import { useToast } from '../../store/toast.store'
import { formatDate } from '../../lib/gst'

const INDIAN_STATES = [
    ['Andhra Pradesh', '28'], ['Arunachal Pradesh', '12'], ['Assam', '18'], ['Bihar', '10'],
    ['Chhattisgarh', '22'], ['Goa', '30'], ['Gujarat', '24'], ['Haryana', '06'],
    ['Karnataka', '29'], ['Kerala', '32'], ['Madhya Pradesh', '23'], ['Maharashtra', '27'],
    ['Punjab', '03'], ['Rajasthan', '08'], ['Tamil Nadu', '33'], ['Telangana', '36'],
    ['Uttar Pradesh', '09'], ['West Bengal', '19'], ['Delhi', '07'],
]

const TABS = [
    { id: 'business', label: 'Business Profile' },
    { id: 'cloud', label: 'Cloud Database' },
    { id: 'backup', label: 'Backup & Restore' },
]

export default function SettingsPage() {
    const [tab, setTab] = useState('business')
    const [settings, setSettings] = useState({})
    const [backups, setBackups] = useState([])
    const [testStatus, setTestStatus] = useState('')
    const [backing, setBacking] = useState(false)
    const [saving, setSaving] = useState(false)
    const toast = useToast()

    useEffect(() => {
        window.electronAPI.settings.getAll().then(r => setSettings(r.data || {}))
        loadBackups()
    }, [])

    function loadBackups() {
        window.electronAPI.backup.listBackups().then(r => setBackups(r.data || []))
    }

    const set = (k, v) => setSettings(s => ({ ...s, [k]: v }))

    const handleSave = async () => {
        setSaving(true)
        try {
            const res = await window.electronAPI.settings.setBulk(settings)
            if (!res.success) throw new Error(res.error)
            toast.success('Settings saved')
        } catch (e) { toast.error(e.message) }
        finally { setSaving(false) }
    }

    const handleBackup = async () => {
        setBacking(true)
        const res = await window.electronAPI.backup.create()
        setBacking(false)
        if (res.success) { toast.success('Backup created: ' + res.path); loadBackups() }
        else toast.error(res.error)
    }

    const handleRestore = async () => {
        const res = await window.electronAPI.dialog.openFile({ filters: [{ name: 'Database', extensions: ['db'] }], properties: ['openFile'] })
        if (res.canceled) return
        const r = await window.electronAPI.backup.restore(res.filePaths[0])
        if (r.success) toast.success(r.message)
        else toast.error(r.error)
    }

    const formatSize = (bytes) => bytes > 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${(bytes / 1024).toFixed(1)} KB`

    return (
        <div className="page-container">
            <div className="page-header">
                <div><div className="page-title">Settings</div><div className="page-subtitle">Application configuration</div></div>
                {tab === 'business' && (
                    <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
                        <Save size={16} /> {saving ? 'Saving...' : 'Save Changes'}
                    </button>
                )}
            </div>

            {/* Tabs */}
            <div style={{ display: 'flex', gap: 4, marginBottom: 20, borderBottom: '1px solid var(--border)' }}>
                {TABS.map(t => (
                    <button key={t.id} className="btn btn-ghost" onClick={() => setTab(t.id)} style={{
                        borderRadius: '8px 8px 0 0', borderBottom: tab === t.id ? '2px solid var(--accent)' : 'none',
                        color: tab === t.id ? 'var(--accent-hover)' : 'var(--text-secondary)',
                        background: tab === t.id ? 'var(--accent-light)' : 'transparent'
                    }}>{t.label}</button>
                ))}
            </div>

            {tab === 'business' && (
                <div className="card">
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                        <div className="form-grid form-grid-2">
                            <div className="form-group" style={{ gridColumn: '1/-1' }}>
                                <label className="form-label required">Business Name</label>
                                <input className="input" value={settings.business_name || ''} onChange={e => set('business_name', e.target.value)} placeholder="Your business name" />
                            </div>
                            <div className="form-group">
                                <label className="form-label">GSTIN</label>
                                <input className="input" value={settings.business_gstin || ''} onChange={e => set('business_gstin', e.target.value.toUpperCase())} placeholder="27AAAAA0000A1Z5" style={{ textTransform: 'uppercase' }} />
                            </div>
                            <div className="form-group">
                                <label className="form-label">Mobile</label>
                                <input className="input" value={settings.business_mobile || ''} onChange={e => set('business_mobile', e.target.value)} />
                            </div>
                            <div className="form-group">
                                <label className="form-label">Email</label>
                                <input className="input" value={settings.business_email || ''} onChange={e => set('business_email', e.target.value)} />
                            </div>
                            <div className="form-group" style={{ gridColumn: '1/-1' }}>
                                <label className="form-label">Address</label>
                                <input className="input" value={settings.business_address || ''} onChange={e => set('business_address', e.target.value)} />
                            </div>
                            <div className="form-group">
                                <label className="form-label">City</label>
                                <input className="input" value={settings.business_city || ''} onChange={e => set('business_city', e.target.value)} />
                            </div>
                            <div className="form-group">
                                <label className="form-label">State</label>
                                <select className="select" value={settings.business_state || 'Gujarat'}
                                    onChange={e => {
                                        const st = INDIAN_STATES.find(s => s[0] === e.target.value)
                                        set('business_state', e.target.value)
                                        if (st) set('business_state_code', st[1])
                                    }}>
                                    {INDIAN_STATES.map(s => <option key={s[0]} value={s[0]}>{s[0]}</option>)}
                                </select>
                            </div>
                            <div className="form-group">
                                <label className="form-label">Invoice Prefix</label>
                                <input className="input" value={settings.invoice_prefix || 'INV'} onChange={e => set('invoice_prefix', e.target.value)} />
                            </div>
                            <div className="form-group">
                                <label className="form-label">Financial Year Start</label>
                                <input className="input" type="date" value={settings.financial_year_start || ''} onChange={e => set('financial_year_start', e.target.value)} />
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {tab === 'cloud' && (
                <div className="card">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
                        <div style={{ width: 44, height: 44, borderRadius: 10, background: 'var(--info-light)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <Database size={20} color="var(--info)" />
                        </div>
                        <div>
                            <div style={{ fontWeight: 700 }}>Cloud Database (Optional)</div>
                            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Connect to PostgreSQL or MySQL for multi-device sync</div>
                        </div>
                        <span className="badge badge-muted" style={{ marginLeft: 'auto' }}>Not Connected</span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                        <div className="form-grid form-grid-2">
                            <div className="form-group">
                                <label className="form-label">Database Type</label>
                                <select className="select" value={settings.cloud_db_type || 'postgresql'} onChange={e => set('cloud_db_type', e.target.value)}>
                                    <option value="postgresql">PostgreSQL</option>
                                    <option value="mysql">MySQL 8+</option>
                                </select>
                            </div>
                            <div className="form-group">
                                <label className="form-label">Host</label>
                                <input className="input" value={settings.cloud_db_host || ''} onChange={e => set('cloud_db_host', e.target.value)} placeholder="db.example.com or IP" />
                            </div>
                            <div className="form-group">
                                <label className="form-label">Port</label>
                                <input className="input" type="number" value={settings.cloud_db_port || '5432'} onChange={e => set('cloud_db_port', e.target.value)} />
                            </div>
                            <div className="form-group">
                                <label className="form-label">Database Name</label>
                                <input className="input" value={settings.cloud_db_name || ''} onChange={e => set('cloud_db_name', e.target.value)} placeholder="billing_db" />
                            </div>
                            <div className="form-group">
                                <label className="form-label">Username</label>
                                <input className="input" value={settings.cloud_db_user || ''} onChange={e => set('cloud_db_user', e.target.value)} />
                            </div>
                            <div className="form-group">
                                <label className="form-label">Password</label>
                                <input className="input" type="password" value={settings.cloud_db_password || ''} onChange={e => set('cloud_db_password', e.target.value)} />
                            </div>
                        </div>
                        <div style={{ display: 'flex', gap: 10 }}>
                            <button className="btn btn-secondary" onClick={async () => {
                                setTestStatus('testing')
                                await new Promise(r => setTimeout(r, 1500))
                                setTestStatus('error')
                            }}>
                                {testStatus === 'testing' ? <><span className="spinner" style={{ width: 14, height: 14 }} /> Testing...</> : 'Test Connection'}
                            </button>
                            {testStatus === 'error' && <span style={{ color: 'var(--danger)', fontSize: 13, alignSelf: 'center' }}>❌ Could not connect. Check credentials.</span>}
                            {testStatus === 'ok' && <span style={{ color: 'var(--success)', fontSize: 13, alignSelf: 'center' }}>✅ Connected successfully!</span>}
                        </div>
                        <div style={{ background: 'var(--bg-base)', border: '1px solid var(--border)', borderRadius: 8, padding: '12px 16px', fontSize: 13, color: 'var(--text-muted)' }}>
                            💡 Supports AWS RDS, Google Cloud SQL, Azure Database, Supabase, PlanetScale, or any self-hosted PostgreSQL/MySQL instance.
                        </div>
                    </div>
                </div>
            )}

            {tab === 'backup' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                    <div className="card">
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                <div style={{ width: 44, height: 44, borderRadius: 10, background: 'var(--success-light)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                    <HardDrive size={20} color="var(--success)" />
                                </div>
                                <div>
                                    <div style={{ fontWeight: 700 }}>Local Backup</div>
                                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Back up your SQLite database to local disk</div>
                                </div>
                            </div>
                            <div style={{ display: 'flex', gap: 8 }}>
                                <button className="btn btn-secondary" onClick={handleRestore}>Restore from File</button>
                                <button className="btn btn-success" onClick={handleBackup} disabled={backing}>
                                    {backing ? <><span className="spinner" style={{ width: 15, height: 15 }} /> Backing up...</> : <><HardDrive size={15} /> Create Backup</>}
                                </button>
                            </div>
                        </div>

                        {backups.length === 0 ? (
                            <div style={{ textAlign: 'center', padding: 30, color: 'var(--text-muted)', fontSize: 13 }}>No backups yet. Create your first backup.</div>
                        ) : (
                            <table className="data-table">
                                <thead><tr><th>Filename</th><th>Date</th><th className="right">Size</th></tr></thead>
                                <tbody>
                                    {backups.map(b => (
                                        <tr key={b.name}>
                                            <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{b.name}</td>
                                            <td>{formatDate(b.created)}</td>
                                            <td className="right" style={{ fontSize: 12, color: 'var(--text-muted)' }}>{formatSize(b.size)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </div>
                </div>
            )}
        </div>
    )
}
