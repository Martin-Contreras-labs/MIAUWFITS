import { NavLink } from 'react-router';
import { CalendarIcon, ChartIcon, GridIcon, HangerIcon, SunIcon } from './icons';

const TABS = [
  { to: '/', label: 'Hoy', Icon: SunIcon, end: true },
  { to: '/armario', label: 'Armario', Icon: HangerIcon, end: false },
  { to: '/outfits', label: 'Outfits', Icon: GridIcon, end: false },
  { to: '/semana', label: 'Semana', Icon: CalendarIcon, end: false },
  { to: '/estadisticas', label: 'Estadísticas', Icon: ChartIcon, end: false },
] as const;

export function TabBar() {
  return (
    <nav className="tabbar" aria-label="Principal">
      {TABS.map(({ to, label, Icon, end }) => (
        <NavLink key={to} to={to} end={end} className="tabbar__link">
          <span className="tabbar__icon">
            <Icon />
          </span>
          {label}
        </NavLink>
      ))}
    </nav>
  );
}
