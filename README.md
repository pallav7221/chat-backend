# Chat Backend

REST API for 1:1 and group chats.

- **Users / chats / memberships** → PostgreSQL (via Sequelize)
- **Messages, read receipts, last seen** → Firebase Firestore

Built with Node.js, Express and TypeScript (strict mode).

## Setup

Requirements: Node 18+, PostgreSQL 13+, a Firebase project (or the Firestore emulator).

```bash
npm install
cp .env.example .env        # fill in DB + Firebase credentials
npm run migrate             # creates tables
npm run seed                # optional, inserts 4 test users and prints their ids
npm run dev
```

Server runs on `http://localhost:4000` by default.

### Firebase credentials

Go to Firebase console → Project settings → Service accounts → Generate new private key,
then copy `project_id`, `client_email` and `private_key` into `.env`. Keep the `\n`
sequences in the private key, they're converted at startup.

To work offline, run `firebase emulators:start --only firestore` and set
`FIRESTORE_EMULATOR_HOST=localhost:8080`. No credentials needed in that case.

### Scripts

| Script | What it does |
|---|---|
| `npm run dev` | start with watch mode (tsx) |
| `npm run build` | compile to `dist/` |
| `npm start` | run compiled build |
| `npm run migrate` | apply SQL files in `src/db/migrations` |
| `npm run seed` | insert sample users |
| `npm run typecheck` | `tsc --noEmit` |

## Project structure

```
src/
  config/         env validation, sequelize instance, firebase admin
  models/         sequelize models + associations
  repositories/   relational data access
  services/       business rules (chat + message logic)
  controllers/    request parsing / responses
  routes/
  validators/     zod schemas
  middleware/     error handling
  db/migrations/  schema SQL
  scripts/        migrate, seed
```

## Data model

**PostgreSQL**

- `users (id, name, email, created_at)`
- `chats (id, type, name, direct_key, created_by, last_message_at, ...)`
- `chat_members (chat_id, user_id, role, joined_at)`

`direct_key` is the two user ids sorted and joined (`a:b`). It has a unique constraint,
so two concurrent "create chat" calls for the same pair can't produce duplicate chats.

**Firestore**

```
chats/{chatId}                        { lastSeq, lastMessageId, updatedAt }
chats/{chatId}/messages/{messageId}   { senderId, text, seq, createdAt, editedAt, deleted, readBy: { [userId]: timestamp } }
chats/{chatId}/lastSeen/{userId}      { messageId, seq, updatedAt }
```

### Notes on ordering

Each message gets a per-chat `seq`, assigned in a Firestore transaction along with
`createdAt` (server timestamp). Messages are ordered by `seq`, which matches timestamp
order but never ties, and it makes cursor pagination simple (`?before=<seq>`).

The same `seq` is used for last seen — the pointer only moves forward, so a late or
out-of-order request from a client can't move it back to an older message.

Only single-field queries are used, so no composite Firestore indexes are required.

## API

All bodies are JSON. Ids for users and chats are UUIDs. Errors come back as
`{ "error": "...", "details": ... }` with a matching status code (400 / 403 / 404 / 409).

### Users

| Method | Path | Body |
|---|---|---|
| POST | `/user` | `{ name, email }` |
| GET | `/user` | – |
| GET | `/user/:userId` | – |
| GET | `/user/:userId/chats` | – |

### Chats

| Method | Path | Body |
|---|---|---|
| POST | `/chat/create` | `{ userAId, userBId }` → `{ chatId, created }` |
| GET | `/chat/:chatId` | – (chat + members with roles) |

### Messages

| Method | Path | Body / Query |
|---|---|---|
| POST | `/chat/:chatId/message/send` | `{ senderId, text }` |
| GET | `/chat/:chatId/messages` | `?limit=50&before=<seq>&userId=<optional>` |
| POST | `/chat/:chatId/message/:messageId/read` | `{ userId }` |
| POST | `/chat/:chatId/lastseen` | `{ userId, messageId }` |
| GET | `/chat/:chatId/lastseen` | – |

### Bonus: group chats

| Method | Path | Body |
|---|---|---|
| POST | `/chat/group` | `{ name, createdBy, memberIds[] }` |
| PATCH | `/chat/:chatId` | `{ requestedBy, name }` (admin only) |
| POST | `/chat/:chatId/members` | `{ requestedBy, userIds[] }` (admin only) |
| DELETE | `/chat/:chatId/members/:userId` | `{ requestedBy }` (admin, or self to leave) |

The creator becomes admin. If the last admin leaves, the oldest remaining member is
promoted. When the last member leaves, the group is deleted.

### Bonus: edit / delete message

| Method | Path | Body |
|---|---|---|
| PATCH | `/chat/:chatId/message/:messageId` | `{ senderId, text }` |
| DELETE | `/chat/:chatId/message/:messageId` | `{ senderId }` |

Only the sender can edit or delete. Delete is a soft delete (`deleted: true`, text
cleared) so ordering, receipts and last-seen pointers stay consistent.

## Example

```bash
# create a direct chat
curl -X POST localhost:4000/chat/create -H 'Content-Type: application/json' \
  -d '{"userAId":"<uuid-1>","userBId":"<uuid-2>"}'

# send a message
curl -X POST localhost:4000/chat/<chatId>/message/send -H 'Content-Type: application/json' \
  -d '{"senderId":"<uuid-1>","text":"hey, are we still on for tomorrow?"}'

# fetch messages
curl 'localhost:4000/chat/<chatId>/messages?limit=50'

# mark as read + update last seen
curl -X POST localhost:4000/chat/<chatId>/message/<messageId>/read -H 'Content-Type: application/json' \
  -d '{"userId":"<uuid-2>"}'
curl -X POST localhost:4000/chat/<chatId>/lastseen -H 'Content-Type: application/json' \
  -d '{"userId":"<uuid-2>","messageId":"<messageId>"}'
```

## Things I'd add next

- Auth (JWT / Firebase Auth) — right now the acting user comes from the request body
- Realtime delivery via Firestore listeners or websockets
- Integration tests against Postgres + Firestore emulator
- Rate limiting on message send
