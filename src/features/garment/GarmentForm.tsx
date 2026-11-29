import { classifyColorFamily, colorName } from '../../domain/colors';
import type { DraftErrors, GarmentDraft } from '../../domain/models/garment';
import {
  CATEGORIES,
  CLIMATES,
  COLOR_FAMILIES,
  FORMALITY_LABELS,
  OCCASIONS,
  PATTERNS,
  SEASONS,
  STYLES,
  WARMTH_LABELS,
} from '../../domain/models/tags';
import { ChipGroup } from '../../ui/ChipGroup';

type Props = {
  draft: GarmentDraft;
  errors: DraftErrors;
  onChange: (draft: GarmentDraft) => void;
};

/** Formulario de datos de una prenda (usado al agregar y al editar). */
export function GarmentForm({ draft, errors, onChange }: Props) {
  const set = <K extends keyof GarmentDraft>(key: K, value: GarmentDraft[K]) => onChange({ ...draft, [key]: value });

  const setPrimary = (hex: string) =>
    onChange({ ...draft, primaryColor: hex.toUpperCase(), colorFamily: classifyColorFamily(hex) });

  return (
    <div className="form">
      <label className="text-field">
        Nombre
        <input
          value={draft.name}
          onChange={(e) => set('name', e.target.value)}
          placeholder="Ej: Polera lila"
          maxLength={40}
          autoComplete="off"
          aria-invalid={Boolean(errors.name)}
        />
        {errors.name && <span className="field-error">{errors.name}</span>}
      </label>

      <ChipGroup legend="Categoría" options={CATEGORIES} value={draft.category} onChange={(v) => set('category', v)} />

      <div>
        <ChipGroup
          legend="Clima"
          hint="(puedes elegir varios)"
          multiple
          options={CLIMATES}
          value={draft.climates}
          onChange={(v) => set('climates', v)}
          error={errors.climates}
        />
        <label className="switch-row">
          Sirve para lluvia
          <input type="checkbox" checked={draft.rainProof} onChange={(e) => set('rainProof', e.target.checked)} />
        </label>
      </div>

      <ChipGroup
        legend="Ocasión"
        hint="(puedes elegir varias)"
        multiple
        options={OCCASIONS}
        value={draft.occasions}
        onChange={(v) => set('occasions', v)}
        error={errors.occasions}
      />

      <ChipGroup legend="Estilo" hint="(opcional)" multiple options={STYLES} value={draft.styles} onChange={(v) => set('styles', v)} />

      <ChipGroup
        legend="Temporada"
        multiple
        options={SEASONS}
        value={draft.seasons}
        onChange={(v) => set('seasons', v)}
        error={errors.seasons}
      />

      <label className="range-field">
        <span>
          Formalidad: <span className="range-field__value">{FORMALITY_LABELS[draft.formality - 1]}</span>
        </span>
        <input type="range" min={1} max={5} step={1} value={draft.formality} onChange={(e) => set('formality', Number(e.target.value))} />
      </label>

      <label className="range-field">
        <span>
          Abrigo: <span className="range-field__value">{WARMTH_LABELS[draft.warmth - 1]}</span>
        </span>
        <input type="range" min={1} max={5} step={1} value={draft.warmth} onChange={(e) => set('warmth', Number(e.target.value))} />
      </label>

      <ChipGroup legend="Diseño" options={PATTERNS} value={draft.pattern} onChange={(v) => set('pattern', v)} />

      <fieldset className="chip-group">
        <legend className="chip-group__legend">
          Colores <span className="chip-group__hint">(detectados de la foto; toca para corregir)</span>
        </legend>
        <div className="color-pickers">
          <label className="color-picker">
            <input type="color" value={draft.primaryColor} onChange={(e) => setPrimary(e.target.value)} aria-label="Color principal" />
            <span>
              Principal · <strong>{colorName(draft.primaryColor)}</strong>
            </span>
          </label>
          {draft.secondaryColor ? (
            <span className="color-picker">
              <input
                type="color"
                value={draft.secondaryColor}
                onChange={(e) => set('secondaryColor', e.target.value.toUpperCase())}
                aria-label="Color secundario"
              />
              <span>
                Secundario · <strong>{colorName(draft.secondaryColor)}</strong>
              </span>
              <button type="button" className="link-button" onClick={() => set('secondaryColor', null)}>
                Quitar
              </button>
            </span>
          ) : (
            <button type="button" className="link-button" onClick={() => set('secondaryColor', '#FFFFFF')}>
              Agregar color secundario
            </button>
          )}
        </div>
      </fieldset>

      <ChipGroup legend="Familia de color" options={COLOR_FAMILIES} value={draft.colorFamily} onChange={(v) => set('colorFamily', v)} />

      <div className="field-row">
        <label className="text-field">
          Talla
          <input value={draft.size ?? ''} onChange={(e) => set('size', e.target.value)} placeholder="M" maxLength={10} />
        </label>
        <label className="text-field">
          Marca
          <input value={draft.brand ?? ''} onChange={(e) => set('brand', e.target.value)} placeholder="Opcional" maxLength={30} />
        </label>
        <label className="text-field">
          Precio
          <input
            inputMode="numeric"
            value={draft.price ?? ''}
            onChange={(e) => {
              const digits = e.target.value.replace(/\D/g, '');
              set('price', digits ? Number(digits) : undefined);
            }}
            placeholder="$"
            aria-invalid={Boolean(errors.price)}
          />
        </label>
      </div>
      {errors.price && <p className="field-error">{errors.price}</p>}
    </div>
  );
}
