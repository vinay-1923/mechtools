import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { randomUUID } from 'crypto';
import { mkdir, writeFile } from 'fs/promises';
import { join } from 'path';

/**
 * Storage abstraction so upload call sites never know whether files land on
 * local disk (dev) or S3 (production) — swap via STORAGE_DRIVER env var.
 */
@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private s3Client?: S3Client;

  constructor(private readonly config: ConfigService) {}

  async save(buffer: Buffer, originalName: string, mimeType: string): Promise<string> {
    const driver = this.config.get<string>('storage.driver');
    const key = `${randomUUID()}-${originalName.replace(/[^a-zA-Z0-9._-]/g, '_')}`;

    if (driver === 's3') {
      return this.saveToS3(buffer, key, mimeType);
    }
    return this.saveToLocal(buffer, key);
  }

  private async saveToLocal(buffer: Buffer, key: string): Promise<string> {
    const basePath = this.config.get<string>('storage.localPath') ?? './uploads';
    await mkdir(basePath, { recursive: true });
    await writeFile(join(basePath, key), buffer);
    return `/uploads/${key}`;
  }

  private async saveToS3(buffer: Buffer, key: string, mimeType: string): Promise<string> {
    const bucket = this.config.get<string>('storage.s3Bucket');
    const region = this.config.get<string>('storage.awsRegion');
    if (!bucket || !region) {
      throw new Error('S3 storage is not configured (AWS_S3_BUCKET / AWS_REGION)');
    }
    if (!this.s3Client) {
      this.s3Client = new S3Client({ region });
    }
    await this.s3Client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: buffer,
        ContentType: mimeType,
      }),
    );
    return `https://${bucket}.s3.${region}.amazonaws.com/${key}`;
  }
}
