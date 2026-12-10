import { prisma } from '../config/db.js';
import { getOrSetCache, deleteCache } from './cache.service.js';

export const BRANDS_CACHE_KEY = 'cache:catalog:brands';
export const MODELS_CACHE_KEY = 'cache:catalog:models';
export const CATALOG_SERVICES_CACHE_KEY = 'cache:catalog:services';

const createHttpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const formatModel = ({ brand, ...model }) => ({
  ...model,
  brand_name: brand?.name ?? null,
  country_origin: brand?.country_origin ?? null,
});

const formatCatalogService = (item) => ({
  ...item,
  reference_price: Number(item.reference_price),
});

/**
 * Lists all brands using Cache-Aside (Redis -> PostgreSQL fallback).
 */
export const getAllBrands = async () => {
  return getOrSetCache(BRANDS_CACHE_KEY, async () => {
    return prisma.brand.findMany({
      select: {
        id: true,
        name: true,
        country_origin: true,
      },
      orderBy: { id: 'asc' },
    });
  });
};

/**
 * Creates a new brand and invalidates the brands cache.
 */
export const createBrand = async ({ name, country_origin }) => {
  try {
    const brand = await prisma.brand.create({
      data: {
        name,
        ...(country_origin ? { country_origin } : {}),
      },
      select: {
        id: true,
        name: true,
        country_origin: true,
      },
    });

    await deleteCache(BRANDS_CACHE_KEY);
    return brand;
  } catch (error) {
    if (error.code === 'P2002') {
      throw createHttpError(409, `Brand "${name}" already exists.`);
    }
    throw error;
  }
};

/**
 * Lists all models (with brand info) using Cache-Aside, with optional brand_id filter.
 */
export const getAllModels = async ({ brand_id } = {}) => {
  const models = await getOrSetCache(MODELS_CACHE_KEY, async () => {
    const records = await prisma.model.findMany({
      select: {
        id: true,
        brand_id: true,
        name: true,
        category: true,
        brand: {
          select: {
            name: true,
            country_origin: true,
          },
        },
      },
      orderBy: { id: 'asc' },
    });

    return records.map(formatModel);
  });

  if (brand_id !== undefined) {
    return models.filter((model) => model.brand_id === Number(brand_id));
  }

  return models;
};

/**
 * Creates a new vehicle model and invalidates the models cache.
 */
export const createModel = async ({ brand_id, name, category }) => {
  try {
    const model = await prisma.model.create({
      data: {
        brand_id,
        name,
        ...(category ? { category } : {}),
      },
      select: {
        id: true,
        brand_id: true,
        name: true,
        category: true,
        brand: {
          select: {
            name: true,
            country_origin: true,
          },
        },
      },
    });

    await deleteCache(MODELS_CACHE_KEY);
    return formatModel(model);
  } catch (error) {
    if (error.code === 'P2003') {
      throw createHttpError(400, 'Invalid brand_id provided.');
    }
    throw error;
  }
};

/**
 * Lists all catalog services using Cache-Aside, with optional active filter.
 */
export const getAllCatalogServices = async ({ active } = {}) => {
  const services = await getOrSetCache(CATALOG_SERVICES_CACHE_KEY, async () => {
    const records = await prisma.catalog_service.findMany({
      select: {
        id: true,
        description: true,
        reference_price: true,
        state_active: true,
      },
      orderBy: { id: 'asc' },
    });

    return records.map(formatCatalogService);
  });

  if (active !== undefined) {
    const activeBool = active === 'true';
    return services.filter((item) => item.state_active === activeBool);
  }

  return services;
};

/**
 * Creates a new catalog service and invalidates the catalog services cache.
 */
export const createCatalogService = async ({
  description,
  reference_price,
  state_active,
}) => {
  const created = await prisma.catalog_service.create({
    data: {
      description,
      reference_price,
      ...(state_active !== undefined ? { state_active } : {}),
    },
    select: {
      id: true,
      description: true,
      reference_price: true,
      state_active: true,
    },
  });

  await deleteCache(CATALOG_SERVICES_CACHE_KEY);
  return formatCatalogService(created);
};

/**
 * Updates an existing catalog service and invalidates the catalog services cache.
 */
export const updateCatalogService = async (
  id,
  { description, reference_price, state_active }
) => {
  const dataToUpdate = {};
  if (description !== undefined) dataToUpdate.description = description;
  if (reference_price !== undefined) dataToUpdate.reference_price = reference_price;
  if (state_active !== undefined) dataToUpdate.state_active = state_active;

  try {
    const updated = await prisma.catalog_service.update({
      where: { id: Number(id) },
      data: dataToUpdate,
      select: {
        id: true,
        description: true,
        reference_price: true,
        state_active: true,
      },
    });

    await deleteCache(CATALOG_SERVICES_CACHE_KEY);
    return formatCatalogService(updated);
  } catch (error) {
    if (error.code === 'P2025') {
      throw createHttpError(404, `Catalog service with id ${id} not found.`);
    }
    throw error;
  }
};
