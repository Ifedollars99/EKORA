import multer from 'multer';
import { AppError } from '../utils/AppError.js';

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']);
const ALLOWED_STORY_TYPES = new Set([
  ...ALLOWED_IMAGE_TYPES,
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/x-m4v',
]);

const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: {
    fileSize: 8 * 1024 * 1024,
    files: 6,
    fields: 40,
    fieldSize: 1024 * 100,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_IMAGE_TYPES.has(file.mimetype)) {
      return cb(new AppError('Please upload a JPG, PNG, WebP or HEIC image.', 422, 'INVALID_IMAGE_TYPE'));
    }
    cb(null, true);
  },
});

const storyUpload = multer({
  storage,
  limits: {
    fileSize: 30 * 1024 * 1024,
    files: 1,
    fields: 20,
    fieldSize: 1024 * 80,
  },
  fileFilter: (_req, file, cb) => {
    const mimeType = String(file.mimetype || '').split(';')[0].trim().toLowerCase();
    if (!ALLOWED_STORY_TYPES.has(mimeType)) {
      return cb(
        new AppError('Please choose a JPG, PNG, WebP, MP4 or WebM photo or video.', 422, 'INVALID_STORY_TYPE')
      );
    }
    file.mimetype = mimeType;
    cb(null, true);
  },
});

export const uploadProfilePhotos = upload.array('photos', 6);
export const uploadSinglePhoto = upload.single('photo');
export const uploadMessageImage = upload.single('image');
export const uploadCommunityImage = upload.single('image');
export const uploadStoryMedia = storyUpload.single('media');

export function getUploadedFiles(req) {
  if (req.file) return [req.file];
  return Array.isArray(req.files) ? req.files : [];
}
