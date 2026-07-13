import { Injectable } from '@nestjs/common';
import PDFDocument from 'pdfkit';

interface ChallanOrderItem {
  productName: string;
  sku: string;
  quantity: number;
  unitPrice: string;
  total: string;
}

export interface ChallanData {
  documentTitle: 'Delivery Challan' | 'Packing Slip';
  orderNumber: string;
  challanNumber?: string;
  date: Date;
  customerName: string;
  customerAddress?: string;
  customerPhone: string;
  transportName?: string;
  vehicleNumber?: string;
  driverName?: string;
  trackingNumber?: string;
  items: ChallanOrderItem[];
}

/** Renders delivery challans / packing slips as PDF buffers using pdfkit — no headless browser required. */
@Injectable()
export class PdfService {
  async renderChallan(data: ChallanData): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ margin: 50 });
      const chunks: Buffer[] = [];
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      doc.fontSize(18).text('MECHFORCE', { continued: true }).fontSize(10).text('  MECHTOOLS Platform', { align: 'left' });
      doc.moveDown(0.5);
      doc.fontSize(14).text(data.documentTitle, { align: 'right' });
      doc.fontSize(10).text(`Order #: ${data.orderNumber}`, { align: 'right' });
      if (data.challanNumber) doc.text(`Challan #: ${data.challanNumber}`, { align: 'right' });
      doc.text(`Date: ${data.date.toLocaleDateString()}`, { align: 'right' });
      doc.moveDown();

      doc.fontSize(12).text('Bill To:', { underline: true });
      doc.fontSize(10).text(data.customerName);
      if (data.customerAddress) doc.text(data.customerAddress);
      doc.text(data.customerPhone);
      doc.moveDown();

      if (data.transportName || data.vehicleNumber || data.driverName || data.trackingNumber) {
        doc.fontSize(12).text('Transport Details:', { underline: true });
        doc.fontSize(10);
        if (data.transportName) doc.text(`Transport: ${data.transportName}`);
        if (data.vehicleNumber) doc.text(`Vehicle Number: ${data.vehicleNumber}`);
        if (data.driverName) doc.text(`Driver: ${data.driverName}`);
        if (data.trackingNumber) doc.text(`Tracking Number: ${data.trackingNumber}`);
        doc.moveDown();
      }

      doc.fontSize(12).text('Items:', { underline: true });
      doc.moveDown(0.3);
      const startX = doc.x;
      doc.fontSize(9).font('Helvetica-Bold');
      doc.text('SKU', startX, doc.y, { width: 80, continued: true });
      doc.text('Product', startX + 80, doc.y, { width: 220, continued: true });
      doc.text('Qty', startX + 300, doc.y, { width: 60, continued: true });
      doc.text('Unit Price', startX + 360, doc.y, { width: 80, continued: true });
      doc.text('Total', startX + 440, doc.y, { width: 80 });
      doc.font('Helvetica');
      doc.moveDown(0.3);

      for (const item of data.items) {
        const y = doc.y;
        doc.text(item.sku, startX, y, { width: 80, continued: true });
        doc.text(item.productName, startX + 80, y, { width: 220, continued: true });
        doc.text(String(item.quantity), startX + 300, y, { width: 60, continued: true });
        doc.text(item.unitPrice, startX + 360, y, { width: 80, continued: true });
        doc.text(item.total, startX + 440, y, { width: 80 });
      }

      doc.moveDown(2);
      doc.fontSize(8).fillColor('gray').text(
        'This is a system-generated document from the MECHTOOLS platform.',
        { align: 'center' },
      );

      doc.end();
    });
  }

  /** Generic tabular report renderer — used by ReportsService for "Export PDF". */
  async renderTable(
    title: string,
    columns: { header: string; width: number }[],
    rows: string[][],
  ): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ margin: 40, size: 'A4', layout: 'landscape' });
      const chunks: Buffer[] = [];
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      doc.fontSize(16).text(`MECHFORCE — ${title}`, { align: 'left' });
      doc.fontSize(9).fillColor('gray').text(new Date().toLocaleString(), { align: 'left' });
      doc.fillColor('black');
      doc.moveDown();

      const startX = doc.x;
      const rowHeight = 18;

      const drawHeader = () => {
        doc.font('Helvetica-Bold').fontSize(9);
        let x = startX;
        const y = doc.y;
        for (const col of columns) {
          doc.text(col.header, x, y, { width: col.width });
          x += col.width;
        }
        doc.font('Helvetica');
        doc.moveDown();
        doc.moveTo(startX, doc.y).lineTo(x, doc.y).strokeColor('#cccccc').stroke();
        doc.moveDown(0.3);
      };

      drawHeader();

      for (const row of rows) {
        if (doc.y > doc.page.height - 60) {
          doc.addPage();
          drawHeader();
        }
        let x = startX;
        const y = doc.y;
        doc.fontSize(8);
        row.forEach((cell, i) => {
          doc.text(cell ?? '-', x, y, { width: columns[i].width });
          x += columns[i].width;
        });
        doc.y = y + rowHeight;
      }

      doc.end();
    });
  }
}
