import bcrypt from 'bcrypt';
import { prisma } from '../config/db.js';
import { USER_STATES } from '../models/user.model.js';
import { getOrSetCache, deleteCache } from './cache.service.js';

export const USERS_CACHE_KEY = 'cache:users:all';

const SALT_ROUNDS = 10;

const USER_PUBLIC_SELECT = {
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
};

const createHttpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const formatUser = ({ role, ...user }) => ({
  ...user,
  role: role?.charge ?? null,
  permission: role?.permission ?? null,
});

/**
 * Retrieves all users with their assigned role (excluding password_hash)
 * using Cache-Aside (Redis with absolute TTL -> PostgreSQL fallback via Prisma).
 */
export const getAllUsers = async () => {
  return getOrSetCache(USERS_CACHE_KEY, async () => {
    const users = await prisma.users.findMany({
      select: USER_PUBLIC_SELECT,
      orderBy: {
        id: 'asc',
      },
    });

    return users.map(formatUser);
  });
};

/**
 * Retrieves the authenticated user's profile by ID (excluding password_hash).
 */
export const getUserProfile = async (userId) => {
  const user = await prisma.users.findUnique({
    where: { id: userId },
    select: USER_PUBLIC_SELECT,
  });

  if (!user) {
    throw createHttpError(404, 'User not found.');
  }

  return formatUser(user);
};

/**
 * Updates allowed profile fields for the authenticated user and refreshes last_update.
 */
export const updateUserProfile = async (
  userId,
  { first_name, last_name, phone_number, username, email }
) => {
  const dataToUpdate = {
    last_update: new Date(),
  };

  if (first_name !== undefined) dataToUpdate.first_name = first_name;
  if (last_name !== undefined) dataToUpdate.last_name = last_name;
  if (phone_number !== undefined) dataToUpdate.phone_number = phone_number;
  if (username !== undefined) dataToUpdate.username = username;
  if (email !== undefined) dataToUpdate.email = email;

  try {
    const updatedUser = await prisma.users.update({
      where: { id: userId },
      data: dataToUpdate,
      select: USER_PUBLIC_SELECT,
    });

    await deleteCache(USERS_CACHE_KEY);

    return formatUser(updatedUser);
  } catch (error) {
    if (error.code === 'P2002') {
      const target = Array.isArray(error.meta?.target) ? error.meta.target.join(', ') : 'unique field';
      throw createHttpError(409, `User with this ${target} already exists.`);
    }
    if (error.code === 'P2025') {
      throw createHttpError(404, 'User not found.');
    }
    throw error;
  }
};

/**
 * Verifies current_password and updates password_hash and last_update for the authenticated user.
 */
export const changeUserPassword = async (userId, { current_password, new_password }) => {
  const userRecord = await prisma.users.findUnique({
    where: { id: userId },
    select: {
      id: true,
      password_hash: true,
    },
  });

  if (!userRecord) {
    throw createHttpError(404, 'User not found.');
  }

  const isCurrentValid = await bcrypt.compare(current_password, userRecord.password_hash);
  if (!isCurrentValid) {
    throw createHttpError(401, 'Current password is incorrect.');
  }

  const newPasswordHash = await bcrypt.hash(new_password, SALT_ROUNDS);

  const updated = await prisma.users.update({
    where: { id: userId },
    data: {
      password_hash: newPasswordHash,
      last_update: new Date(),
    },
    select: {
      id: true,
      email: true,
      last_update: true,
    },
  });

  await deleteCache(USERS_CACHE_KEY);

  return updated;
};

/**
 * Allows an ADMINISTRATOR to create a user with an explicit role_id and optional state.
 */
export const createUserByAdmin = async ({
  role_id,
  id_card,
  username,
  first_name,
  last_name,
  password,
  phone_number,
  email,
  state,
}) => {
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  try {
    const user = await prisma.users.create({
      data: {
        role_id,
        id_card,
        username,
        first_name,
        last_name,
        password_hash: passwordHash,
        phone_number: phone_number || null,
        email,
        state: state ?? USER_STATES.ACTIVE,
      },
      select: USER_PUBLIC_SELECT,
    });

    await deleteCache(USERS_CACHE_KEY);

    return formatUser(user);
  } catch (error) {
    if (error.code === 'P2002') {
      const target = Array.isArray(error.meta?.target) ? error.meta.target.join(', ') : 'unique field';
      throw createHttpError(409, `User with this ${target} already exists.`);
    }
    if (error.code === 'P2003') {
      throw createHttpError(400, 'Invalid role_id provided.');
    }
    throw error;
  }
};

/**
 * Allows an ADMINISTRATOR to update another user's state and refreshes last_update.
 */
export const updateUserState = async (targetUserId, requestingUserId, state) => {
  if (Number(targetUserId) === Number(requestingUserId)) {
    throw createHttpError(400, 'Administrators cannot change their own account state.');
  }

  try {
    const updatedUser = await prisma.users.update({
      where: { id: Number(targetUserId) },
      data: {
        state,
        last_update: new Date(),
      },
      select: USER_PUBLIC_SELECT,
    });

    await deleteCache(USERS_CACHE_KEY);

    return formatUser(updatedUser);
  } catch (error) {
    if (error.code === 'P2025') {
      throw createHttpError(404, 'User not found.');
    }
    throw error;
  }
};
