import { NavLink, Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { OWNER_ACTIONS } from './ownerActions';
import './OwnerLayout.css';

export default function OwnerLayout() {
  const { t } = useTranslation('owner');

  return (
    <div className="owner-layout">
      <nav className="owner-sidebar" aria-label={t('SidebarLabel')}>
        <ul>
          {OWNER_ACTIONS.map(action => (
            <li key={action.to}>
              <NavLink to={action.to} end={'end' in action}>
                {t(action.key)}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <div className="owner-content">
        <Outlet />
      </div>
    </div>
  );
}