import { api } from './client';
import { DocumentType } from '../constants/enums';
import { UploadedDocument } from '../types';

export interface UploadDocumentInput {
  uri: string;
  fileName: string;
  mimeType: string;
  type: DocumentType;
  orderId?: string;
  customerId?: string;
  visitId?: string;
}

export const documentsApi = {
  upload: (input: UploadDocumentInput) => {
    const form = new FormData();
    // React Native's FormData accepts this file-descriptor shape; the DOM
    // lib types don't model it, hence the `as unknown as Blob` cast.
    form.append('file', {
      uri: input.uri,
      name: input.fileName,
      type: input.mimeType,
    } as unknown as Blob);
    form.append('type', input.type);
    if (input.orderId) form.append('orderId', input.orderId);
    if (input.customerId) form.append('customerId', input.customerId);
    if (input.visitId) form.append('visitId', input.visitId);
    return api.upload<UploadedDocument>('/documents/upload', form);
  },
};
