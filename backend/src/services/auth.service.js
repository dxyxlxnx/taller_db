import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { prisma } from '../config/db.js';
import { DEFAULT_ROLE_ID, USER_STATES } from '../models/user.model.js';

const SALT_ROUNDS = 10;

const createHttpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

/**
 * Registers a new user in PostgreSQL with a hashed password using Prisma ORM.
 */
export const registerUser = async ({
  role_id,
  id_card,
  username,
  first_name,
  last_name,
  password,
  phone_number,
  email,
}) => {
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const assignedRoleId = role_id ?? DEFAULT_ROLE_ID;

  try {
    const user = await prisma.users.create({
      data: {
        role_id: assignedRoleId,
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
    throw createHttpError(401, 'Invalid email or password.');
  }

  if (userRecord.state !== USER_STATES.ACTIVE) {
    throw createHttpError(403, `Account is not active (current state: ${userRecord.state}).`);
  }

  const isPasswordValid = await bcrypt.compare(password, userRecord.password_hash);
  if (!isPasswordValid) {
    throw createHttpError(401, 'Invalid email or password.');
  }

  const updatedUser = await prisma.users.update({
    where: { id: userRecord.id },
    data: { last_access: new Date() },
    select: { last_access: true },
  });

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
