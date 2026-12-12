# Multivista Remote V2 — Phase 1

Experimental branch only. Do not deploy to production yet.

Node >=22, npm install, npm start. Health check: /healthz.
Set FRONTEND_ORIGINS to a comma-separated list of exact trusted origins.

Protocol:
- POST /api/devices/register -> deviceId, token
- POST /api/ws/ticket with Authorization: Bearer TOKEN -> one-use ticket (30 seconds)
- WSS /ws?ticket=... with allowed Origin
- Host POST /api/pair/start -> six-digit code (120 seconds); host must be connected
- Remote POST /api/pair/claim with JSON {"code":"..."} -> token
- Host POST /api/pair/cancel or /api/sessions/revoke-all
- Host sends {"type":"state","panelCount":0}; remote can send {"type":"state.request"}
- Server sends connected, presence and state messages.

No control commands are enabled. Device/session storage is volatile; a restart invalidates all credentials. Persistence, individual revocation, client integration, trusted Render ingress IP handling, lockfile and integration tests are required before deployment. Device tokens expire after 30 days; remote tokens after 7 days. Clients must handle 401 by explicitly re-registering or pairing, not retrying forever.

Do not resume the old Render service until its branch is changed and tests pass.
