import type { FastifyInstance } from 'fastify';
import { updateUserSchema, type User } from '../schemas/user.schema.js';
import { camelToSnakeCase } from '../libs/utils.js';
import { getUserWithOffices } from '../libs/user.js';

export default async function meRoutes(app: FastifyInstance) {
  app.addHook('onRequest', app.authenticate);

  // GET /me
  app.get('/', async (request, reply) => {

    const result = await getUserWithOffices(app.db, request.user.sub);

    if (!result) {
      return reply.status(404).send({ error: 'User not found' });
    }

    return reply.send(result);
  });

  // PATCH /me
  app.patch('/', async (request, reply) => {
    const userId = request.user.sub;
    const body = updateUserSchema.parse(request.body);

    const columns = Object.fromEntries(
      Object.entries(body).map(([key, value]) => [camelToSnakeCase(key), value]),
    );

    await app.db<User[]>`
      UPDATE users
      SET ${app.db(columns)}
      WHERE id = ${userId}
    `;

    const result = await getUserWithOffices(app.db, userId);

    if (!result) {
      return reply.status(404).send({ error: 'User not found' });
    }

    return reply.send(result);
  });

  //DELETE /me
  app.delete('/', async (request, reply) => {
    const userId = request.user.sub;

    const [deletedId] = await app.db<User[]>`
      DELETE 
      FROM users
      WHERE id = ${userId}
      RETURNING id
    `;

    if (!deletedId) {
      return reply.status(404).send({ error: 'User not found' });
    }

    return reply.status(204).send()
  });
}
