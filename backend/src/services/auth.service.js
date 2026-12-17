import { env } from '../config/env.js';
import {
  ACCOUNT_FLOW,
  ACCOUNT_STATUS,
  AUTH_NEXT_STEPS,
  EMAIL_AUTH_FLOWS,
  OTP_CHANNELS,
  OTP_CONFIG,
  OTP_PURPOSES,
} from '../constants/auth.constants.js';
import { ERROR_MESSAGES, SUCCESS_MESSAGES } from '../constants/messages.js';
import { STATUS_CODES } from '../constants/statusCodes.js';
import { Creator } from '../models/Creator.js';
import { ApiError } from '../utils/ApiError.js';
import { maskIdentifier, normalizeEmail, normalizePhone } from '../utils/identifier.js';
import { hashPassword, verifyPassword } from '../utils/password.js';
import {
  consumeResetToken,
  issueChallenge,
  issueResetTokenForChallenge,
  resendChallenge,
  verifyChallenge,
} from './otp.service.js';
import {
  createSession,
  revokeAllCreatorSessions,
  revokeSessionByToken,
  rotateRefreshSession,
} from './session.service.js';

function getPostAuthNextStep(creator) {
  if (!creator.profileCompleted) {
    return AUTH_NEXT_STEPS.PROFILE_COMPLETION;
  }
  if (!creator.isWebsiteSetupCompleted) {
    return AUTH_NEXT_STEPS.WEBSITE_SETUP;
  }
  return AUTH_NEXT_STEPS.DASHBOARD;
}

async function findOrCreateCreatorByField(field, normalizedValue) {
  const existing = await Creator.findOne({ [field]: normalizedValue });
  if (existing) {
    return { creator: existing, isNewCreator: false };
  }

  try {
    const created = await Creator.create({ [field]: normalizedValue });
    return { creator: created, isNewCreator: true };
  } catch (error) {
    // Handle concurrent registration race cleanly without creating duplicate accounts
    if (error && error.code === 11000) {
      const concurrentExisting = await Creator.findOne({ [field]: normalizedValue });
      if (concurrentExisting) {
        return { creator: concurrentExisting, isNewCreator: false };
      }
      const duplicateMessage =
        field === 'email' ? ERROR_MESSAGES.DUPLICATE_EMAIL : ERROR_MESSAGES.DUPLICATE_PHONE;
      throw new ApiError(STATUS_CODES.CONFLICT, duplicateMessage);
    }
    throw error;
  }
}

function normalizeByChannel(identifier, channel) {
  if (channel === OTP_CHANNELS.EMAIL) {
    const email = normalizeEmail(identifier);
    if (!email) {
      throw new ApiError(STATUS_CODES.BAD_REQUEST, ERROR_MESSAGES.INVALID_EMAIL);
    }
    return email;
  }

  if (channel === OTP_CHANNELS.PHONE) {
    const phone = normalizePhone(identifier);
    if (!phone) {
      throw new ApiError(STATUS_CODES.BAD_REQUEST, ERROR_MESSAGES.INVALID_PHONE);
    }
    return phone;
  }

  throw new ApiError(STATUS_CODES.BAD_REQUEST, ERROR_MESSAGES.VALIDATION_FAILED);
}

