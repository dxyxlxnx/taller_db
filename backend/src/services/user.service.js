import { prisma } from '../config/db.js';
import { getOrSetCache } from './cache.service.js';

export const USERS_CACHE_KEY = 'cache:users:all';

/**
 * Retrieves all users with their assigned role (excluding password_hash)
 * using Cache-Aside (Redis with absolute TTL -> PostgreSQL fallback via Prisma).
 */
export const getAllUsers = async () => {
  return getOrSetCache(USERS_CACHE_KEY, async () => {
    const users = await prisma.users.findMany({
      select: {
        id: true,
        role_id: true,
        id_card: true,
        username: true,
        first_name: true,
        last_name: true,
        phone_number: true,
        email: true,
        state: true,
        creation_date: true,
        last_access: true,
        last_update: true,
        role: {
          select: {
            charge: true,
            permission: true,
          },
        },
      },
      orderBy: {
        id: 'asc',
      },
    });

    return users.map(({ role, ...user }) => ({
      ...user,
      role: role?.charge ?? null,
      permission: role?.permission ?? null,
    }));
  });
};
