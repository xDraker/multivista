# Multivista Remote Control

Separate WebSocket signaling and pairing service for the Multivista web app.

## Render

- Runtime: Node
- Root directory: `remote-control`
- Build command: `npm install`
- Start command: `npm start`
- Plan: Free for initial testing
- Environment: `FRONTEND_ORIGIN=https://xdraker.github.io`

## API

- `GET /health`
- `POST /api/tv/register`
- `POST /api/pair/start` with `X-Device-Token`
- `POST /api/pair/claim` with JSON `{"code":"123456"}`
- `POST /api/session/revoke` with `X-Device-Token`
- WebSocket `/ws?token=...`

Pair codes expire after two minutes and are single-use. The initial implementation keeps active pairings and sessions in memory; a service restart requires devices to pair again. Persistent sessions and a device-management screen are a later hardening step.
