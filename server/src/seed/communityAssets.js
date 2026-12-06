import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import config from '../config/env.js';

const escapeXml = (value) =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

function initialsFor(name) {
  const words = String(name || '')
    .replace(/^the\s+/i, '')
    .replace(/&/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 2);
  return (words.slice(0, 2).map((word) => word[0]).join('') || 'MM').toUpperCase();
}

function coverSvg(community) {
  const initials = escapeXml(initialsFor(community.name));
  return `<svg width="1600" height="900" viewBox="0 0 1600 900" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#071224"/>
        <stop offset="0.55" stop-color="#0B1B33"/>
        <stop offset="1" stop-color="#1A356B"/>
      </linearGradient>
      <radialGradient id="glow" cx="0.72" cy="0.2" r="0.75">
        <stop offset="0" stop-color="#C89B3C" stop-opacity="0.34"/>
        <stop offset="1" stop-color="#C89B3C" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="1600" height="900" fill="url(#bg)"/>
    <rect width="1600" height="900" fill="url(#glow)"/>
    <circle cx="1340" cy="120" r="320" fill="#ffffff" opacity="0.035"/>
    <circle cx="1360" cy="120" r="220" fill="none" stroke="#C89B3C" stroke-opacity="0.3" stroke-width="2"/>
    <circle cx="170" cy="800" r="260" fill="#ffffff" opacity="0.025"/>
    <path d="M0 690 C280 610 520 760 820 690 C1080 630 1320 720 1600 620 L1600 900 L0 900 Z" fill="#071224" opacity="0.35"/>
    <text x="1120" y="565" text-anchor="middle" fill="#ffffff" opacity="0.1" font-family="Georgia, 'Times New Roman', serif" font-size="330" font-weight="700">${initials}</text>
  </svg>`;
}

function avatarSvg(community) {
  const initials = escapeXml(initialsFor(community.name));
  return `<svg width="500" height="500" viewBox="0 0 500 500" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#0B1B33"/>
        <stop offset="0.6" stop-color="#1C3C83"/>
        <stop offset="1" stop-color="#2457C5"/>
      </linearGradient>
      <linearGradient id="gold" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#F8EFD3"/>
        <stop offset="1" stop-color="#C89B3C"/>
      </linearGradient>
    </defs>
    <rect width="500" height="500" fill="url(#bg)"/>
    <circle cx="410" cy="80" r="160" fill="#C89B3C" opacity="0.18"/>
    <circle cx="90" cy="430" r="150" fill="#ffffff" opacity="0.055"/>
    <rect x="26" y="26" width="448" height="448" rx="224" fill="none" stroke="#C89B3C" stroke-opacity="0.5" stroke-width="2"/>
    <text x="250" y="307" text-anchor="middle" fill="url(#gold)" font-family="Georgia, 'Times New Roman', serif" font-size="176" font-weight="600">${initials}</text>
  </svg>`;
}

export async function ensureCommunityAssets() {
  const directory = path.join(config.uploadDir, 'communities');
  await fs.mkdir(directory, { recursive: true });
  const assets = {};
  const { SEED_COMMUNITIES } = await import('./communitySeedData.js');

  for (const community of SEED_COMMUNITIES) {
    const avatarFilename = `${community.key}-avatar.webp`;
    const coverFilename = `${community.key}-cover.webp`;
    await Promise.all([
      sharp(Buffer.from(avatarSvg(community))).webp({ quality: 90, effort: 4 }).toFile(path.join(directory, avatarFilename)),
      sharp(Buffer.from(coverSvg(community)))
        .webp({ quality: 88, effort: 4 })
        .toFile(path.join(directory, coverFilename)),
    ]);
    assets[community.key] = {
      avatar: {
        url: `/uploads/communities/${avatarFilename}`,
        filename: avatarFilename,
        width: 500,
        height: 500,
      },
      cover: {
        url: `/uploads/communities/${coverFilename}`,
        filename: coverFilename,
        width: 1600,
        height: 900,
      },
    };
  }
  return assets;
}
