import { EmptyState } from '../../ui/EmptyState';
import { CalendarIcon } from '../../ui/icons';

export function WeekPage() {
  return (
    <>
      <h1 className="page-title">Semana</h1>
      <p className="page-subtitle">Plan de lunes a domingo</p>

      <EmptyState
        icon={<CalendarIcon size={40} />}
        title="Planifica tu semana"
        text="Un outfit para cada día según el pronóstico del clima, sin repetir en 5 días."
      >
        <span className="chip">Disponible en la próxima versión</span>
      </EmptyState>
    </>
  );
}
