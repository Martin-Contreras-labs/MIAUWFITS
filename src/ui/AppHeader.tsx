import { Link } from 'react-router';
import { GearIcon } from './icons';

export function AppHeader() {
  return (
    <header className="page-header">
      <img className="page-header__logo" src="/icons/logo.svg" alt="" width={40} height={40} />
      <span className="page-header__brand">MIAUWFITS</span>
      <Link to="/ajustes" className="icon-button" aria-label="Ajustes">
        <GearIcon />
      </Link>
    </header>
  );
}
