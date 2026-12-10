import * as authService from '../services/auth.service.js';

export const register = async (req, res, next) => {
  try {
    const user = await authService.registerUser(req.body);
    return res.status(201).json({
      success: true,
      message: 'User registered successfully',
      data: { user },
    });
  } catch (error) {
    return next(error);
  }
};

export const login = async (req, res, next) => {
  try {
    const result = await authService.loginUser(req.body);
    return res.status(200).json({
      success: true,
      message: 'Login successful',
      token: result.token,
      user: result.user,
    });
  } catch (error) {
    return next(error);
  }
};

export const forgotPassword = async (req, res, next) => {
  try {
    const result = await authService.recoverPassword(req.body);
    return res.status(200).json({
      success: true,
      message: 'A new password has been generated and sent to the provided email address.',
      data: result,
    });
  } catch (error) {
    return next(error);
  }
};

export const logout = async (req, res, next) => {
  try {
    const result = await authService.logoutUser({
      token: req.token,
      tokenExp: req.tokenExp,
    });
    return res.status(200).json({
      success: true,
      message: 'Logout successful. Session closed.',
      data: result,
    });
  } catch (error) {
    return next(error);
  }
};
