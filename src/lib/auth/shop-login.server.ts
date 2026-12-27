import { hashPassword } from "better-auth/crypto";
import { getSql, withTransaction } from "@/lib/db";
import { passwordError } from "@/lib/shop/access";

export type NewLogin = {
  name: string;
  email: string;
  password: string;
};

export async function createCredentialUser(input: NewLogin): Promise<string> {
  const email = input.email.trim().toLowerCase();
  const name = input.name.trim();
  if (name.length < 2) throw new Error("Enter a name.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 160) throw new Error("Enter a valid email.");
  if (input.password.length < 8 || input.password.length > 128) throw new Error("Use at least 8 characters.");
  const hash = await hashPassword(input.password);
  const sql = await getSql();
  const existing = await sql<{ id: string }>`select id from "user" where lower(email) = ${email} limit 1`;
  if (existing[0]) {
    const userId = existing[0].id;
    const membership = await sql<{ shop_id: string }>`select shop_id from shop_members where user_id = ${userId} limit 1`;
    if (membership[0]) throw new Error("That email is already a login.");
    await sql`update "user" set name = ${name}, "updatedAt" = now() where id = ${userId}`;
    const accounts = await sql<{ id: string }>`
      select id from "account" where "userId" = ${userId} and "providerId" = 'credential' limit 1
    `;
    if (accounts[0]) {
      await sql`update "account" set password = ${hash}, "updatedAt" = now() where id = ${accounts[0].id}`;
    } else {
      await sql`
        insert into "account" ("id", "accountId", "providerId", "userId", "password", "createdAt", "updatedAt")
        values (${crypto.randomUUID()}, ${userId}, 'credential', ${userId}, ${hash}, now(), now())
      `;
    }
    return userId;
  }
  const userId = crypto.randomUUID();
  const accountId = crypto.randomUUID();
  await sql`
    insert into "user" ("id", "name", "email", "emailVerified", "createdAt", "updatedAt")
    values (${userId}, ${name}, ${email}, true, now(), now())
  `;
  await sql`
    insert into "account" ("id", "accountId", "providerId", "userId", "password", "createdAt", "updatedAt")
    values (${accountId}, ${userId}, 'credential', ${userId}, ${hash}, now(), now())
  `;
  return userId;
}

export async function setCredentialPassword(userId: string, password: string): Promise<void> {
  const problem = passwordError(password);
  if (problem) throw new Error(problem);
  const hash = await hashPassword(password);
  const sql = await getSql();
  const accounts = await sql<{ id: string }>`
    select id from "account" where "userId" = ${userId} and "providerId" = 'credential' limit 1
  `;
  if (accounts[0]) {
    await sql`update "account" set password = ${hash}, "updatedAt" = now() where id = ${accounts[0].id}`;
  } else {
    await sql`
      insert into "account" ("id", "accountId", "providerId", "userId", "password", "createdAt", "updatedAt")
      values (${crypto.randomUUID()}, ${userId}, 'credential', ${userId}, ${hash}, now(), now())
    `;
  }
  await sql`delete from "session" where "userId" = ${userId}`;
}

export async function claimFirstOwner(input: NewLogin): Promise<void> {
  const email = input.email.trim().toLowerCase();
  const name = input.name.trim();
  if (name.length < 2) throw new Error("Enter a name.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 160) throw new Error("Enter a valid email.");
  if (input.password.length < 8 || input.password.length > 128) throw new Error("Use at least 8 characters.");
  const hash = await hashPassword(input.password);
  const userId = crypto.randomUUID();
  const accountId = crypto.randomUUID();
  await withTransaction(async (sql) => {
    await sql`lock table "user" in exclusive mode`;
    const rows = await sql<{ n: unknown }>`select count(*)::int as n from "user"`;
    if (Number(rows[0]?.n ?? 0) > 0) throw new Error("The shop login already exists. Sign in.");
    await sql`
      insert into "user" ("id", "name", "email", "emailVerified", "createdAt", "updatedAt")
      values (${userId}, ${name}, ${email}, true, now(), now())
    `;
    await sql`
      insert into "account" ("id", "accountId", "providerId", "userId", "password", "createdAt", "updatedAt")
      values (${accountId}, ${userId}, 'credential', ${userId}, ${hash}, now(), now())
    `;
  });
}