export async function continueWithEmail(rawEmail) {
  const email = normalizeEmail(rawEmail);
  if (!email) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, ERROR_MESSAGES.INVALID_EMAIL);
  }

  const { creator, isNewCreator } = await findOrCreateCreatorByField('email', email);
  const accountFlow = isNewCreator ? ACCOUNT_FLOW.NEW_ACCOUNT : ACCOUNT_FLOW.EXISTING_ACCOUNT;

  if (env.EMAIL_AUTH_FLOW === EMAIL_AUTH_FLOWS.OTP) {
    await issueChallenge({
      creatorId: creator._id,
      identifier: email,
      channel: OTP_CHANNELS.EMAIL,
    });

    return {
      statusCode: isNewCreator ? STATUS_CODES.CREATED : STATUS_CODES.OK,
      message: SUCCESS_MESSAGES.EMAIL_OTP_SENT,
      data: {
        isNewCreator,
        accountFlow,
        channel: OTP_CHANNELS.EMAIL,
        identifier: maskIdentifier(email, OTP_CHANNELS.EMAIL),
        nextStep: AUTH_NEXT_STEPS.OTP_VERIFICATION,
        expiresInSeconds: OTP_CONFIG.EXPIRY_SECONDS,
        resendCooldownSeconds: OTP_CONFIG.RESEND_COOLDOWN_SECONDS,
      },
    };
  }

  // Figma screenshots were not provided to confirm email OTP/password/magic-link step.
  // Preserve existing-account vs new-account distinction without silently inventing unconfirmed auth flows.
  return {
    statusCode: isNewCreator ? STATUS_CODES.CREATED : STATUS_CODES.OK,
    message: isNewCreator
      ? SUCCESS_MESSAGES.EMAIL_NEW_ACCOUNT_IDENTIFIED
      : SUCCESS_MESSAGES.EMAIL_EXISTING_ACCOUNT_IDENTIFIED,
    data: {
      isNewCreator,
      accountFlow,
      channel: OTP_CHANNELS.EMAIL,
      identifier: maskIdentifier(email, OTP_CHANNELS.EMAIL),
      accountStatus: creator.accountStatus,
      emailVerified: creator.emailVerified,
      nextStep: AUTH_NEXT_STEPS.EMAIL_VERIFICATION_REQUIRED,
      verificationConfigured: false,
    },
  };
}

export async function continueWithPhone(rawPhone) {
  const phone = normalizePhone(rawPhone);
  if (!phone) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, ERROR_MESSAGES.INVALID_PHONE);
  }

  const { creator, isNewCreator } = await findOrCreateCreatorByField('phone', phone);
  const accountFlow = isNewCreator ? ACCOUNT_FLOW.NEW_ACCOUNT : ACCOUNT_FLOW.EXISTING_ACCOUNT;

  await issueChallenge({
    creatorId: creator._id,
    identifier: phone,
    channel: OTP_CHANNELS.PHONE,
  });

  return {
    statusCode: isNewCreator ? STATUS_CODES.CREATED : STATUS_CODES.OK,
    message: SUCCESS_MESSAGES.PHONE_OTP_SENT,
    data: {
      isNewCreator,
      accountFlow,
      channel: OTP_CHANNELS.PHONE,
      identifier: maskIdentifier(phone, OTP_CHANNELS.PHONE),
      nextStep: AUTH_NEXT_STEPS.OTP_VERIFICATION,
      expiresInSeconds: OTP_CONFIG.EXPIRY_SECONDS,
      resendCooldownSeconds: OTP_CONFIG.RESEND_COOLDOWN_SECONDS,
    },
  };
}

export async function verifyOtpAndAuthenticate({ identifier, channel, otp, metadata }) {
  const normalizedIdentifier = normalizeByChannel(identifier, channel);

  if (channel === OTP_CHANNELS.EMAIL && env.EMAIL_AUTH_FLOW !== EMAIL_AUTH_FLOWS.OTP) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, ERROR_MESSAGES.EMAIL_VERIFICATION_UNCONFIGURED);
  }

  await verifyChallenge({
    identifier: normalizedIdentifier,
    channel,
    otp,
  });

  const queryField = channel === OTP_CHANNELS.EMAIL ? 'email' : 'phone';
  const verifiedField = channel === OTP_CHANNELS.EMAIL ? 'emailVerified' : 'phoneVerified';

  const creator = await Creator.findOneAndUpdate(
    { [queryField]: normalizedIdentifier },
    {
      $set: {
        [verifiedField]: true,
        accountStatus: ACCOUNT_STATUS.ACTIVE,
      },
    },
    { new: true }
  );

  if (!creator) {
    throw new ApiError(STATUS_CODES.NOT_FOUND, ERROR_MESSAGES.CREATOR_NOT_FOUND);
  }

  const { accessToken, refreshToken } = await createSession(creator._id, metadata);

  return {
    creator,
    accessToken,
    refreshToken,
    nextStep: getPostAuthNextStep(creator),
  };
}

