import React from 'react'
import { Outlet, NavLink, useNavigate } from 'react-router-dom'
import useAuthStore from '../../store/auth.store'
import {
    LayoutDashboard, ShoppingCart, Package, Users, Truck,
    Warehouse, ShoppingBag, BarChart2, Settings, LogOut,
    Zap
} from 'lucide-react'

const navGroups = [
    {
        label: 'Main',
        items: [
            { to: '/', label: 'Dashboard', icon: LayoutDashboard, exact: true },
            { to: '/pos', label: 'New Bill / POS', icon: ShoppingCart },
        ]
    },
    {
        label: 'Inventory',
        items: [
            { to: '/products', label: 'Products', icon: Package },
            { to: '/inventory', label: 'Inventory', icon: Warehouse },
            { to: '/purchases', label: 'Purchases', icon: ShoppingBag },
        ]
    },
    {
        label: 'People',
        items: [
            { to: '/customers', label: 'Customers', icon: Users },
            { to: '/suppliers', label: 'Suppliers', icon: Truck },
        ]
    },
    {
        label: 'Analytics',
        items: [
            { to: '/reports', label: 'Reports', icon: BarChart2 },
        ]
    },
]

export default function Layout() {
    const user = useAuthStore((s) => s.user)
    const logout = useAuthStore((s) => s.logout)
    const navigate = useNavigate()

    const handleLogout = async () => {
        await window.electronAPI.auth.logout()
        logout()
        navigate('/login')
    }

    return (
        <div className="app-layout">
            {/* Sidebar */}
            <aside className="sidebar">
                <div className="sidebar-logo">
                    <div className="sidebar-logo-icon"><Zap size={18} /></div>
                    <div>
                        <div className="sidebar-logo-text">BillPro</div>
                        <div className="sidebar-logo-sub">GST Billing System</div>
                    </div>
                </div>

                <nav className="sidebar-nav">
                    {navGroups.map(group => (
                        <React.Fragment key={group.label}>
                            <div className="nav-section-label">{group.label}</div>
                            {group.items.map(item => (
                                <NavLink
                                    key={item.to}
                                    to={item.to}
                                    end={item.exact}
                                    className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
                                >
                                    <item.icon size={16} />
                                    {item.label}
                                </NavLink>
                            ))}
                        </React.Fragment>
                    ))}
                </nav>

                <div className="sidebar-footer">
                    <NavLink to="/settings" className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}>
                        <Settings size={16} /> Settings
                    </NavLink>
                    <button className="nav-item" onClick={handleLogout}>
                        <LogOut size={16} /> Logout
                    </button>
                    <div style={{ padding: '8px 12px', marginTop: 4 }}>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Logged in as</div>
                        <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginTop: 2 }}>
                            {user?.fullName}
                        </div>
                        <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{user?.roleName}</div>
                    </div>
                </div>
            </aside>

            {/* Main Content */}
            <main className="main-content">
                <Outlet />
            </main>
        </div>
    )
}
