export default () => ({
  port: parseInt(process.env.PORT ?? '4000', 10),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET ?? 'dev-access-secret',
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN ?? '15m',
    refreshSecret: process.env.JWT_REFRESH_SECRET ?? 'dev-refresh-secret',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN ?? '7d',
  },
  otp: {
    expiresInMinutes: parseInt(
      process.env.OTP_EXPIRES_IN_MINUTES ?? '5',
      10,
    ),
    length: parseInt(process.env.OTP_LENGTH ?? '6', 10),
  },
  whatsapp: {
    provider: process.env.WHATSAPP_PROVIDER ?? 'mock',
    apiUrl: process.env.WHATSAPP_API_URL ?? '',
    apiToken: process.env.WHATSAPP_API_TOKEN ?? '',
    phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID ?? '',
  },
  storage: {
    driver: process.env.STORAGE_DRIVER ?? 'local',
    localPath: process.env.STORAGE_LOCAL_PATH ?? './uploads',
    s3Bucket: process.env.AWS_S3_BUCKET ?? '',
    awsRegion: process.env.AWS_REGION ?? '',
  },
  seed: {
    superAdminEmail:
      process.env.SEED_SUPER_ADMIN_EMAIL ?? 'admin@mechforce.com',
    superAdminPassword: process.env.SEED_SUPER_ADMIN_PASSWORD ?? 'ChangeMe@123',
  },
});