export async function resendVerificationOtp({ identifier, channel }) {
  const normalizedIdentifier = normalizeByChannel(identifier, channel);

  if (channel === OTP_CHANNELS.EMAIL && env.EMAIL_AUTH_FLOW !== EMAIL_AUTH_FLOWS.OTP) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, ERROR_MESSAGES.EMAIL_VERIFICATION_UNCONFIGURED);
  }

  await resendChallenge({
    identifier: normalizedIdentifier,
    channel,
  });

  return {
    channel,
    identifier: maskIdentifier(normalizedIdentifier, channel),
    expiresInSeconds: OTP_CONFIG.EXPIRY_SECONDS,
    resendCooldownSeconds: OTP_CONFIG.RESEND_COOLDOWN_SECONDS,
  };
}

export async function getAuthenticatedCreator(creatorId) {
  const creator = await Creator.findById(creatorId);
  if (!creator) {
    throw new ApiError(STATUS_CODES.NOT_FOUND, ERROR_MESSAGES.CREATOR_NOT_FOUND);
  }

  return {
    creator,
    nextStep: getPostAuthNextStep(creator),
  };
}

export async function refreshAuthSession(rawRefreshToken, metadata) {
  const { creator, accessToken, refreshToken } = await rotateRefreshSession(
    rawRefreshToken,
    metadata
  );

  return {
    creator,
    accessToken,
    refreshToken,
    nextStep: getPostAuthNextStep(creator),
  };
}

export async function logoutCurrentSession(rawRefreshToken) {
  await revokeSessionByToken(rawRefreshToken);
}

export async function logoutAllCreatorSessions(creatorId) {
  const revokedCount = await revokeAllCreatorSessions(creatorId);
  return { revokedSessions: revokedCount };
}

export async function identifyAccount({ channel, identifier }) {
  const normalized = normalizeByChannel(identifier, channel);
  const queryField = channel === OTP_CHANNELS.EMAIL ? 'email' : 'phone';

  const creator = await Creator.findOne({ [queryField]: normalized }).select('+passwordHash');

  return {
    isNewCreator: !creator,
    accountFlow: creator ? ACCOUNT_FLOW.EXISTING_ACCOUNT : ACCOUNT_FLOW.NEW_ACCOUNT,
    hasPassword: Boolean(creator?.passwordHash),
    channel,
    identifier: maskIdentifier(normalized, channel),
  };
}

export async function registerWithPassword({ channel, identifier, password }) {
  const normalized = normalizeByChannel(identifier, channel);
  const queryField = channel === OTP_CHANNELS.EMAIL ? 'email' : 'phone';

  let existing = await Creator.findOne({ [queryField]: normalized }).select('+passwordHash');
  if (existing?.passwordHash) {
    throw new ApiError(STATUS_CODES.CONFLICT, ERROR_MESSAGES.PASSWORD_ALREADY_SET);
  }

  const passwordHash = await hashPassword(password);
  let creator = existing;
  let isNewCreator = false;

  if (!creator) {
    try {
      creator = await Creator.create({
        [queryField]: normalized,
        passwordHash,
      });
      isNewCreator = true;
    } catch (error) {
      if (error && error.code === 11000) {
        existing = await Creator.findOne({ [queryField]: normalized }).select('+passwordHash');
        if (existing?.passwordHash) {
          throw new ApiError(STATUS_CODES.CONFLICT, ERROR_MESSAGES.PASSWORD_ALREADY_SET);
        }
        creator = existing;
      } else {
        throw error;
      }
    }
  }

  if (creator && !isNewCreator) {
    creator.passwordHash = passwordHash;
    await creator.save();
  }

  await issueChallenge({
    creatorId: creator._id,
    identifier: normalized,
    channel,
    purpose: OTP_PURPOSES.LOGIN,
  });

  return {
    statusCode: isNewCreator ? STATUS_CODES.CREATED : STATUS_CODES.OK,
    data: {
      isNewCreator,
      accountFlow: isNewCreator ? ACCOUNT_FLOW.NEW_ACCOUNT : ACCOUNT_FLOW.EXISTING_ACCOUNT,
      channel,
      identifier: maskIdentifier(normalized, channel),
      nextStep: AUTH_NEXT_STEPS.OTP_VERIFICATION,
      expiresInSeconds: OTP_CONFIG.EXPIRY_SECONDS,
      resendCooldownSeconds: OTP_CONFIG.RESEND_COOLDOWN_SECONDS,
    },
  };
}

