import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp, cleanDb, seedUserWithToken } from './setup.js';

type App = Awaited<ReturnType<typeof buildApp>>;

describe('Me', () => {
  let app: App;
  let token: string;
  let userId: string;

  beforeAll(async () => {
    app = await buildApp();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await cleanDb(app);
    const seeded = await seedUserWithToken(app);
    token = seeded.token;
    userId = seeded.user.id;
  });

  const auth = (t: string) => ({ authorization: `Bearer ${t}` });

  // GET /me
  describe('GET /v1/me', () => {
    it('should return the user with an empty offices array and no weekly goal', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/v1/me',
        headers: auth(token),
      });

      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.id).toBe(userId);
      expect(body.weekly_goal).toBeNull();
      expect(body.offices).toEqual([]);
    });

    it('should not expose the password hash', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/v1/me',
        headers: auth(token),
      });

      expect(res.json()).not.toHaveProperty('password_hash');
    });

    it('should return the user office in the offices array', async () => {
      await app.inject({
        method: 'POST',
        url: '/v1/offices',
        headers: auth(token),
        payload: { label: 'HQ', latitude: 45.188323, longitude: 5.712538 },
      });

      const res = await app.inject({
        method: 'GET',
        url: '/v1/me',
        headers: auth(token),
      });

      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.offices).toHaveLength(1);
      expect(body.offices[0].label).toBe('HQ');
    });

    it('should return 401 without token', async () => {
      const res = await app.inject({ method: 'GET', url: '/v1/me' });
      expect(res.statusCode).toBe(401);
    });
  });

  // PATCH /me
  describe('PATCH /v1/me', () => {
    it('should set the weekly goal and return the updated user', async () => {
      const res = await app.inject({
        method: 'PATCH',
        url: '/v1/me',
        headers: auth(token),
        payload: { weeklyGoal: 2400 },
      });

      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.id).toBe(userId);
      expect(body.weekly_goal).toBe(2400);
      expect(body.offices).toEqual([]);
    });

    it('should persist the weekly goal', async () => {
      await app.inject({
        method: 'PATCH',
        url: '/v1/me',
        headers: auth(token),
        payload: { weeklyGoal: 2400 },
      });

      const res = await app.inject({
        method: 'GET',
        url: '/v1/me',
        headers: auth(token),
      });

      expect(res.json().weekly_goal).toBe(2400);
    });

    it('should clear the weekly goal when null is sent', async () => {
      await app.inject({
        method: 'PATCH',
        url: '/v1/me',
        headers: auth(token),
        payload: { weeklyGoal: 2400 },
      });

      const res = await app.inject({
        method: 'PATCH',
        url: '/v1/me',
        headers: auth(token),
        payload: { weeklyGoal: null },
      });

      expect(res.statusCode).toBe(200);
      expect(res.json().weekly_goal).toBeNull();
    });

    it('should return 400 on an empty body', async () => {
      const res = await app.inject({
        method: 'PATCH',
        url: '/v1/me',
        headers: auth(token),
        payload: {},
      });
      expect(res.statusCode).toBe(400);
    });

    it.each([
      ['zero', 0],
      ['negative', -60],
      ['a decimal', 1.5],
      ['above one week', 10081],
      ['a string', '2400'],
    ])('should return 400 if weeklyGoal is %s', async (_label, value) => {
      const res = await app.inject({
        method: 'PATCH',
        url: '/v1/me',
        headers: auth(token),
        payload: { weeklyGoal: value },
      });
      expect(res.statusCode).toBe(400);
    });

    it('should accept the upper bound of 10080 minutes', async () => {
      const res = await app.inject({
        method: 'PATCH',
        url: '/v1/me',
        headers: auth(token),
        payload: { weeklyGoal: 10080 },
      });
      expect(res.statusCode).toBe(200);
      expect(res.json().weekly_goal).toBe(10080);
    });

    it('should return 400 on unknown fields (no privilege escalation)', async () => {
      const res = await app.inject({
        method: 'PATCH',
        url: '/v1/me',
        headers: auth(token),
        payload: { role: 'tester' },
      });
      expect(res.statusCode).toBe(400);

      const me = await app.inject({
        method: 'GET',
        url: '/v1/me',
        headers: auth(token),
      });
      expect(me.json().role).toBe('user');
    });

    it('should not modify another user', async () => {
      const { token: otherToken } = await seedUserWithToken(app);

      await app.inject({
        method: 'PATCH',
        url: '/v1/me',
        headers: auth(token),
        payload: { weeklyGoal: 2400 },
      });

      const res = await app.inject({
        method: 'GET',
        url: '/v1/me',
        headers: auth(otherToken),
      });
      expect(res.json().weekly_goal).toBeNull();
    });

    it('should return 401 without token', async () => {
      const res = await app.inject({
        method: 'PATCH',
        url: '/v1/me',
        payload: { weeklyGoal: 2400 },
      });
      expect(res.statusCode).toBe(401);
    });
  });

  // DELETE /me
  describe('DELETE /v1/me', () => {
    const countRows = async (table: string, column: string, id: string) => {
      const [row] = await app.db<{ count: number }[]>`
        SELECT count(*)::int AS count
        FROM ${app.db(table)}
        WHERE ${app.db(column)} = ${id}
      `;
      return row.count;
    };

    it('should delete the user and return 204', async () => {
      const res = await app.inject({
        method: 'DELETE',
        url: '/v1/me',
        headers: auth(token),
      });

      expect(res.statusCode).toBe(204);
      expect(await countRows('users', 'id', userId)).toBe(0);
    });

    it('should cascade to offices, work sessions and refresh tokens', async () => {
      await app.inject({
        method: 'POST',
        url: '/v1/offices',
        headers: auth(token),
        payload: { label: 'HQ', latitude: 45.188323, longitude: 5.712538 },
      });
      await app.db`
        INSERT INTO work_sessions (user_id, started_at, ended_at)
        VALUES (${userId}, now() - interval '2 hours', now() - interval '1 hour')
      `;
      await app.db`
        INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
        VALUES (${userId}, ${`hash-${userId}`}, now() + interval '7 days')
      `;

      const res = await app.inject({
        method: 'DELETE',
        url: '/v1/me',
        headers: auth(token),
      });
      expect(res.statusCode).toBe(204);

      expect(await countRows('offices', 'user_id', userId)).toBe(0);
      expect(await countRows('work_sessions', 'user_id', userId)).toBe(0);
      expect(await countRows('refresh_tokens', 'user_id', userId)).toBe(0);
    });

    it('should not delete another user data', async () => {
      const { token: otherToken, user: other } = await seedUserWithToken(app);
      await app.inject({
        method: 'POST',
        url: '/v1/offices',
        headers: auth(otherToken),
        payload: { label: 'Other HQ', latitude: 48.8566, longitude: 2.3522 },
      });

      await app.inject({
        method: 'DELETE',
        url: '/v1/me',
        headers: auth(token),
      });

      expect(await countRows('users', 'id', other.id)).toBe(1);
      expect(await countRows('offices', 'user_id', other.id)).toBe(1);
    });

    it('should return 404 on GET /me with the token of a deleted user', async () => {
      await app.inject({
        method: 'DELETE',
        url: '/v1/me',
        headers: auth(token),
      });

      const res = await app.inject({
        method: 'GET',
        url: '/v1/me',
        headers: auth(token),
      });
      expect(res.statusCode).toBe(404);
    });

    it('should return 404 when deleting an already deleted user', async () => {
      await app.inject({
        method: 'DELETE',
        url: '/v1/me',
        headers: auth(token),
      });

      const res = await app.inject({
        method: 'DELETE',
        url: '/v1/me',
        headers: auth(token),
      });
      expect(res.statusCode).toBe(404);
    });

    it('should return 401 without token', async () => {
      const res = await app.inject({ method: 'DELETE', url: '/v1/me' });
      expect(res.statusCode).toBe(401);
    });
  });
});
