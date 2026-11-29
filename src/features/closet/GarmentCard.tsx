import { Link } from 'react-router';
import type { Garment } from '../../domain/models/garment';
import { useStoredImageUrl } from '../../ui/useBlobUrl';

export function GarmentCard({ garment, usage }: { garment: Garment; usage: string }) {
  const url = useStoredImageUrl(garment.thumbId);
  return (
    <Link to={`/prenda/${garment.id}`} className="garment-card">
      <div className="garment-card__img">{url && <img src={url} alt="" loading="lazy" decoding="async" />}</div>
      <span className="garment-card__name">{garment.name}</span>
      <span className="garment-card__meta">{usage}</span>
    </Link>
  );
}
