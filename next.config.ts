import type { NextConfig } from 'next';

/** API-only Next.js app — every route lives under src/app/api */
const config: NextConfig = {
  serverExternalPackages: ['@prisma/client', 'pg', 'bcryptjs', 'cloudinary'],
  poweredByHeader: false,
  allowedDevOrigins:["192.168.1.72"]
};

export default config;