export async function loginWithPassword({ channel, identifier, password, metadata }) {
  const normalized = normalizeByChannel(identifier, channel);
  const queryField = channel === OTP_CHANNELS.EMAIL ? 'email' : 'phone';

  const creator = await Creator.findOne({ [queryField]: normalized }).select('+passwordHash');
  if (!creator) {
    throw new ApiError(STATUS_CODES.NOT_FOUND, ERROR_MESSAGES.CREATOR_NOT_FOUND);
  }

  if (!creator.passwordHash) {
    throw new ApiError(STATUS_CODES.BAD_REQUEST, ERROR_MESSAGES.PASSWORD_NOT_SET);
  }

  const valid = await verifyPassword(password, creator.passwordHash);
  if (!valid) {
    throw new ApiError(STATUS_CODES.UNAUTHORIZED, ERROR_MESSAGES.INCORRECT_PASSWORD);
  }

  if (creator.accountStatus !== ACCOUNT_STATUS.ACTIVE) {
    creator.accountStatus = ACCOUNT_STATUS.ACTIVE;
    await creator.save();
  }

  const cleanCreator = await Creator.findById(creator._id);
  const { accessToken, refreshToken } = await createSession(creator._id, metadata);

  return {
    creator: cleanCreator,
    accessToken,
    refreshToken,
    nextStep: getPostAuthNextStep(cleanCreator),
  };
}

export async function requestPasswordReset({ channel, identifier }) {
  const normalized = normalizeByChannel(identifier, channel);
  const queryField = channel === OTP_CHANNELS.EMAIL ? 'email' : 'phone';

  const creator = await Creator.findOne({ [queryField]: normalized });
  if (!creator) {
    throw new ApiError(STATUS_CODES.NOT_FOUND, ERROR_MESSAGES.CREATOR_NOT_FOUND);
  }

  await issueChallenge({
    creatorId: creator._id,
    identifier: normalized,
    channel,
    purpose: OTP_PURPOSES.PASSWORD_RESET,
  });

  return {
    channel,
    identifier: maskIdentifier(normalized, channel),
    expiresInSeconds: OTP_CONFIG.EXPIRY_SECONDS,
    resendCooldownSeconds: OTP_CONFIG.RESEND_COOLDOWN_SECONDS,
  };
}

export async function resendPasswordResetCode({ channel, identifier }) {
  const normalized = normalizeByChannel(identifier, channel);

  await resendChallenge({
    identifier: normalized,
    channel,
    purpose: OTP_PURPOSES.PASSWORD_RESET,
  });

  return {
    channel,
    identifier: maskIdentifier(normalized, channel),
    expiresInSeconds: OTP_CONFIG.EXPIRY_SECONDS,
    resendCooldownSeconds: OTP_CONFIG.RESEND_COOLDOWN_SECONDS,
  };
}

export async function verifyPasswordResetCode({ channel, identifier, otp }) {
  const normalized = normalizeByChannel(identifier, channel);

  const verifiedChallenge = await verifyChallenge({
    identifier: normalized,
    channel,
    otp,
    purpose: OTP_PURPOSES.PASSWORD_RESET,
  });

  const resetToken = await issueResetTokenForChallenge(verifiedChallenge._id);

  return {
    resetToken,
    expiresInSeconds: OTP_CONFIG.RESET_TOKEN_EXPIRY_SECONDS,
  };
}

export async function resetCreatorPassword({ resetToken, password }) {
  const challenge = await consumeResetToken(resetToken);

  const creatorQuery = challenge.creatorId
    ? { _id: challenge.creatorId }
    : {
        [challenge.channel === OTP_CHANNELS.EMAIL ? 'email' : 'phone']: challenge.identifier,
      };

  const creator = await Creator.findOne(creatorQuery).select('+passwordHash');
  if (!creator) {
    throw new ApiError(STATUS_CODES.NOT_FOUND, ERROR_MESSAGES.CREATOR_NOT_FOUND);
  }

  creator.passwordHash = await hashPassword(password);
  creator.accountStatus = ACCOUNT_STATUS.ACTIVE;
  if (challenge.channel === OTP_CHANNELS.EMAIL) {
    creator.emailVerified = true;
  } else if (challenge.channel === OTP_CHANNELS.PHONE) {
    creator.phoneVerified = true;
  }
  await creator.save();

  await revokeAllCreatorSessions(creator._id);
}
