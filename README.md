This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Database

Configure `.env` and `.env.local` using `.env.example`, then run
`npx prisma migrate deploy` and `npm run db:seed` against a test database.
The seed inserts the local demonstration data once and refuses to overwrite an
existing community. Posts whose category was removed are assigned to Général.
Like counts are limited by the number of available demonstration users.

## Authentication

Set `SANTU_COMMUNITY_ID`, `NEXT_PUBLIC_COMMUNITY_ID`, `BETTER_AUTH_URL` and a
unique random `BETTER_AUTH_SECRET` in the local environment. The URL must be the
public origin of the application. New accounts join the configured community.
Sessions expire after 24 hours of inactivity; interaction renews the session.
Email addresses are not verified and password recovery is not available.
The demonstration users created by the seed have no passwords and cannot log in.

To create the first administrator, set `SANTU_BOOTSTRAP_PASSWORD` temporarily in
`.env.local`, run `npm run admin:create -- ADMIN_EMAIL`, then remove that
variable from the file. The command refuses to modify an existing account.
Do not use a password that has been shared in a chat. Configure the auth URL and
secret separately in every deployment, and keep the secret private.
The auth rate limiter uses a shared database-backed bucket unless a trusted
deployment proxy is configured; do not trust client-supplied IP headers.

The integration tests create and delete a temporary account and post in the
configured database. With the environment variables loaded, run
`npm run test:integration` only against a dedicated test database containing
the seeded community.

## Client data

Frontend reads use TanStack Query. Query keys and query functions are defined in
`src/lib/queries.ts`; shared community and profile data are reused across pages.
Mutations update the affected cache, and the cache is cleared on sign-out.
Use `Loader` for accessible loading states, optionally wrapping a skeleton.

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
