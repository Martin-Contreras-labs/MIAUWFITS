import { Link } from 'react-router';
import { countGarments } from '../../data/repositories/garments';
import { useLiveQuery } from '../../data/useLiveQuery';
import { EmptyState } from '../../ui/EmptyState';
import { HangerIcon, SunIcon } from '../../ui/icons';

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
  const count = useLiveQuery(countGarments, []);

  return (
    <>
      <h1 className="page-title">Hola, Gaby</h1>
      <p className="page-subtitle">{formatToday(new Date())}</p>

      {count === 0 && (
        <EmptyState
          icon={<HangerIcon size={40} />}
          title="Tu armario está vacío"
          text="Cuando agregues prendas, aquí verás los outfits sugeridos para el clima y la ocasión de hoy."
        >
          <Link to="/prenda/nueva" className="btn btn--primary">
            Agregar mi primera prenda
          </Link>
        </EmptyState>
      )}

      {count !== undefined && count > 0 && (
        <EmptyState
          icon={<SunIcon size={40} />}
          title={count === 1 ? 'Tienes 1 prenda' : `Tienes ${count} prendas`}
          text="Las sugerencias del día según el clima llegan en la próxima versión. Mientras, sigue llenando tu armario."
        >
          <Link to="/armario" className="btn btn--primary">
            Ver mi armario
          </Link>
        </EmptyState>
      )}
    </>
  );
}
