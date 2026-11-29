import { EmptyState } from '../../ui/EmptyState';
import { ChartIcon } from '../../ui/icons';

export function StatsPage() {
  return (
    <>
      <h1 className="page-title">Estadísticas</h1>
      <p className="page-subtitle">Cómo usas tu ropa</p>

      <EmptyState
        icon={<ChartIcon size={40} />}
        title="Sin datos todavía"
        text="Verás tus prendas más y menos usadas, los colores de tu armario y cuánto has gastado."
      >
        <span className="chip">Disponible en la próxima versión</span>
      </EmptyState>
    </>
  );
}
