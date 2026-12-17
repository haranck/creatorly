import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { AUTH_NEXT_STEPS } from '../constants/auth.constants.js';
import { ERROR_MESSAGES } from '../constants/messages.js';
import { STATUS_CODES } from '../constants/statusCodes.js';
import { detectImageExtension } from '../middlewares/upload.middleware.js';
import { Creator } from '../models/Creator.js';
import { ApiError } from '../utils/ApiError.js';

const UPLOAD_ROOT_DIR =
  process.env.NODE_ENV === 'test'
    ? path.join(os.tmpdir(), 'creatorly-test-uploads')
    : path.resolve(process.cwd(), 'uploads');
const PROFILE_UPLOAD_DIR = path.join(UPLOAD_ROOT_DIR, 'profiles');

export function getUploadRootDir() {
  return UPLOAD_ROOT_DIR;
}

function getCreatorNextStep(creator) {
  if (!creator.profileCompleted) {
    return AUTH_NEXT_STEPS.PROFILE_COMPLETION;
  }
  if (!creator.isWebsiteSetupCompleted) {
    return AUTH_NEXT_STEPS.WEBSITE_SETUP;
  }
  return AUTH_NEXT_STEPS.DASHBOARD;
}

async function persistProfilePictureFile(file) {
  if (!file || !file.buffer) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, ERROR_MESSAGES.PROFILE_PICTURE_REQUIRED);
  }

  const ext = detectImageExtension(file.buffer);
  if (!ext) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, ERROR_MESSAGES.INVALID_IMAGE_FILE);
  }

  await fs.mkdir(PROFILE_UPLOAD_DIR, { recursive: true });

  const fileName = `${crypto.randomUUID()}.${ext}`;
  const fullPath = path.join(PROFILE_UPLOAD_DIR, fileName);
  await fs.writeFile(fullPath, file.buffer);

  return `/uploads/profiles/${fileName}`;
}

async function removePreviousLocalProfilePicture(existingPath) {
  if (!existingPath || typeof existingPath !== 'string') {
    return;
  }
  if (!existingPath.startsWith('/uploads/profiles/')) {
    return;
  }

  const fileName = path.basename(existingPath);
  const targetPath = path.join(PROFILE_UPLOAD_DIR, fileName);

  if (!targetPath.startsWith(PROFILE_UPLOAD_DIR + path.sep)) {
    return;
  }

  await fs.unlink(targetPath).catch(() => {});
}

export async function checkUsernameAvailability(username, currentCreatorId) {
  const normalized = username.trim().toLowerCase();
  const query = { username: normalized };
  if (currentCreatorId) {
    query._id = { $ne: currentCreatorId };
  }

  const existing = await Creator.findOne(query).select('_id').lean();
  return {
    username: normalized,
    available: !existing,
  };
}

export async function uploadProfilePicture(creatorId, file) {
  const creator = await Creator.findById(creatorId);
  if (!creator) {
    throw new ApiError(STATUS_CODES.NOT_FOUND, ERROR_MESSAGES.CREATOR_NOT_FOUND);
  }

  const previousPicture = creator.profilePicture;
  const uploadedUrl = await persistProfilePictureFile(file);

  creator.profilePicture = uploadedUrl;
  await creator.save();

  if (previousPicture && previousPicture !== uploadedUrl) {
    await removePreviousLocalProfilePicture(previousPicture);
  }

  return {
    profilePicture: uploadedUrl,
    creator,
    nextStep: getCreatorNextStep(creator),
  };
}

export async function completeCreatorProfile(creatorId, { firstName, lastName, username }, file) {
  const creator = await Creator.findById(creatorId);
  if (!creator) {
    throw new ApiError(STATUS_CODES.NOT_FOUND, ERROR_MESSAGES.CREATOR_NOT_FOUND);
  }

  const normalizedUsername = username.trim().toLowerCase();
  const existingUsernameOwner = await Creator.findOne({
    username: normalizedUsername,
    _id: { $ne: creatorId },
  })
    .select('_id')
    .lean();

  if (existingUsernameOwner) {
    throw new ApiError(STATUS_CODES.CONFLICT, ERROR_MESSAGES.DUPLICATE_USERNAME);
  }

  let nextPicture = creator.profilePicture;
  let newlyUploadedUrl = null;
  const previousPicture = creator.profilePicture;

  if (file) {
    newlyUploadedUrl = await persistProfilePictureFile(file);
    nextPicture = newlyUploadedUrl;
  }

  if (!nextPicture) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, ERROR_MESSAGES.PROFILE_PICTURE_REQUIRED);
  }

  creator.firstName = firstName.trim();
  creator.lastName = lastName.trim();
  creator.username = normalizedUsername;
  creator.profilePicture = nextPicture;
  creator.profileCompleted = true;

  try {
    await creator.save();
  } catch (error) {
    if (newlyUploadedUrl) {
      await removePreviousLocalProfilePicture(newlyUploadedUrl);
    }
    if (error && error.code === 11000) {
      throw new ApiError(STATUS_CODES.CONFLICT, ERROR_MESSAGES.DUPLICATE_USERNAME);
    }
    throw error;
  }

  if (newlyUploadedUrl && previousPicture && previousPicture !== newlyUploadedUrl) {
    await removePreviousLocalProfilePicture(previousPicture);
  }

  return {
    creator,
    nextStep: getCreatorNextStep(creator),
  };
}

