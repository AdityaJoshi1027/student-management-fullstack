/**
 * Search box + summary counters.
 *
 * Props
 *   query        string
 *   onQueryChange function
 *   total        number   total records
 *   shown        number   records after filtering
 *   courses      number   distinct courses represented
 *   avgSemester  string   average semester, one decimal place
 *   disabled     boolean  true while the list is loading or unreachable
 */
export default function Toolbar({
  query,
  onQueryChange,
  total,
  shown,
  courses,
  avgSemester,
  disabled = false,
}) {
  return (
    <section className="toolbar" aria-label="Student summary and search">
      <dl className="stats">
        <div className="stat">
          <dt>Students</dt>
          <dd>{total}</dd>
        </div>
        <div className="stat">
          <dt>Courses</dt>
          <dd>{courses}</dd>
        </div>
        <div className="stat">
          <dt>Avg. semester</dt>
          <dd>{avgSemester}</dd>
        </div>
      </dl>

      <div className="search">
        <label className="search__label" htmlFor="student-search">
          Search students
        </label>
        <div className="search__box">
          <svg className="search__icon" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m16.5 16.5 4 4" />
          </svg>
          <input
            id="student-search"
            className="search__input"
            type="search"
            value={query}
            placeholder="Name, roll number or email…"
            onChange={(event) => onQueryChange(event.target.value)}
            disabled={disabled}
          />
          {query && (
            <button
              className="search__clear"
              type="button"
              onClick={() => onQueryChange('')}
              aria-label="Clear search"
            >
              ×
            </button>
          )}
        </div>
        <p className="search__status" aria-live="polite">
          {query ? `${shown} of ${total} students match “${query}”` : `${total} students registered`}
        </p>
      </div>
    </section>
  );
}
