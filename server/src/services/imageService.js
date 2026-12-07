import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import config from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { randomFileName } from '../utils/tokens.js';

const IMAGE_QUALITY = 82;

export async function ensureUploadDirs() {
  const folders = [
    'photos',
    'messages',
    'seed',
    'communities',
    'private/community-messages',
    'private/stories',
  ];
  await fs.mkdir(config.uploadDir, { recursive: true });
  await Promise.all(folders.map((folder) => fs.mkdir(path.join(config.uploadDir, folder), { recursive: true })));
}

export async function processImage(buffer, options = {}) {
  const {
    folder = 'photos',
    maxWidth = 1400,
    maxHeight = 1800,
    minWidth = 300,
    minHeight = 300,
    fit = 'cover',
  } = options;

  if (!buffer || !buffer.length) {
    throw new AppError('The uploaded file is empty.', 422, 'EMPTY_UPLOAD');
  }

  let metadata;
  try {
    metadata = await sharp(buffer, { limitInputPixels: 40_000_000 }).metadata();
  } catch {
    throw new AppError('That file does not appear to be a valid image.', 422, 'INVALID_IMAGE');
  }

  if (!metadata.width || !metadata.height) {
    throw new AppError('That image could not be read.', 422, 'INVALID_IMAGE');
  }
  if (metadata.width < minWidth || metadata.height < minHeight) {
    throw new AppError(
      `Please choose a clearer photo (at least ${minWidth} × ${minHeight} pixels).`,
      422,
      'IMAGE_TOO_SMALL'
    );
  }

  const filename = randomFileName('webp');
  const outputPath = path.join(config.uploadDir, folder, filename);

  const info = await sharp(buffer, { limitInputPixels: 40_000_000 })
    .rotate()
    .resize({
      width: maxWidth,
      height: maxHeight,
      fit,
      withoutEnlargement: true,
      position: 'attention',
    })
    .webp({ quality: IMAGE_QUALITY, effort: 4 })
    .toFile(outputPath);

  return {
    url: `/uploads/${folder}/${filename}`,
    filename,
    width: info.width,
    height: info.height,
  };
}

export function absoluteUploadPath(relativeUrl) {
  if (!relativeUrl || typeof relativeUrl !== 'string' || !relativeUrl.startsWith('/uploads/')) return null;
  const relative = relativeUrl.replace(/^\/uploads\//, '');
  const resolved = path.resolve(config.uploadDir, relative);
  const root = path.resolve(config.uploadDir);
  if (!resolved.startsWith(root + path.sep)) return null;
  return resolved;
}

export async function removeUpload(relativeUrl) {
  const target = absoluteUploadPath(relativeUrl);
  if (!target) return;
  try {
    await fs.unlink(target);
  } catch {
    // Already gone — nothing else to do.
  }
}

export async function removeUploads(relativeUrls = []) {
  await Promise.all(relativeUrls.filter(Boolean).map(removeUpload));
}
