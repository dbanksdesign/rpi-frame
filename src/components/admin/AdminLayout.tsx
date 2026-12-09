import { Suspense, useLayoutEffect } from 'react';
import { NavLink, Navigate, Outlet, useLocation } from 'react-router-dom';
import { Icon, Spinner } from '@var-ui/react';
import { frameGlyph } from '../../icons';
import { header, page } from './admin.styles';
import { BottomTabs } from './BottomTabs';
import { ConnectionBanner } from './ConnectionBanner';
import { legacyHashTarget, PAGES } from './pages';
import { ThemeButton } from './ThemeButton';

function AdminHeader() {
  return (
    <header className={header.root}>
      <div className={header.inner}>
        <div className={header.brand}>
          <span className={header.mark} aria-hidden="true">
            <Icon size="md">{frameGlyph}</Icon>
          </span>
          <h1 className={header.title}>Slate Frame</h1>
        </div>
        <nav className={header.nav} aria-label="Pages">
          {PAGES.map((p) => (
            <NavLink key={p.path} to={`/manage/${p.path}`} className={header.link}>
              <Icon>{p.icon}</Icon>
              {p.label}
            </NavLink>
          ))}
        </nav>
        <div className={header.actions}>
          <ThemeButton />
        </div>
      </div>
    </header>
  );
}

export function AdminLoading() {
  return (
    <div className={page.loading}>
      <Spinner label="Loading" />
    </div>
  );
}

/** `/manage` on its own: Photos, unless an old one-page bookmark asked for another tab. */
export function ManageIndex() {
  const { hash } = useLocation();
  return <Navigate to={`/manage/${legacyHashTarget(hash) ?? PAGES[0].path}`} replace />;
}

/** Header, connection notice and phone tab bar around whichever admin page is open. */
export function AdminLayout() {
  // BrowserRouter keeps the window's scroll offset across routes; each page should open at its top.
  const { pathname } = useLocation();
  useLayoutEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname]);

  return (
    <>
      <AdminHeader />
      <main className={page.root} id="main">
        <ConnectionBanner />
        <Suspense fallback={<AdminLoading />}>
          <Outlet />
        </Suspense>
      </main>
      <BottomTabs />
    </>
  );
}
