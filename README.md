# Service Desk

A shop app for work orders, parts, and purchase orders. One person creates the shop and names it. Other phones join with the shop code.

The code lives in GitHub. Vercel runs the app. Neon stores the shop data. Do not put the database link or any password into the app screens or into this repository.

## Set it up

Make the accounts in this order.

1. **GitHub.** Put this code in a private repository.
2. **Neon.** Create a project and copy the Postgres connection string. Keep it private.
3. **Vercel.** Import the GitHub repository. Before the first deploy, open the project settings and add:

| Name | Value |
| --- | --- |
| `DATABASE_URL` | The Neon connection string |
| `BETTER_AUTH_SECRET` | A long random password you make up. It keeps people signed in. |
| `BETTER_AUTH_URL` | The public site address, such as `https://your-app.vercel.app` |

Vercel builds the app and applies the database tables from `migrations/` on that deploy. After it is live, sign in with email and password, then create the shop and name it. The shop starts empty.

A later push to GitHub can redeploy the app. The work orders stay in Neon.

## What not to do

- Do not commit `.env` or the Neon connection string.
- Do not add a screen that asks a shop user for a Neon or Vercel link. That link is the key to every shop on that database.
- The Google and X buttons in this code call a Grok sign-in service. They will not work on your own site. Use email and password.

## Run it on your computer

```bash
npm install
npm run dev
```

Without `DATABASE_URL`, the app uses a temporary local database so you can try the screens. That data is not the Neon database and is not shared between phones.
