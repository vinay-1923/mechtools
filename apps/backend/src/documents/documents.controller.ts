import {
  Body,
  Controller,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { DocumentType, Role } from '@prisma/client';
import { DocumentsService } from './documents.service';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthUser } from '../common/interfaces/auth-user.interface';

@ApiTags('documents')
@ApiBearerAuth()
@Controller({ path: 'documents', version: '1' })
@Roles(Role.SUPER_ADMIN, Role.ADMIN, Role.SALES_EXECUTIVE, Role.STORE_MANAGER)
export class DocumentsController {
  constructor(private readonly documentsService: DocumentsService) {}

  @Post('upload')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file'))
  upload(
    @CurrentUser() user: AuthUser,
    @UploadedFile() file: Express.Multer.File,
    @Body('type') type: DocumentType,
    @Body('orderId') orderId?: string,
    @Body('customerId') customerId?: string,
    @Body('visitId') visitId?: string,
  ) {
    return this.documentsService.upload(file, type, user.id, {
      orderId,
      customerId,
      visitId,
    });
  }
}
