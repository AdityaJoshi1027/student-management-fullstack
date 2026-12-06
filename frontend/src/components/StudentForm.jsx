import { FIELDS } from '../data/model.js';

/**
 * Reusable registration / edit form.
 *
 * This component is deliberately "dumb": it receives the current values and the
 * error map from its parent and reports every keystroke upward. All validation
 * lives in data/model.js so the same rules can be reused by the Week 3 API.
 *
 * Props
 *   values      object   current field values
 *   errors      object   field name -> message
 *   mode        string   'create' | 'edit'
 *   onChange    function (fieldName, value)
 *   onSubmit    function (event)
 *   onCancel    function ()            only used in edit mode
 *   disabled    boolean                true while a save is in flight
 */
export default function StudentForm({
  values,
  errors,
  mode = 'create',
  onChange,
  onSubmit,
  onCancel,
  disabled = false,
}) {
  const isEdit = mode === 'edit';

  return (
    <form className="card form" onSubmit={onSubmit} noValidate>
      <div className="form__head">
        <h2 className="card__title">{isEdit ? 'Edit student' : 'Register a student'}</h2>
        <p className="card__hint">
          {isEdit
            ? 'Update the details below. The roll number must stay unique.'
            : 'All fields except phone number are required.'}
        </p>
      </div>

      <div className="form__grid">
        {FIELDS.map((field) => {
          const inputId = `field-${field.name}`;
          const errorId = `${inputId}-error`;
          const hasError = Boolean(errors[field.name]);
          const describedBy = hasError ? errorId : undefined;

          return (
            <div
              className={`field${hasError ? ' field--invalid' : ''}${
                field.name === 'name' ? ' field--wide' : ''
              }`}
              key={field.name}
            >
              <label className="field__label" htmlFor={inputId}>
                {field.label}
                {field.required ? (
                  <span className="field__req" aria-hidden="true">
                    *
                  </span>
                ) : (
                  <span className="field__optional"> (optional)</span>
                )}
              </label>

              {field.type === 'select' ? (
                <select
                  id={inputId}
                  name={field.name}
                  className="field__input"
                  value={values[field.name]}
                  onChange={(event) => onChange(field.name, event.target.value)}
                  aria-invalid={hasError || undefined}
                  aria-describedby={describedBy}
                  disabled={disabled}
                >
                  <option value="">Select a course…</option>
                  {field.options.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  id={inputId}
                  name={field.name}
                  className="field__input"
                  type={field.type}
                  value={values[field.name]}
                  placeholder={field.placeholder}
                  onChange={(event) => onChange(field.name, event.target.value)}
                  aria-invalid={hasError || undefined}
                  aria-describedby={describedBy}
                  autoComplete="off"
                  min={field.min}
                  max={field.max}
                  disabled={disabled}
                />
              )}

              {hasError && (
                <p className="field__error" id={errorId}>
                  {errors[field.name]}
                </p>
              )}
            </div>
          );
        })}
      </div>

      <div className="form__actions">
        <button className="btn btn--primary" type="submit" disabled={disabled}>
          {isEdit ? 'Save changes' : 'Add student'}
        </button>
        {isEdit && (
          <button className="btn btn--ghost" type="button" onClick={onCancel} disabled={disabled}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
