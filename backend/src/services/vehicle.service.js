import { prisma } from '../config/db.js';
import { getOrSetCache, deleteCache } from './cache.service.js';

export const VEHICLES_CACHE_KEY = 'cache:vehicles:all';
const getVehicleCacheKey = (plate) => `cache:vehicles:${plate}`;

const createHttpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const VEHICLE_SELECT = {
  plate: true,
  model_id: true,
  year: true,
  color: true,
  model: {
    select: {
      name: true,
      category: true,
      brand: {
        select: {
          id: true,
          name: true,
          country_origin: true,
        },
      },
    },
  },
};

const formatVehicle = ({ model, ...vehicle }) => ({
  ...vehicle,
  model_name: model?.name ?? null,
  category: model?.category ?? null,
  brand_id: model?.brand?.id ?? null,
  brand_name: model?.brand?.name ?? null,
  country_origin: model?.brand?.country_origin ?? null,
});

/**
 * Retrieves all registered vehicles using Cache-Aside (Redis -> PostgreSQL fallback).
 */
export const getAllVehicles = async () => {
  return getOrSetCache(VEHICLES_CACHE_KEY, async () => {
    const vehicles = await prisma.vehicle.findMany({
      select: VEHICLE_SELECT,
      orderBy: { plate: 'asc' },
    });

    return vehicles.map(formatVehicle);
  });
};

/**
 * Retrieves a single vehicle by plate using per-key Cache-Aside in Redis.
 */
export const getVehicleByPlate = async (plate) => {
  const normalizedPlate = String(plate).trim().toUpperCase();

  return getOrSetCache(getVehicleCacheKey(normalizedPlate), async () => {
    const vehicle = await prisma.vehicle.findFirst({
      where: {
        plate: {
          equals: normalizedPlate,
          mode: 'insensitive',
        },
      },
      select: VEHICLE_SELECT,
    });

    if (!vehicle) {
      throw createHttpError(404, `Vehicle with plate "${normalizedPlate}" not found.`);
    }

    return formatVehicle(vehicle);
  });
};

/**
 * Registers a new vehicle in PostgreSQL and invalidates the vehicles list cache.
 */
export const createVehicle = async ({ plate, model_id, year, color }) => {
  const normalizedPlate = String(plate).trim().toUpperCase();

  try {
    const vehicle = await prisma.vehicle.create({
      data: {
        plate: normalizedPlate,
        model_id,
        year: year ?? null,
        color: color || null,
      },
      select: VEHICLE_SELECT,
    });

    await deleteCache(VEHICLES_CACHE_KEY);
    await deleteCache(getVehicleCacheKey(normalizedPlate));
    return formatVehicle(vehicle);
  } catch (error) {
    if (error.code === 'P2002') {
      throw createHttpError(409, `Vehicle with plate "${normalizedPlate}" already exists.`);
    }
    if (error.code === 'P2003') {
      throw createHttpError(400, 'Invalid model_id provided.');
    }
    throw error;
  }
};

/**
 * Updates vehicle attributes by plate and invalidates both list and item caches.
 */
export const updateVehicle = async (plate, { model_id, year, color }) => {
  const normalizedPlate = String(plate).trim().toUpperCase();

  const existing = await prisma.vehicle.findFirst({
    where: {
      plate: {
        equals: normalizedPlate,
        mode: 'insensitive',
      },
    },
    select: { plate: true },
  });

  if (!existing) {
    throw createHttpError(404, `Vehicle with plate "${normalizedPlate}" not found.`);
  }

  const dataToUpdate = {};
  if (model_id !== undefined) dataToUpdate.model_id = model_id;
  if (year !== undefined) dataToUpdate.year = year;
  if (color !== undefined) dataToUpdate.color = color;

  try {
    const updated = await prisma.vehicle.update({
      where: { plate: existing.plate },
      data: dataToUpdate,
      select: VEHICLE_SELECT,
    });

    await deleteCache(VEHICLES_CACHE_KEY);
    await deleteCache(getVehicleCacheKey(normalizedPlate));
    return formatVehicle(updated);
  } catch (error) {
    if (error.code === 'P2003') {
      throw createHttpError(400, 'Invalid model_id provided.');
    }
    throw error;
  }
};
