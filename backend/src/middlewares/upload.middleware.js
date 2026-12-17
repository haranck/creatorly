import multer from 'multer';
import { PROFILE_UPLOAD_CONFIG } from '../constants/creator.constants.js';
import { ERROR_MESSAGES } from '../constants/messages.js';
import { STATUS_CODES } from '../constants/statusCodes.js';
import { ApiError } from '../utils/ApiError.js';

const storage = multer.memoryStorage();

function imageFileFilter(_req, file, callback) {
  if (!PROFILE_UPLOAD_CONFIG.ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    callback(new ApiError(STATUS_CODES.BAD_REQUEST, ERROR_MESSAGES.INVALID_IMAGE_FILE));
    return;
  }
  callback(null, true);
}

const upload = multer({
  storage,
  limits: {
    fileSize: PROFILE_UPLOAD_CONFIG.MAX_FILE_SIZE_BYTES,
    files: 1,
  },
  fileFilter: imageFileFilter,
});

export const uploadProfileImage = upload.single('profilePicture');

export function optionalProfileImageUpload(req, res, next) {
  const contentType = req.get('content-type') || '';
  if (!contentType.includes('multipart/form-data')) {
    return next();
  }
  return uploadProfileImage(req, res, next);
}

export function detectImageExtension(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'png';
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }

  return null;
}
