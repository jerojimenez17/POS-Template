# Stock.ia: Modern Point of Sale System

A multi-tenant Point of Sale and inventory management frontend built with
Next.js, React and a FastAPI backend.

The frontend owns presentation, session UX and thin Server Action adapters. The
FastAPI POS API owns persistence, tenancy, billing and fiscal authority. There
is no database client in this repository.

---

## Technical Stack

**Frontend**
- Next.js 16 App Router and React 19
- TypeScript strict mode
- Tailwind CSS v4 and Radix UI primitives
- React Server Components and Server Actions as API adapters
- React Hook Form and Zod
- Pusher WebSockets
- `@zxing/browser`, `html2canvas` and `jspdf` for scanners and receipts

**Backend**
- FastAPI POS API (`POS_API_URL`)
- PostgreSQL, migrations, seeds and transactions owned by the API
- API-issued JWT and server-to-server bridge for frontend reads/writes
- API-owned ARCA/AFIP issuance and credit notes

**Authentication**
- NextAuth.js v5 with JWT sessions
- Credentials validated by `POST /auth/login`
- OAuth resolved through `/auth/bridge` + `/auth/me`
- No Prisma adapter and no local user database

---

## Engineering Highlights

### Multi-tenant by API contract
Every business read and write goes through the API. Tenant scoping comes from
the API token, never from a client-supplied business ID.

### Server Actions as adapters
Server Actions validate input, call the API, map DTOs to existing component
shapes and revalidate UI caches. They do not contain SQL, ORM models or fiscal
authority.

### API-owned billing
Sales, credit notes, payment vouchers and ARCA data are issued and persisted by
the API. The frontend only requests operations and renders the result.

### Real-time updates
Pusher synchronizes cash-register, stock and order state between terminals.

---

## API Surface Used by the Frontend

- `/auth/login`, `/auth/bridge`, `/auth/me`
- `/businesses/me`, `/businesses/me/settings`, `/businesses/me/entitlements`
- `/businesses/me/daily-usage`
- `/products`, `/categories`, `/brands`, `/subcategories`, `/suppliers`
- `/clients`, `/unpaid-orders`, `/quotations`
- `/sales`, `/fiscal`, `/payment-vouchers`
- `/users`, `/admin`
- `/public/*`

---

## Getting Started

### Prerequisites
- Node.js 22+
- A running FastAPI POS API
- Pusher account for WebSockets
- OAuth credentials if social login is needed

### Installation

```bash
npm install
cp .env.example .env
```

Configure at least:

- `POS_API_URL`, for example `http://localhost:8000/api/v1`
- `POS_API_INTERNAL_KEY`
- `AUTH_SECRET` (`npx auth secret`)
- Pusher credentials
- OAuth credentials when enabled

### Run

```bash
npm run dev
```

Open `http://localhost:3000`.

### Verify

```bash
npx tsc --noEmit
npm test
npm run build
```

Database migrations and seeds are run in the API repository, not here.

---

## Contact

Email: jerojimenez98@gmail.com
Portfolio: https://portfolio-jeronimo-jimenez.vercel.app/
