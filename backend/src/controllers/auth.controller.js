import { clearAuthCookies, setAuthCookies } from '../config/cookie.js';
import { COOKIE_NAMES } from '../constants/auth.constants.js';
import { SUCCESS_MESSAGES } from '../constants/messages.js';
import { STATUS_CODES } from '../constants/statusCodes.js';
import * as authService from '../services/auth.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

function getRequestMetadata(req) {
  return {
    userAgent: req.get('user-agent') || '',
    ipAddress: req.ip || '',
  };
}

export const continueWithEmail = asyncHandler(async (req, res) => {
  const result = await authService.continueWithEmail(req.body.email);
  res
    .status(result.statusCode)
    .json(new ApiResponse(result.statusCode, result.data, result.message));
});

export const continueWithPhone = asyncHandler(async (req, res) => {
  const result = await authService.continueWithPhone(req.body.phone);
  res
    .status(result.statusCode)
    .json(new ApiResponse(result.statusCode, result.data, result.message));
});

export const verifyOtp = asyncHandler(async (req, res) => {
  const { identifier, channel, otp } = req.body;
  const { creator, accessToken, refreshToken, nextStep } =
    await authService.verifyOtpAndAuthenticate({
      identifier,
      channel,
      otp,
      metadata: getRequestMetadata(req),
    });

  setAuthCookies(res, { accessToken, refreshToken });

  res
    .status(STATUS_CODES.OK)
    .json(
      new ApiResponse(
        STATUS_CODES.OK,
        { creator, nextStep },
        SUCCESS_MESSAGES.OTP_VERIFIED
      )
    );
});

export const resendOtp = asyncHandler(async (req, res) => {
  const { identifier, channel } = req.body;
  const data = await authService.resendVerificationOtp({ identifier, channel });

  res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, data, SUCCESS_MESSAGES.OTP_RESENT));
});

export const getMe = asyncHandler(async (req, res) => {
  const data = await authService.getAuthenticatedCreator(req.auth.creatorId);

  res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, data, SUCCESS_MESSAGES.CREATOR_FETCHED));
});

export const refreshSession = asyncHandler(async (req, res) => {
  const refreshToken = req.cookies?.[COOKIE_NAMES.REFRESH_TOKEN];

  try {
    const { creator, accessToken, refreshToken: newRefreshToken, nextStep } =
      await authService.refreshAuthSession(refreshToken, getRequestMetadata(req));

    setAuthCookies(res, { accessToken, refreshToken: newRefreshToken });

    res
      .status(STATUS_CODES.OK)
      .json(
        new ApiResponse(
          STATUS_CODES.OK,
          { creator, nextStep },
          SUCCESS_MESSAGES.TOKEN_REFRESHED
        )
      );
  } catch (error) {
    clearAuthCookies(res);
    throw error;
  }
});

export const logout = asyncHandler(async (req, res) => {
  const refreshToken = req.cookies?.[COOKIE_NAMES.REFRESH_TOKEN];
  await authService.logoutCurrentSession(refreshToken);
  clearAuthCookies(res);

  res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, {}, SUCCESS_MESSAGES.LOGOUT_SUCCESS));
});

export const logoutAll = asyncHandler(async (req, res) => {
  const data = await authService.logoutAllCreatorSessions(req.auth.creatorId);
  clearAuthCookies(res);

  res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, data, SUCCESS_MESSAGES.LOGOUT_ALL_SUCCESS));
});

export const identifyAccount = asyncHandler(async (req, res) => {
  const data = await authService.identifyAccount(req.body);

  res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, data, SUCCESS_MESSAGES.ACCOUNT_IDENTIFIED));
});

export const registerWithPassword = asyncHandler(async (req, res) => {
  const result = await authService.registerWithPassword(req.body);

  res
    .status(result.statusCode)
    .json(new ApiResponse(result.statusCode, result.data, SUCCESS_MESSAGES.PASSWORD_REGISTERED));
});

export const loginWithPassword = asyncHandler(async (req, res) => {
  const { creator, accessToken, refreshToken, nextStep } = await authService.loginWithPassword({
    ...req.body,
    metadata: getRequestMetadata(req),
  });

  setAuthCookies(res, { accessToken, refreshToken });

  res
    .status(STATUS_CODES.OK)
    .json(
      new ApiResponse(
        STATUS_CODES.OK,
        { creator, nextStep },
        SUCCESS_MESSAGES.PASSWORD_LOGIN_SUCCESS
      )
    );
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const data = await authService.requestPasswordReset(req.body);

  res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, data, SUCCESS_MESSAGES.PASSWORD_RESET_OTP_SENT));
});

export const resendForgotPassword = asyncHandler(async (req, res) => {
  const data = await authService.resendPasswordResetCode(req.body);

  res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, data, SUCCESS_MESSAGES.OTP_RESENT));
});

export const verifyForgotPassword = asyncHandler(async (req, res) => {
  const data = await authService.verifyPasswordResetCode(req.body);

  res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, data, SUCCESS_MESSAGES.PASSWORD_RESET_CODE_VERIFIED));
});

export const resetPassword = asyncHandler(async (req, res) => {
  await authService.resetCreatorPassword(req.body);
  clearAuthCookies(res);

  res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, {}, SUCCESS_MESSAGES.PASSWORD_RESET_SUCCESS));
});
