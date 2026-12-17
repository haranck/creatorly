import { SUCCESS_MESSAGES } from '../constants/messages.js';
import { STATUS_CODES } from '../constants/statusCodes.js';
import * as creatorService from '../services/creator.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const checkUsernameAvailability = asyncHandler(async (req, res) => {
  const result = await creatorService.checkUsernameAvailability(
    req.query.username,
    req.auth?.creatorId
  );

  res.status(STATUS_CODES.OK).json(
    new ApiResponse(
      STATUS_CODES.OK,
      result,
      result.available
        ? SUCCESS_MESSAGES.USERNAME_AVAILABLE
        : SUCCESS_MESSAGES.USERNAME_UNAVAILABLE
    )
  );
});

export const uploadProfilePicture = asyncHandler(async (req, res) => {
  const data = await creatorService.uploadProfilePicture(req.auth.creatorId, req.file);

  res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, data, SUCCESS_MESSAGES.PROFILE_PICTURE_UPLOADED));
});

export const updateProfile = asyncHandler(async (req, res) => {
  const data = await creatorService.completeCreatorProfile(
    req.auth.creatorId,
    req.body,
    req.file
  );

  res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, data, SUCCESS_MESSAGES.PROFILE_UPDATED));
});

export const getWebsiteSettings = asyncHandler(async (req, res) => {
  const data = await creatorService.getWebsiteSettings(req.auth.creatorId);

  res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, data, SUCCESS_MESSAGES.WEBSITE_SETTINGS_FETCHED));
});

export const updateWebsiteSettings = asyncHandler(async (req, res) => {
  const data = await creatorService.updateWebsiteSettings(req.auth.creatorId, req.body);

  res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, data, SUCCESS_MESSAGES.WEBSITE_SETTINGS_UPDATED));
});

export const completeWebsiteSetup = asyncHandler(async (req, res) => {
  const data = await creatorService.completeWebsiteSetup(req.auth.creatorId, req.body);

  res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, data, SUCCESS_MESSAGES.WEBSITE_SETUP_COMPLETED));
});

export const listPublicCreators = asyncHandler(async (req, res) => {
  const data = await creatorService.listPublicCreators({
    search: req.query.search,
    limit: req.query.limit,
  });

  res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, data, SUCCESS_MESSAGES.PUBLIC_CREATORS_FETCHED));
});

export const getPublicWebsite = asyncHandler(async (req, res) => {
  const data = await creatorService.getPublicCreatorWebsite(req.params.username);

  res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, data, SUCCESS_MESSAGES.PUBLIC_WEBSITE_FETCHED));
});
