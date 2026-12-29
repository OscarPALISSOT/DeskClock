import type { Sql } from 'postgres';
import type { Office } from '../schemas/office.schema.js';
import type { User } from '../schemas/user.schema.js';

export async function getUserWithOffices(db: Sql, userId: string) {
  const [user] = await db<User[]>`
    SELECT id, email, role, weekly_goal, created_at
    FROM users
    WHERE id = ${userId}
  `;

  if (!user) return null;

  // Array kept ready for multi-office (premium); one element for now.
  const offices = await db<Office[]>`
    SELECT *
    FROM offices
    WHERE user_id = ${userId}
  `;

  return { ...user, offices };
}
