import * as vehicleService from '../services/vehicle.service.js';

export const getVehicles = async (req, res, next) => {
  try {
    const vehicles = await vehicleService.getAllVehicles();
    return res.status(200).json({
      success: true,
      count: vehicles.length,
      data: { vehicles },
    });
  } catch (error) {
    return next(error);
  }
};

export const getVehicleByPlate = async (req, res, next) => {
  try {
    const vehicle = await vehicleService.getVehicleByPlate(req.params.plate);
    return res.status(200).json({
      success: true,
      data: { vehicle },
    });
  } catch (error) {
    return next(error);
  }
};

export const createVehicle = async (req, res, next) => {
  try {
    const vehicle = await vehicleService.createVehicle(req.body);
    return res.status(201).json({
      success: true,
      message: 'Vehicle registered successfully',
      data: { vehicle },
    });
  } catch (error) {
    return next(error);
  }
};

export const updateVehicle = async (req, res, next) => {
  try {
    const vehicle = await vehicleService.updateVehicle(req.params.plate, req.body);
    return res.status(200).json({
      success: true,
      message: 'Vehicle updated successfully',
      data: { vehicle },
    });
  } catch (error) {
    return next(error);
  }
};
