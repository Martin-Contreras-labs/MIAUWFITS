import { useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { pinch, updateItem } from '../../domain/collage';
import type { OutfitItem } from '../../domain/models/outfit';
import { useStoredImageUrl } from '../../ui/useBlobUrl';

export type GarmentLookup = Map<number, { name: string; imageId: number }>;

type Props = {
  items: OutfitItem[];
  garments: GarmentLookup;
  /** Sin onChange el collage es solo para mirar. */
  onChange?: (items: OutfitItem[]) => void;
  selected?: number | null;
  onSelect?: (index: number | null) => void;
  className?: string;
  label?: string;
};

type Point = { x: number; y: number };

function CollagePiece({ imageId, alt }: { imageId?: number; alt: string }) {
  const url = useStoredImageUrl(imageId);
  return url ? <img src={url} alt={alt} draggable={false} /> : null;
}

/**
 * Lienzo del outfit. Un dedo mueve la prenda seleccionada; dos dedos la escalan y la giran.
 * Las posiciones se guardan como fracción del lienzo, así el collage se ve igual en cualquier tamaño.
 */
export function CollageCanvas({ items, garments, onChange, selected = null, onSelect, className = '', label }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, Point>());
  const editable = Boolean(onChange);

  const rect = () => ref.current?.getBoundingClientRect();

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!editable) return;
    const target = (e.target as HTMLElement).closest<HTMLElement>('[data-index]');
    if (target) {
      onSelect?.(Number(target.dataset.index));
    } else if (pointers.current.size === 0) {
      onSelect?.(null);
      return;
    }
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try {
      ref.current?.setPointerCapture(e.pointerId);
    } catch {
      // Algunos navegadores rechazan capturar ciertos toques; el gesto funciona igual dentro del lienzo.
    }
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!editable || selected === null || !pointers.current.has(e.pointerId)) return;
    const box = rect();
    if (!box) return;
    const prev = new Map(pointers.current);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const item = items[selected];
    if (!item) return;

    if (pointers.current.size === 1) {
      const last = prev.get(e.pointerId)!;
      onChange?.(
        updateItem(items, selected, {
          x: item.x + (e.clientX - last.x) / box.width,
          y: item.y + (e.clientY - last.y) / box.height,
        }),
      );
    } else if (pointers.current.size >= 2) {
      const [idA, idB] = [...pointers.current.keys()];
      const before = { a: prev.get(idA)!, b: prev.get(idB)! };
      const after = { a: pointers.current.get(idA)!, b: pointers.current.get(idB)! };
      const { scaleFactor, rotationDelta } = pinch(before, after);
      onChange?.(updateItem(items, selected, { scale: item.scale * scaleFactor, rotation: item.rotation + rotationDelta }));
    }
  };

  const onPointerEnd = (e: PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const step = e.shiftKey ? 0.05 : 0.015;
    const moves: Record<string, Partial<OutfitItem>> = {
      ArrowLeft: { x: items[index].x - step },
      ArrowRight: { x: items[index].x + step },
      ArrowUp: { y: items[index].y - step },
      ArrowDown: { y: items[index].y + step },
    };
    const move = moves[e.key];
    if (move && onChange) {
      e.preventDefault();
      onChange(updateItem(items, index, move));
    }
  };

  return (
    <div
      ref={ref}
      className={`collage ${editable ? 'collage--editable' : ''} ${className}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      role={editable ? 'application' : 'img'}
      aria-label={label ?? 'Collage del outfit'}
    >
      {items.map((item, index) => {
        const garment = garments.get(item.garmentId);
        const style = {
          left: `${item.x * 100}%`,
          top: `${item.y * 100}%`,
          width: `${40 * item.scale}%`,
          zIndex: item.z,
          transform: `translate(-50%, -50%) rotate(${item.rotation}deg)`,
        };
        const content = <CollagePiece imageId={garment?.imageId} alt={garment?.name ?? 'Prenda'} />;
        return editable ? (
          <button
            key={`${item.garmentId}-${index}`}
            type="button"
            data-index={index}
            className={`collage__item${selected === index ? ' collage__item--selected' : ''}`}
            style={style}
            aria-label={`${garment?.name ?? 'Prenda'}${selected === index ? ', seleccionada' : ''}`}
            aria-pressed={selected === index}
            onFocus={() => onSelect?.(index)}
            onKeyDown={(e) => onKeyDown(e, index)}
          >
            {content}
          </button>
        ) : (
          <div key={`${item.garmentId}-${index}`} className="collage__item" style={style}>
            {content}
          </div>
        );
      })}
    </div>
  );
}
