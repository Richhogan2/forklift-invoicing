# Service Desk

A shop app for work orders, parts, and purchase orders. One database holds one shop. The first person creates the administrator login and names the shop. That person adds every other email and password. People do not register themselves. Another administrator has the same rights, including financials and logins. The shop always keeps at least one administrator.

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

Vercel builds the app and applies the database tables from `migrations/` on that deploy. On an empty database, the sign-in screen lets you create the administrator login, then name the one shop. After that, add other people from shop settings. You can give someone the administrator role, change a password, or remove a login there. A second company needs its own Neon database and its own copy of the app.

A later push to GitHub can redeploy the app. The work orders stay in Neon.

## What not to do

- Do not commit `.env` or the Neon connection string.
- Do not add a screen that asks a shop user for a Neon or Vercel link. That link is the key to every shop on that database.
- Sign-in is the email and password made on the site.

## Run it on your computer

```bash
npm install
npm run dev
```

Without `DATABASE_URL`, the app uses a temporary local database so you can try the screens. That data is not the Neon database and is not shared between phones.
