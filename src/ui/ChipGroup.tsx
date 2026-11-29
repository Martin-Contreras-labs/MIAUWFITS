import type { Option } from '../domain/models/tags';

type Common<T extends string> = {
  legend: string;
  hint?: string;
  options: ReadonlyArray<Option<T>>;
  error?: string;
  scroll?: boolean;
  hideLegend?: boolean;
};

type SingleProps<T extends string> = Common<T> & { multiple?: false; value: T; onChange: (value: T) => void };
type MultiProps<T extends string> = Common<T> & { multiple: true; value: T[]; onChange: (value: T[]) => void };

/** Grupo de botones-chip para elegir una opción (single) o varias (multiple) de una lista fija. */
export function ChipGroup<T extends string>(props: SingleProps<T> | MultiProps<T>) {
  const { legend, hint, options, error, scroll, hideLegend } = props;

  const isSelected = (id: T) => (props.multiple ? props.value.includes(id) : props.value === id);

  const toggle = (id: T) => {
    if (props.multiple) {
      props.onChange(props.value.includes(id) ? props.value.filter((v) => v !== id) : [...props.value, id]);
    } else {
      props.onChange(id);
    }
  };

  return (
    <fieldset className="chip-group">
      <legend className={hideLegend ? 'visually-hidden' : 'chip-group__legend'}>
        {legend} {hint && <span className="chip-group__hint">{hint}</span>}
      </legend>
      <div className={`chip-group__list${scroll ? ' chip-group__list--scroll' : ''}`}>
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            className="chip-toggle"
            aria-pressed={isSelected(option.id)}
            onClick={() => toggle(option.id)}
          >
            {option.label}
          </button>
        ))}
      </div>
      {error && <p className="field-error">{error}</p>}
    </fieldset>
  );
}
