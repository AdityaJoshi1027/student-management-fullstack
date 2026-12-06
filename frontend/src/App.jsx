/**
 * Application shell — Week 4, now backed by the REST API.
 *
 * Differences from Week 2 (which used localStorage):
 *
 * - Records come from MySQL via `useStudents`. There is no local copy that can
 *   drift out of sync with the database.
 * - Every write is awaited, and the list is updated from the server's response,
 *   not from an optimistic guess.
 * - Loading, empty, error and offline states are explicit.
 * - A 409 duplicate and a 400 validation failure from the server are mapped back
 *   onto the form, next to the fields that caused them.
 * - Saves are disabled while a request is in flight, so a double click cannot
 *   create two records.
 */

import { useEffect, useMemo, useState } from 'react';
import StudentForm from './components/StudentForm.jsx';
import StudentTable from './components/StudentTable.jsx';
import ConfirmDialog from './components/ConfirmDialog.jsx';
import Toolbar from './components/Toolbar.jsx';
import { emptyStudent, normaliseStudent, validateStudent } from './data/model.js';
import { useStudents } from './hooks/useStudents.js';
import {
  createStudent,
  updateStudent,
  deleteStudent,
  ApiError,
  BASE_URL,
} from './data/api.js';
import './App.css';

export default function App() {
  const {
    students,
    status,
    error: loadError,
    isSlow,
    readOnly,
    reload,
    replaceStudent,
    prependStudent,
    removeStudent,
  } = useStudents();

  const [query, setQuery] = useState('');
  const [formValues, setFormValues] = useState(emptyStudent);
  const [formErrors, setFormErrors] = useState({});
  const [editingId, setEditingId] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [notice, setNotice] = useState(null);

  // 'idle' | 'saving' | 'deleting'
  const [busy, setBusy] = useState('idle');

  // Clear the status message after a few seconds so it does not linger.
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 5000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  /* ----------------------------- derived data ----------------------------- */

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return students;
    return students.filter((student) =>
      [student.name, student.rollNumber, student.email].some((value) =>
        String(value).toLowerCase().includes(needle)
      )
    );
  }, [students, query]);

  const stats = useMemo(() => {
    const courses = new Set(students.map((student) => student.course).filter(Boolean));
    const semesterSum = students.reduce((sum, student) => {
      const value = Number(student.semester);
      return sum + (Number.isFinite(value) ? value : 0);
    }, 0);
    return {
      total: students.length,
      courses: courses.size,
      avgSemester: students.length ? (semesterSum / students.length).toFixed(1) : '—',
    };
  }, [students]);

  /* ------------------------------- handlers ------------------------------- */

  function handleFieldChange(fieldName, value) {
    setFormValues((current) => ({ ...current, [fieldName]: value }));
    setFormErrors((current) => {
      if (!current[fieldName]) return current;
      const next = { ...current };
      delete next[fieldName];
      return next;
    });
  }

  /** Move focus to the first invalid control so keyboard users are not stranded. */
  function focusFirstError(errors) {
    const firstField = Object.keys(errors)[0];
    if (!firstField) return;
    const element = document.getElementById(`field-${firstField}`);
    if (element) element.focus();
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (busy !== 'idle') return;

    // Client-side check first: it is instant and saves a round trip. The server
    // still validates, because this can be bypassed.
    const normalised = normaliseStudent(formValues);
    const errors = validateStudent(normalised, students, editingId);
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) {
      focusFirstError(errors);
      return;
    }

    setBusy('saving');
    setNotice(null);

    try {
      if (editingId) {
        const updated = await updateStudent(editingId, normalised);
        replaceStudent(updated);
        setNotice({ tone: 'success', text: `${updated.name} was updated.` });
        setEditingId(null);
      } else {
        const created = await createStudent(normalised);
        prependStudent(created);
        setNotice({ tone: 'success', text: `${created.name} was registered.` });
      }
      setFormValues(emptyStudent());
      setFormErrors({});
    } catch (caught) {
      handleWriteError(caught);
    } finally {
      setBusy('idle');
    }
  }

  /**
   * Turn a failed write into something the user can act on.
   *
   * A 400 or 409 carries per-field `details`, so those go straight into the form
   * error map — the same shape the client validator produces. Anything else is a
   * status-bar message.
   */
  function handleWriteError(caught) {
    if (!(caught instanceof ApiError)) {
      setNotice({ tone: 'error', text: 'Something went wrong. Please try again.' });
      return;
    }

    if (caught.details && Object.keys(caught.details).length > 0) {
      setFormErrors(caught.details);
      focusFirstError(caught.details);
      setNotice({ tone: 'error', text: caught.message });
      return;
    }

    setNotice({ tone: 'error', text: caught.message });
  }

  function handleEdit(student) {
    if (busy !== 'idle') return;
    setEditingId(student.id);
    setFormValues({
      name: student.name,
      rollNumber: student.rollNumber,
      email: student.email,
      course: student.course,
      semester: student.semester,
      phone: student.phone ?? '',
    });
    setFormErrors({});
    setNotice(null);
    const form = document.querySelector('.form');
    if (form) form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function handleCancelEdit() {
    setEditingId(null);
    setFormValues(emptyStudent());
    setFormErrors({});
  }

  function handleRequestDelete(student) {
    if (busy !== 'idle') return;
    setPendingDelete(student);
  }

  async function handleConfirmDelete() {
    if (!pendingDelete || busy !== 'idle') return;

    const target = pendingDelete;
    setBusy('deleting');

    try {
      await deleteStudent(target.id);
      removeStudent(target.id);
      setNotice({ tone: 'success', text: `${target.name} was deleted.` });
      // If the deleted record was being edited, leave edit mode.
      if (editingId === target.id) handleCancelEdit();
    } catch (caught) {
      const message =
        caught instanceof ApiError
          ? caught.message
          : 'The student could not be deleted. Please try again.';
      setNotice({ tone: 'error', text: message });
      // A 404 means the record is already gone (deleted in another tab), so
      // removing it locally is the correct reconciliation.
      if (caught instanceof ApiError && caught.status === 404) {
        removeStudent(target.id);
        if (editingId === target.id) handleCancelEdit();
      }
    } finally {
      setBusy('idle');
      setPendingDelete(null);
    }
  }

  /* -------------------------------- render -------------------------------- */

  const isLoading = status === 'loading';
  const isFatal = status === 'error' && students.length === 0;

  return (
    <div className="app">
      <header className="app-header">
        <div className="app-header__inner">
          <div className="brand">
            <span className="brand__mark" aria-hidden="true">
              SM
            </span>
            <div>
              <h1 className="brand__title">Student Management</h1>
              <p className="brand__subtitle">Registration &amp; records · Full stack</p>
            </div>
          </div>
          <p className="storage-note">
            Data is stored in MySQL
            <span className="storage-note__detail">via the REST API</span>
          </p>
        </div>
      </header>

      <main className="app-main">
        <Toolbar
          query={query}
          onQueryChange={setQuery}
          total={stats.total}
          shown={filtered.length}
          courses={stats.courses}
          avgSemester={stats.avgSemester}
          disabled={isLoading || isFatal}
        />

        {notice && (
          <p className={`notice notice--${notice.tone}`} role="status">
            {notice.text}
          </p>
        )}

        {/* A load failure with records already on screen: keep the records,
            explain what happened, offer a retry. */}
        {status === 'error' && students.length > 0 && (
          <div className="notice notice--error" role="alert">
            <p>{loadError?.message}</p>
            <button className="btn btn--small btn--ghost" type="button" onClick={() => reload()}>
              Retry
            </button>
          </div>
        )}

        {isFatal ? (
          <div className="empty-state empty-state--error" role="alert">
            <h3>Could not load students</h3>
            <p>{loadError?.message}</p>
            <p className="empty-state__hint">
              The API is expected at <code>{BASE_URL}</code>. Start the backend with{' '}
              <code>npm start</code> in the <code>backend</code> folder, then retry.
            </p>
            <button className="btn btn--primary" type="button" onClick={() => reload()}>
              Try again
            </button>
          </div>
        ) : (
          <div className={`layout${readOnly ? ' layout--read-only' : ''}`}>
            <div className="layout__form">
              {readOnly ? (
                /* The public demo runs against a read-only API. Showing a form
                   that would always 403 is worse than explaining the situation. */
                <div className="card read-only-card">
                  <h2 className="card__title">Read-only demo</h2>
                  <p className="card__hint">
                    This public deployment lets you browse and search the records, but
                    creating, editing and deleting are disabled so the sample data cannot be
                    changed by visitors.
                  </p>
                  <p className="card__hint">
                    The full version — registration, editing, deletion, with client and server
                    validation — runs locally. The source is on GitHub.
                  </p>
                  <ul className="read-only-list">
                    <li>Search and browse: enabled</li>
                    <li>Register / edit / delete: disabled</li>
                  </ul>
                </div>
              ) : (
                <StudentForm
                  values={formValues}
                  errors={formErrors}
                  mode={editingId ? 'edit' : 'create'}
                  onChange={handleFieldChange}
                  onSubmit={handleSubmit}
                  onCancel={handleCancelEdit}
                  disabled={busy === 'saving' || isLoading}
                />
              )}
            </div>

            <div className="layout__list">
              <StudentTable
                students={filtered}
                totalCount={students.length}
                onEdit={handleEdit}
                onDelete={handleRequestDelete}
                loading={isLoading}
                isSlow={isSlow}
                disabled={busy !== 'idle'}
                readOnly={readOnly}
              />
            </div>
          </div>
        )}
      </main>

      <footer className="app-footer">
        <p>
          React + Vite · Express · MySQL · records persist in the database
          {readOnly ? ' · public demo is read-only' : ''}
        </p>
      </footer>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete this student?"
        message={
          pendingDelete
            ? `${pendingDelete.name} (${pendingDelete.rollNumber}) will be removed from the database. This cannot be undone.`
            : ''
        }
        confirmLabel={busy === 'deleting' ? 'Deleting…' : 'Delete student'}
        busy={busy === 'deleting'}
        onConfirm={handleConfirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
