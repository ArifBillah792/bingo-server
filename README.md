# BinGo server

The REST API of BinGo, a smart waste collection and recycling platform. It handles login, collection requests, payments, recycling records, dashboard statistics and the AI assistant.

- Live API: https://bingo-server-two.vercel.app
- Live website: https://bingo-client-iota.vercel.app
- Client repository: https://github.com/ArifBillah792/bingo-client

## Features

- **Login and roles:** Better Auth with email or Google, and a JWT for every private request. The three roles are customer, operator and admin.
- **Own data only:** customers reach only their own requests and payments, and operators only the requests assigned to them.
- **Request workflow:** `REQUESTED → APPROVED → SCHEDULED → COLLECTED → AWAITING_PAYMENT → PAID → COMPLETED`, or `REJECTED` and `CANCELLED` before collection.
- **Fees:** always calculated on the server from the real weight and the price saved with the request.
- **Payments:** SSLCommerz. A payment counts only after the gateway's validation API confirms it, and a request cannot be paid twice.
- **Recycling records:** recyclable and non-recyclable weight must add up to the collected weight.
- **Statistics:** MongoDB aggregation for waste, revenue, areas, recycling centers and request status.
- **AI assistant:** Google Gemini with a request limit per minute.
- In-app notifications and image uploads (ImgBB).

## Tech stack

Node.js, Express 5, JavaScript (ES modules), MongoDB, Mongoose, Better Auth, Zod, SSLCommerz, Google Gemini, ImgBB.

## Run it on your computer

You need Node.js 22 or newer and a MongoDB database that is a replica set, such as MongoDB Atlas.

```bash
git clone https://github.com/ArifBillah792/bingo-server.git
cd bingo-server
npm install
```

Create a `.env` file with the variables below, then create the first admin and start the server:

```bash
npm run seed:admin
npm run dev
```

The API runs on http://localhost:5000. Open http://localhost:5000/api/v1/health to check it.

## Environment variables

| Name | What it is |
|---|---|
| `PORT` | Port of the server. Optional, the default is 5000. |
| `MONGODB_URI` | MongoDB connection string |
| `BETTER_AUTH_SECRET` | Long random text that protects the logins |
| `BETTER_AUTH_URL` | Address of the **client**, for example `http://localhost:3000` |
| `ADMIN_EMAIL` | Email of the first admin, used by `seed:admin` |
| `ADMIN_PASSWORD` | Password of the first admin, at least 8 characters |
| `GOOGLE_CLIENT_ID` | Google login |
| `GOOGLE_CLIENT_SECRET` | Google login. The callback is `<client address>/api/auth/callback/google`. |
| `IMGBB_API_KEY` | Image uploads |
| `SSLCOMMERZ_STORE_ID` | Payments |
| `SSLCOMMERZ_STORE_PASSWORD` | Payments |
| `SSLCOMMERZ_IS_LIVE` | `false` for the sandbox, `true` for real payments |
| `GEMINI_API_KEY` | AI assistant |
| `GEMINI_MODEL` | Optional, to use another Gemini model |

## API overview

All routes start with `/api/v1`. Private routes need `Authorization: Bearer <token>`.

| Routes | Who |
|---|---|
| `/health`, `/categories`, `/areas`, `/assistant/chat` | Everyone |
| `/me`, `/notifications`, `/uploads` | Every logged-in user |
| `/dashboard`, `/requests`, `/payments` | Customer |
| `/operator/dashboard`, `/operator/requests`, `/operator/recycling` | Operator |
| `/admin/...` | Admin |

Better Auth has its own routes under `/api/auth`. SSLCommerz calls `/payments/success`, `/fail`, `/cancel` and `/ipn` without a token.
