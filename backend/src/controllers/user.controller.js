import * as userService from '../services/user.service.js';

export const getUsers = async (req, res, next) => {
  try {
    const users = await userService.getAllUsers();
    return res.status(200).json({
      success: true,
      count: users.length,
      data: { users },
    });
  } catch (error) {
    return next(error);
  }
};

export const getMyProfile = async (req, res, next) => {
  try {
    const user = await userService.getUserProfile(req.user.id);
    return res.status(200).json({
      success: true,
      message: 'Profile retrieved successfully',
      data: { user },
    });
  } catch (error) {
    return next(error);
  }
};

export const updateMyProfile = async (req, res, next) => {
  try {
    const user = await userService.updateUserProfile(req.user.id, req.body);
    return res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      data: { user },
    });
  } catch (error) {
    return next(error);
  }
};

export const changeMyPassword = async (req, res, next) => {
  try {
    const result = await userService.changeUserPassword(req.user.id, req.body);
    return res.status(200).json({
      success: true,
      message: 'Password updated successfully',
      data: result,
    });
  } catch (error) {
    return next(error);
  }
};

export const createUser = async (req, res, next) => {
  try {
    const user = await userService.createUserByAdmin(req.body);
    return res.status(201).json({
      success: true,
      message: 'User created successfully',
      data: { user },
    });
  } catch (error) {
    return next(error);
  }
};

export const updateUserState = async (req, res, next) => {
  try {
    const user = await userService.updateUserState(
      req.params.id,
      req.user.id,
      req.body.state
    );
    return res.status(200).json({
      success: true,
      message: 'User state updated successfully',
      data: { user },
    });
  } catch (error) {
    return next(error);
  }
};
