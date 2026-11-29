import { EmptyState } from '../../ui/EmptyState';
import { GridIcon } from '../../ui/icons';

export function OutfitsPage() {
  return (
    <>
      <h1 className="page-title">Outfits</h1>
      <p className="page-subtitle">Tus collages guardados</p>

      <EmptyState
        icon={<GridIcon size={40} />}
        title="Todavía no hay outfits"
        text="Arma collages arrastrando tus prendas y guarda tus favoritos para repetirlos cuando quieras."
      >
        <span className="chip">Disponible en la próxima versión</span>
      </EmptyState>
    </>
  );
}
