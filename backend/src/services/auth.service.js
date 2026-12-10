import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { prisma } from '../config/db.js';
import { createMailTransporter, sendPasswordRecoveryEmail } from '../config/mailer.js';
import { DEFAULT_ROLE_ID, USER_STATES } from '../models/user.model.js';
import { generateTemporaryPassword } from '../utils/password.util.js';
import { deleteCache, setCache } from './cache.service.js';
import { getJwtBlacklistKey } from '../middleware/auth.middleware.js';
import { USERS_CACHE_KEY } from './user.service.js';

const SALT_ROUNDS = 10;

const createHttpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

/**
 * Registers a new customer in PostgreSQL with a hashed password using Prisma ORM.
 * Public registration always assigns DEFAULT_ROLE_ID (CUSTOMER).
 */
export const registerUser = async ({
  id_card,
  username,
  first_name,
  last_name,
  password,
  phone_number,
  email,
}) => {
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  try {
    const user = await prisma.users.create({
      data: {
        role_id: DEFAULT_ROLE_ID,
        id_card,
        username,
        first_name,
        last_name,
        password_hash: passwordHash,
        phone_number: phone_number || null,
        email,
        state: USER_STATES.ACTIVE,
      },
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
      },
    });

    await deleteCache(USERS_CACHE_KEY);

    return user;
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
 * Authenticates a user by email and password, updates last_access, and issues a JWT.
 */
export const loginUser = async ({ email, password }) => {
  const userRecord = await prisma.users.findUnique({
    where: { email },
    include: {
      role: {
        select: {
          charge: true,
          permission: true,
        },
      },
    },
  });

  if (!userRecord || !userRecord.role) {
    throw createHttpError(401, 'Invalid credentials.');
  }

  const isPasswordValid = await bcrypt.compare(password, userRecord.password_hash);
  if (!isPasswordValid) {
    throw createHttpError(401, 'Invalid credentials.');
  }

  if (userRecord.state !== USER_STATES.ACTIVE) {
    throw createHttpError(403, `Account is not active (current state: ${userRecord.state}).`);
  }

  const updatedUser = await prisma.users.update({
    where: { id: userRecord.id },
    data: { last_access: new Date() },
    select: { last_access: true },
  });

  await deleteCache(USERS_CACHE_KEY);

  const tokenPayload = {
    id: userRecord.id,
    username: userRecord.username,
    role: userRecord.role.charge,
  };

  const token = jwt.sign(tokenPayload, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '8h',
  });

  const { password_hash, role, ...userBase } = userRecord;

  return {
    token,
    user: {
      ...userBase,
      role: role.charge,
      permission: role.permission,
      last_access: updatedUser.last_access,
    },
  };
};

/**
 * Validates that an active user exists for the provided email, generates a new
 * temporary password, updates password_hash in PostgreSQL, and sends the email.
 */
export const recoverPassword = async ({ email }, transporter) => {
  const userRecord = await prisma.users.findUnique({
    where: { email },
    select: {
      id: true,
      first_name: true,
      email: true,
      state: true,
    },
  });

  if (!userRecord) {
    throw createHttpError(404, 'No user found with the provided email.');
  }

  if (userRecord.state !== USER_STATES.ACTIVE) {
    throw createHttpError(403, `Account is not active (current state: ${userRecord.state}).`);
  }

  const mailTransporter = transporter ?? createMailTransporter();
  const newPassword = generateTemporaryPassword(10);
  const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);

  const result = await prisma.$transaction(
    async (tx) => {
      const updatedUser = await tx.users.update({
        where: { id: userRecord.id },
        data: {
          password_hash: passwordHash,
          last_update: new Date(),
        },
        select: {
          email: true,
          last_update: true,
        },
      });

      await sendPasswordRecoveryEmail(
        {
          to: userRecord.email,
          firstName: userRecord.first_name,
          newPassword,
        },
        mailTransporter
      );

      return updatedUser;
    },
    { maxWait: 5000, timeout: 20000 }
  );

  await deleteCache(USERS_CACHE_KEY);

  return result;
};

/**
 * Revokes an active JWT by storing it in Redis blacklist until its natural expiration (exp).
 */
export const logoutUser = async ({ token, tokenExp }) => {
  const nowSeconds = Math.floor(Date.now() / 1000);
  const remainingSeconds = tokenExp ? Math.max(1, tokenExp - nowSeconds) : 28800;

  const stored = await setCache(
    getJwtBlacklistKey(token),
    { revokedAt: new Date().toISOString() },
    remainingSeconds
  );

  return {
    revoked: stored,
    expires_in_seconds: remainingSeconds,
  };
};
