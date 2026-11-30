import { NavLink, useLocation } from 'react-router-dom';
import { Home, Palette, QrCode, UserRound, Moon, Sun } from 'lucide-react';
import { PassCoreLogo } from './PassCoreLogo';
import { LegalFooter } from './LegalFooter';

interface PassCoreShellProps {
  children: React.ReactNode;
  isSignedIn: boolean;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onSignOut: () => void;
}

const navigation = [
  { to: '/', label: 'Inicio', icon: Home, end: true },
  { to: '/disenador', label: 'Tarjeta', icon: Palette },
  { to: '/scanner', label: 'Escáner', icon: QrCode },
  { to: '/dashboard', label: 'Cuenta', icon: UserRound },
];

export function PassCoreShell({
  children,
  isSignedIn,
  theme,
  onToggleTheme,
  onSignOut,
}: PassCoreShellProps) {
  const { pathname } = useLocation();
  const isStandalone = pathname === '/scanner'
    || pathname.startsWith('/pase/')
    || pathname.startsWith('/negocio/');

  if (isStandalone) {
    return <div className="min-h-screen">{children}</div>;
  }

  return (
    <div className="passcore-app min-h-screen">
      <a className="skip-link" href="#main-content">
        Saltar al contenido
      </a>
      <header className="app-header">
        <div className="app-header-inner">
          <NavLink to="/" aria-label="PassCore, ir al inicio">
            <PassCoreLogo />
          </NavLink>
          <nav className="desktop-nav" aria-label="Navegación principal">
            <NavLink to="/" end>Inicio</NavLink>
            <NavLink to="/disenador">Diseñador</NavLink>
            <NavLink to="/planes">Planes</NavLink>
            {isSignedIn ? (
              <>
                <NavLink to="/dashboard">Mi negocio</NavLink>
                <button type="button" className="nav-quiet" onClick={onSignOut}>
                  Cerrar sesión
                </button>
              </>
            ) : (
              <NavLink to="/login">Iniciar sesión</NavLink>
            )}
          </nav>
          <button
            type="button"
            className="icon-button theme-toggle"
            onClick={onToggleTheme}
            aria-label={`Cambiar a modo ${theme === 'light' ? 'oscuro' : 'claro'}`}
            title={`Cambiar a modo ${theme === 'light' ? 'oscuro' : 'claro'}`}
          >
            {theme === 'light' ? <Moon aria-hidden="true" /> : <Sun aria-hidden="true" />}
          </button>
        </div>
      </header>

      <main id="main-content" className="app-content">
        {children}
      </main>

      <LegalFooter />

      <nav className="mobile-nav" aria-label="Navegación principal">
        {navigation.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end}>
            <Icon aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
