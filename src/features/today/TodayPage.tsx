import { Link } from 'react-router';
import { EmptyState } from '../../ui/EmptyState';
import { HangerIcon } from '../../ui/icons';

const dateFormatter = new Intl.DateTimeFormat('es-CL', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

export function formatToday(date: Date): string {
  const text = dateFormatter.format(date).replace(',', '');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function TodayPage() {
  return (
    <>
      <h1 className="page-title">Hola, Gaby</h1>
      <p className="page-subtitle">{formatToday(new Date())}</p>

      <EmptyState
        icon={<HangerIcon size={40} />}
        title="Tu armario está vacío"
        text="Cuando agregues prendas, aquí verás los outfits sugeridos para el clima y la ocasión de hoy."
      >
        <Link to="/armario" className="btn btn--primary">
          Ir al armario
        </Link>
      </EmptyState>
    </>
  );
}
