import * as catalogService from '../services/catalog.service.js';

export const getBrands = async (req, res, next) => {
  try {
    const brands = await catalogService.getAllBrands();
    return res.status(200).json({
      success: true,
      count: brands.length,
      data: { brands },
    });
  } catch (error) {
    return next(error);
  }
};

export const createBrand = async (req, res, next) => {
  try {
    const brand = await catalogService.createBrand(req.body);
    return res.status(201).json({
      success: true,
      message: 'Brand created successfully',
      data: { brand },
    });
  } catch (error) {
    return next(error);
  }
};

export const getModels = async (req, res, next) => {
  try {
    const models = await catalogService.getAllModels(req.query);
    return res.status(200).json({
      success: true,
      count: models.length,
      data: { models },
    });
  } catch (error) {
    return next(error);
  }
};

export const createModel = async (req, res, next) => {
  try {
    const model = await catalogService.createModel(req.body);
    return res.status(201).json({
      success: true,
      message: 'Model created successfully',
      data: { model },
    });
  } catch (error) {
    return next(error);
  }
};

export const getCatalogServices = async (req, res, next) => {
  try {
    const catalog_services = await catalogService.getAllCatalogServices(req.query);
    return res.status(200).json({
      success: true,
      count: catalog_services.length,
      data: { catalog_services },
    });
  } catch (error) {
    return next(error);
  }
};

export const createCatalogService = async (req, res, next) => {
  try {
    const catalog_service = await catalogService.createCatalogService(req.body);
    return res.status(201).json({
      success: true,
      message: 'Catalog service created successfully',
      data: { catalog_service },
    });
  } catch (error) {
    return next(error);
  }
};

export const updateCatalogService = async (req, res, next) => {
  try {
    const catalog_service = await catalogService.updateCatalogService(
      req.params.id,
      req.body
    );
    return res.status(200).json({
      success: true,
      message: 'Catalog service updated successfully',
      data: { catalog_service },
    });
  } catch (error) {
    return next(error);
  }
};
