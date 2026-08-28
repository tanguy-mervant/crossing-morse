import type { ReactNode } from 'react';

interface ToggleProps {
  label: string;
  hint?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
}

export function Toggle({ label, hint, checked, disabled, onChange }: ToggleProps): React.ReactElement {
  return (
    <label className={`toggle${disabled ? ' is-disabled' : ''}`}>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className="toggle__track" aria-hidden="true">
        <span className="toggle__thumb" />
      </span>
      <span className="toggle__text">
        <span className="toggle__label">{label}</span>
        {hint ? <span className="toggle__hint">{hint}</span> : null}
      </span>
    </label>
  );
}

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  format?: (value: number) => string;
  onChange: (value: number) => void;
}

export function Slider({ label, value, min, max, step = 1, format, onChange }: SliderProps): React.ReactElement {
  return (
    <label className="slider">
      <span className="slider__head">
        <span>{label}</span>
        <output>{format ? format(value) : value}</output>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  );
}

interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  hint?: string;
}

interface SegmentedProps<T extends string> {
  legend: string;
  options: ReadonlyArray<SegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
}

export function Segmented<T extends string>({
  legend,
  options,
  value,
  onChange,
}: SegmentedProps<T>): React.ReactElement {
  return (
    <fieldset className="segmented">
      <legend>{legend}</legend>
      <div className="segmented__options" role="radiogroup" aria-label={legend}>
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={option.value === value}
            className={`segmented__option${option.value === value ? ' is-active' : ''}`}
            onClick={() => onChange(option.value)}
          >
            <span className="segmented__label">{option.label}</span>
            {option.hint ? <span className="segmented__hint">{option.hint}</span> : null}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

interface ModalProps {
  title: string;
  children: ReactNode;
  onClose?: () => void;
  footer?: ReactNode;
  wide?: boolean;
}

export function Modal({ title, children, onClose, footer, wide }: ModalProps): React.ReactElement {
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
      <div className="modal__backdrop" onClick={onClose} />
      <div className={`modal__panel${wide ? ' modal__panel--wide' : ''}`}>
        <header className="modal__header">
          <h2>{title}</h2>
          {onClose ? (
            <button type="button" className="icon-button" onClick={onClose} aria-label="Fermer">
              ✕
            </button>
          ) : null}
        </header>
        <div className="modal__body">{children}</div>
        {footer ? <footer className="modal__footer">{footer}</footer> : null}
      </div>
    </div>
  );
}

interface ScreenProps {
  title: string;
  onBack?: () => void;
  actions?: ReactNode;
  children: ReactNode;
}

export function Screen({ title, onBack, actions, children }: ScreenProps): React.ReactElement {
  return (
    <div className="screen">
      <header className="screen__header">
        {onBack ? (
          <button type="button" className="icon-button" onClick={onBack} aria-label="Retour">
            ←
          </button>
        ) : (
          <span className="icon-button icon-button--ghost" aria-hidden="true" />
        )}
        <h1>{title}</h1>
        <div className="screen__actions">{actions}</div>
      </header>
      <div className="screen__body">{children}</div>
    </div>
  );
}
