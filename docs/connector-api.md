# LOCKIN Connector API

Personal access tokens let external tools (a Muse connector, a CLI, scripts)
read today's checklist/streak and check habits in, without your password or
session cookie.

## Create a token (logged in)

```http
POST /api/v1/tokens
Content-Type: application/json

{ "name": "Muse connector", "scopes": ["read", "checkin"] }
```

Scopes: `read` (today/streak), `checkin` (check habits in). Defaults to
`["read"]`. The response contains the raw token (`lockin_pat_...`) **once** —
store it in a secret vault immediately. Only its SHA-256 hash is kept server-side.

List tokens: `GET /api/v1/tokens` · Revoke: `DELETE /api/v1/tokens/{id}`

## Use a token

Tokens only work on `/api/v1/connector/**`; they cannot reach account,
token-management or admin APIs.

```http
GET  /api/v1/connector/today     (read scope)
GET  /api/v1/connector/streak    (read scope)
POST /api/v1/connector/checkin   (checkin scope)
Authorization: Bearer lockin_pat_...
```

Check-in body: `{ "habitId": "<uuid>", "date": "2026-12-13", "count": 1 }`
(`date` defaults to today, `count` defaults to 1; extra ticks beyond the
habit's remaining target are ignored, so retries are idempotent.)
