import { Injectable } from '@nestjs/common';
import { DocumentType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from './storage.service';

@Injectable()
export class DocumentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  async upload(
    file: { buffer: Buffer; originalname: string; mimetype: string },
    type: DocumentType,
    uploadedById: string,
    refs: { orderId?: string; customerId?: string; visitId?: string } = {},
  ) {
    const url = await this.storage.save(file.buffer, file.originalname, file.mimetype);
    return this.prisma.document.create({
      data: {
        type,
        url,
        fileName: file.originalname,
        relatedOrderId: refs.orderId,
        relatedCustomerId: refs.customerId,
        relatedVisitId: refs.visitId,
        uploadedById,
      },
    });
  }
}
