/**
 * Responsive student list.
 *
 * Renders a real <table> on wide screens. The same markup becomes a stack of
 * cards on narrow screens via CSS only — no JavaScript layout switching, so the
 * content stays readable for screen readers in both cases.
 *
 * Props
 *   students     array     records to show (already filtered by the parent)
 *   totalCount   number    total records, used to tell "no data" from "no match"
 *   onEdit       function  (student)
 *   onDelete     function  (student)
 *   loading      boolean   first load in progress: show skeletons, not "empty"
 *   isSlow       boolean   the load has taken a while (free-host cold start)
 *   disabled     boolean   a write is in flight: disable the row actions
 *   readOnly     boolean   the API refuses writes: hide the row actions
 */
export default function StudentTable({
  students,
  totalCount,
  onEdit,
  onDelete,
  loading = false,
  isSlow = false,
  disabled = false,
  readOnly = false,
}) {
  // A first load must not say "No students yet" — it has not looked yet.
  if (loading && totalCount === 0) {
    return (
      <div className="empty-state" aria-busy="true">
        <h3>Loading students…</h3>
        {isSlow ? (
          <p>
            Still waking up the server. Free hosting puts the API to sleep when idle, and
            the first request of the day can take up to a minute. Please wait…
          </p>
        ) : (
          <p>Fetching records from the database.</p>
        )}
      </div>
    );
  }

  if (totalCount === 0) {
    return (
      <div className="empty-state">
        <h3>No students yet</h3>
        <p>Use the form above to register the first student record.</p>
      </div>
    );
  }

  if (students.length === 0) {
    return (
      <div className="empty-state">
        <h3>No matching students</h3>
        <p>Try a different name, roll number or email address.</p>
      </div>
    );
  }

  return (
    <div className="table-wrap">
      <table className="student-table">
        <caption className="visually-hidden">
          Registered students. {students.length} of {totalCount} shown.
        </caption>
        <thead>
          <tr>
            <th scope="col">Student</th>
            <th scope="col">Roll number</th>
            <th scope="col">Course</th>
            <th scope="col">Semester</th>
            <th scope="col">Contact</th>
            <th scope="col">
              <span className="visually-hidden">
                {readOnly ? 'Actions (disabled in this demo)' : 'Actions'}
              </span>
            </th>
          </tr>
        </thead>
        <tbody>
          {students.map((student) => (
            <tr key={student.id}>
              <td data-label="Student">
                <span className="student-name">{student.name}</span>
              </td>
              <td data-label="Roll number">
                <code className="student-roll">{student.rollNumber}</code>
              </td>
              <td data-label="Course">{student.course}</td>
              <td data-label="Semester">
                <span className="semester-badge">Sem {student.semester}</span>
              </td>
              <td data-label="Contact">
                <a
                  className="student-email"
                  href={`mailto:${student.email}`}
                  title={student.email}
                >
                  {student.email}
                </a>
                {student.phone && <span className="student-phone">{student.phone}</span>}
              </td>
              <td data-label="Actions">
                {readOnly ? (
                  <span className="row-actions__note" title="Writes are disabled in this public demo">
                    View only
                  </span>
                ) : (
                  <div className="row-actions">
                    <button
                      className="btn btn--small btn--ghost"
                      type="button"
                      onClick={() => onEdit(student)}
                      aria-label={`Edit ${student.name}`}
                      disabled={disabled}
                    >
                      Edit
                    </button>
                    <button
                      className="btn btn--small btn--danger"
                      type="button"
                      onClick={() => onDelete(student)}
                      aria-label={`Delete ${student.name}`}
                      disabled={disabled}
                    >
                      Delete
                    </button>
                  </div>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