export async function getWebsiteSettings(creatorId) {
  const creator = await Creator.findById(creatorId);
  if (!creator) {
    throw new ApiError(STATUS_CODES.NOT_FOUND, ERROR_MESSAGES.CREATOR_NOT_FOUND);
  }

  return {
    creator,
    websiteSettings: {
      themeColor: creator.themeColor,
      fontFamily: creator.fontFamily,
      isWebsiteSetupCompleted: creator.isWebsiteSetupCompleted,
    },
    nextStep: getCreatorNextStep(creator),
  };
}

export async function updateWebsiteSettings(creatorId, { themeColor, fontFamily }) {
  const updates = {};
  if (themeColor) {
    updates.themeColor = themeColor;
  }
  if (fontFamily) {
    updates.fontFamily = fontFamily;
  }

  const creator = await Creator.findByIdAndUpdate(
    creatorId,
    { $set: updates },
    { new: true, runValidators: true }
  );

  if (!creator) {
    throw new ApiError(STATUS_CODES.NOT_FOUND, ERROR_MESSAGES.CREATOR_NOT_FOUND);
  }

  return {
    creator,
    websiteSettings: {
      themeColor: creator.themeColor,
      fontFamily: creator.fontFamily,
      isWebsiteSetupCompleted: creator.isWebsiteSetupCompleted,
    },
    nextStep: getCreatorNextStep(creator),
  };
}

export async function completeWebsiteSetup(creatorId, { themeColor, fontFamily } = {}) {
  const creator = await Creator.findById(creatorId);
  if (!creator) {
    throw new ApiError(STATUS_CODES.NOT_FOUND, ERROR_MESSAGES.CREATOR_NOT_FOUND);
  }

  if (!creator.profileCompleted) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, ERROR_MESSAGES.PROFILE_INCOMPLETE);
  }

  if (themeColor) {
    creator.themeColor = themeColor;
  }
  if (fontFamily) {
    creator.fontFamily = fontFamily;
  }
  creator.isWebsiteSetupCompleted = true;
  await creator.save();

  return {
    creator,
    websiteSettings: {
      themeColor: creator.themeColor,
      fontFamily: creator.fontFamily,
      isWebsiteSetupCompleted: creator.isWebsiteSetupCompleted,
    },
    nextStep: AUTH_NEXT_STEPS.DASHBOARD,
  };
}

export async function listPublicCreators({ search = '', limit = 24 } = {}) {
  const safeLimit = Math.min(Math.max(Number(limit) || 24, 1), 50);
  const query = {
    profileCompleted: true,
    accountStatus: 'ACTIVE',
    username: { $exists: true, $nin: [null, ''] },
  };

  const trimmed = typeof search === 'string' ? search.trim() : '';
  if (trimmed) {
    const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    query.$or = [{ firstName: regex }, { lastName: regex }, { username: regex }];
  }

  const creators = await Creator.find(query)
    .select('firstName lastName username profilePicture themeColor fontFamily isWebsiteSetupCompleted')
    .sort({ isWebsiteSetupCompleted: -1, updatedAt: -1 })
    .limit(safeLimit)
    .lean();

  return {
    creators: creators.map((c) => ({
      firstName: c.firstName,
      lastName: c.lastName,
      username: c.username,
      profilePicture: c.profilePicture,
      themeColor: c.themeColor,
      fontFamily: c.fontFamily,
      isWebsiteSetupCompleted: Boolean(c.isWebsiteSetupCompleted),
    })),
  };
}

export async function getPublicCreatorWebsite(username) {
  const normalized = username.trim().toLowerCase();
  const creator = await Creator.findOne({
    username: normalized,
    profileCompleted: true,
  })
    .select('firstName lastName username profilePicture themeColor fontFamily isWebsiteSetupCompleted')
    .lean();

  if (!creator) {
    throw new ApiError(STATUS_CODES.NOT_FOUND, ERROR_MESSAGES.WEBSITE_NOT_FOUND);
  }

  return {
    website: {
      firstName: creator.firstName,
      lastName: creator.lastName,
      username: creator.username,
      profilePicture: creator.profilePicture,
      themeColor: creator.themeColor,
      fontFamily: creator.fontFamily,
      isWebsiteSetupCompleted: creator.isWebsiteSetupCompleted,
    },
  };
}
