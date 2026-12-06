# API Reference — Student Management API

Base URL (local): `http://localhost:3000`

All requests and responses are JSON. Every response has a `success` boolean, so a
client can branch on one field instead of inspecting status codes for each case.

---

## Response shapes

**Success**

```json
{ "success": true, "count": 2, "data": [ /* ... */ ] }
```

**Single record**

```json
{ "success": true, "data": { /* ... */ } }
```

**Error**

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Some fields need attention.",
    "details": { "email": "Enter a valid email, e.g. name@example.com." }
  }
}
```

`details` is present only when there is something field-specific to say.

---

## The student object

```json
{
  "id": 7,
  "name": "Aarti Sharma",
  "rollNumber": "24SCSE1010001",
  "email": "aarti.sharma@example.com",
  "course": "B.Tech Computer Science",
  "semester": 3,
  "phone": "9876543210",
  "createdAt": "2026-12-06 16:02:35",
  "updatedAt": "2026-12-06 16:02:35"
}
```

| Field | Type | Notes |
| --- | --- | --- |
| `id` | number | Auto-increment. **Number here, UUID string in Week 2** — see [DATA_MODEL.md](DATA_MODEL.md). |
| `name` | string | 2–80 characters after trimming. |
| `rollNumber` | string | 3–20 of `A–Z a–z 0–9 -`. Unique, case-insensitive. |
| `email` | string | Valid email shape. Unique, case-insensitive. |
| `course` | string | Must be one of the six listed courses. |
| `semester` | number | Integer 1–8. |
| `phone` | string | Optional. `''` when not provided (never `null`). |
| `createdAt` / `updatedAt` | string | `YYYY-MM-DD HH:MM:SS`. Read-only. |

---

## Endpoints

### `GET /api/health`

Proves the API is up and the database is reachable. **200** when healthy, **503** when
the database cannot be queried.

```json
{
  "success": true,
  "status": "ok",
  "database": "connected",
  "students": 6,
  "uptimeSeconds": 14,
  "timestamp": "2026-12-06T10:33:28.258Z"
}
```

---

### `GET /api/students`

Lists every student, newest first.

| Status | When |
| --- | --- |
| 200 | Always, including when the table is empty (`count: 0`, `data: []`). |

---

### `GET /api/students?search=<term>`

Case-insensitive substring match across **name, roll number and email**.

| Status | When |
| --- | --- |
| 200 | Always. No matches returns `count: 0`, not a 404. |
| 400 | `search` is repeated (`?search=a&search=b`) or longer than 100 characters. |

The term is passed as a SQL parameter, so quotes and `--` are just characters to search
for, never SQL.

---

### `GET /api/students/:id`

| Status | When |
| --- | --- |
| 200 | Found. |
| 404 | No such id, or the id is not a positive integer (`abc`, `0`, `-1`, `1.5`). |

---

### `POST /api/students`

Body: `name`, `rollNumber`, `email`, `course`, `semester`, `phone` (optional).

| Status | When |
| --- | --- |
| 201 | Created. Returns the stored record, including `id`. |
| 400 | A field is missing or invalid, the JSON is malformed, or an unknown field is present. |
| 409 | `rollNumber` or `email` already belongs to another student. |

`id`, `createdAt` and `updatedAt` in the request body are ignored — the server owns them.

---

### `PUT /api/students/:id`

Body: the **full** record (this is a replace, not a partial patch). Send `rollNumber` and
`email` even when unchanged.

| Status | When |
| --- | --- |
| 200 | Updated. Returns the new record. |
| 400 | Invalid body. The stored record is left untouched. |
| 404 | No such id. Checked *before* the body, so a missing id reports 404 even if the body is also invalid. |
| 409 | The new `rollNumber` or `email` belongs to a *different* student. Reusing the record's own values is fine. |

---

### `DELETE /api/students/:id`

| Status | When |
| --- | --- |
| 200 | Deleted. Message includes the student's name. |
| 404 | No such id. Nothing is deleted. |

---

## Error codes

| Code | Status | Meaning |
| --- | --- | --- |
| `VALIDATION_ERROR` | 400 | One or more fields failed validation. `details` maps field → message. |
| `UNKNOWN_FIELD` | 400 | The body contains a field this API does not store. |
| `INVALID_JSON` | 400 | The body is not parseable JSON. |
| `INVALID_QUERY` | 400 | A query parameter is malformed. |
| `ORIGIN_NOT_ALLOWED` | 403 | The browser `Origin` is not in `CORS_ORIGIN`. |
| `PAYLOAD_TOO_LARGE` | 413 | Body exceeds 10 kB. |
| `NOT_FOUND` | 404 | No student with that id. |
| `ROUTE_NOT_FOUND` | 404 | No route matches the method and path. |
| `CONFLICT` | 409 | Duplicate roll number or email. |
| `INTERNAL_ERROR` | 500 | An unexpected server fault. The message is deliberately generic. |

---

## CORS

Only the origins listed in `CORS_ORIGIN` (comma-separated in `.env`) may call the API from
a browser. A request from any other origin gets **403** with `ORIGIN_NOT_ALLOWED`.

Requests **without** an `Origin` header — curl, Postman, server-to-server — are allowed.
CORS is a browser rule; rejecting non-browser clients would break testing without making
anything safer.

---

## Field mapping (SQL → JSON)

| JSON | MySQL column |
| --- | --- |
| `id` | `id` |
| `name` | `name` |
| `rollNumber` | `roll_number` |
| `email` | `email` |
| `course` | `course` |
| `semester` | `semester` |
| `phone` | `phone` |
| `createdAt` | `created_at` |
| `updatedAt` | `updated_at` |

The model layer does this translation in one place (`SELECT ... AS rollNumber`), so no
controller ever sees a snake_case name.
