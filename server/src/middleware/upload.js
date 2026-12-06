import multer from 'multer';
import { AppError } from '../utils/AppError.js';

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']);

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

export const uploadProfilePhotos = upload.array('photos', 6);
export const uploadSinglePhoto = upload.single('photo');
export const uploadMessageImage = upload.single('image');
export const uploadCommunityImage = upload.single('image');

export function getUploadedFiles(req) {
  if (req.file) return [req.file];
  return Array.isArray(req.files) ? req.files : [];
}
