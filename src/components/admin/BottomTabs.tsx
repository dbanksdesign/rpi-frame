import { NavLink } from 'react-router-dom';
import { Icon } from '@var-ui/react';
import { tab as tabStyle, tabBar, tabList } from './admin.styles';
import { PAGES } from './pages';

/**
 * Phone tab bar: one link per admin page, icon stacked over its label like a native tab bar.
 * NavLink marks the current page with aria-current="page". Hidden on desktop, where the
 * header carries the same links.
 */
export function BottomTabs() {
  return (
    <nav className={tabBar} aria-label="Pages">
      <div className={tabList}>
        {PAGES.map((p) => (
          <NavLink key={p.path} to={`/manage/${p.path}`} className={tabStyle}>
            <Icon size="lg">{p.icon}</Icon>
            {p.label}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
