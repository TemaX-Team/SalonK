import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { OWNER_ACTIONS } from './ownerActions';

import './OwnerLayout.css';

export default function OwnerLayout() {
    const { t } = useTranslation('owner');

    const [menuOpen, setMenuOpen] = useState(false);

    return (
        <div className="owner-layout">
            <aside className="owner-sidebar">
                <button
                    type="button"
                    className="owner-sidebar-toggle"
                    aria-expanded={menuOpen}
                    aria-controls="owner-sidebar-nav"
                    onClick={() =>
                        setMenuOpen(previous => !previous)
                    }
                >
                    <span aria-hidden="true">☰</span>
                    {t('SidebarLabel')}
                </button>

                <nav
                    id="owner-sidebar-nav"
                    className={menuOpen ? 'is-open' : undefined}
                    aria-label={t('SidebarLabel')}
                >
                    <ul>
                        {OWNER_ACTIONS.map(action => (
                            <li key={action.to}>
                                <NavLink
                                    to={action.to}
                                    end={'end' in action}
                                    onClick={() => setMenuOpen(false)}
                                >
                                    {t(action.key)}
                                </NavLink>
                            </li>
                        ))}
                    </ul>
                </nav>
            </aside>

            <div className="owner-content">
                <Outlet />
            </div>
        </div>
    );
}