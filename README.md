# Encrypted Time Series (Distributed Node.js)

This repo contains a 3-part system:

- `emitter`: generates random `(name, origin, destination)` records, computes `secret_key = SHA-256(...)`, encrypts with `aes-256-ctr`, then streams pipe-separated encrypted tokens over a TCP socket every `10s`.
- `listener`: accepts the TCP stream, splits by `|`, decrypts each token, validates `secret_key`, batches validated records by minute, writes them to MongoDB, and broadcasts real-time updates to the frontend via Socket.IO.
- `frontend`: React app that connects to the listener via Socket.IO and renders incoming records + success rate.

## Protocol (TCP payload)

- Encryption: `aes-256-ctr` with random 16-byte IV
- Message format: `ivHex:ciphertextBase64`
- TCP stream: `|` separated encrypted messages (the emitter sends a trailing `|` too)
- Hashing:
  - `secret_key = SHA-256(JSON.stringify({ name, origin, destination }))`
  - `secret_key` is included inside the encrypted payload and verified by the listener.

## MongoDB Schema (minute-bucket)

One document per minute:

```js
{
  minute: ISODate,
  records: [
    { name, origin, destination, timestamp }
  ]
}
```

- Updated with `$push` and `upsert: true`
- Index on `minute`

## Environment Variables

Copy `.env.example` to `.env` and set at least `ENCRYPTION_KEY`.

The listener also needs MongoDB connection variables (defaults are for local MongoDB).

## Run locally (3 terminals)

1. MongoDB
2. Listener
   - `cd listener && npm start`
3. Frontend
   - `cd frontend && npm start`
4. Emitter
   - `cd emitter && npm start`

Make sure all terminals share the same `ENCRYPTION_KEY` and (if not using local MongoDB) the correct Mongo env vars.

## Run with Docker (optional)

1. `cp .env.example .env`
2. `docker compose up --build`

Ports (defaults):

- Listener Socket.IO: `3001`
- Listener TCP: `4000`
- Frontend (dev): `5173`

