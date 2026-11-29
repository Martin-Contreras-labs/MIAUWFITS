import { EmptyState } from '../../ui/EmptyState';
import { HangerIcon } from '../../ui/icons';

export function ClosetPage() {
  return (
    <>
      <h1 className="page-title">Armario</h1>
      <p className="page-subtitle">0 prendas</p>

      <EmptyState
        icon={<HangerIcon size={40} />}
        title="Aquí vivirá tu ropa"
        text="Podrás fotografiar cada prenda, quitarle el fondo automáticamente y etiquetarla por clima, ocasión y estilo."
      >
        <span className="chip">Disponible en la próxima versión</span>
      </EmptyState>
    </>
  );
}
