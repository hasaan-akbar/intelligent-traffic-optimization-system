import fs from 'node:fs';
import PDFDocument from 'pdfkit';
import { assertWritablePath } from './fileGuard.js';

/**
 * Generates a structured ITSOS evaluation PDF report on disk inside backend/storage/reports/.
 */
export function generatePdfReportFile(targetPath, {
  title,
  reportCode,
  reportType,
  generatedAt,
  metadata = [],
  metrics = [],
  table = null,
  notes = [],
}) {
  const safePath = assertWritablePath(targetPath);

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50, size: 'A4' });
    const stream = fs.createWriteStream(safePath);

    stream.on('finish', () => resolve(safePath));
    stream.on('error', reject);
    doc.on('error', reject);

    doc.pipe(stream);

    // Header
    doc.fontSize(18).font('Helvetica-Bold').text('Intelligent Traffic Signal Optimization System (ITSOS)');
    doc.moveDown(0.3);
    doc.fontSize(14).font('Helvetica-Bold').text(title);
    doc.moveDown(0.2);
    doc
      .fontSize(9)
      .font('Helvetica')
      .fillColor('#555555')
      .text(`Report Code: ${reportCode}   |   Type: ${reportType}   |   Generated: ${generatedAt}`);
    doc.fillColor('#000000');
    doc.moveDown(1);

    // Metadata section
    if (metadata.length > 0) {
      doc.fontSize(12).font('Helvetica-Bold').text('1. Report Scope & Configuration');
      doc.moveDown(0.4);
      doc.fontSize(10).font('Helvetica');
      for (const item of metadata) {
        doc.text(`${item.label}: ${item.value ?? 'N/A'}`);
      }
      doc.moveDown(0.8);
    }

    // Metrics summary
    if (metrics.length > 0) {
      doc.fontSize(12).font('Helvetica-Bold').text('2. Recorded Performance Metrics');
      doc.moveDown(0.4);
      doc.fontSize(10).font('Helvetica');
      for (const m of metrics) {
        const unit = m.unit ? ` ${m.unit}` : '';
        doc.text(`- ${m.label}: ${m.value ?? 'N/A'}${unit}`);
      }
      doc.moveDown(0.8);
    }

    // Structured table
    if (table && Array.isArray(table.headers) && Array.isArray(table.rows) && table.rows.length > 0) {
      doc.fontSize(12).font('Helvetica-Bold').text(table.title || '3. Detailed Metrics Table');
      doc.moveDown(0.4);
      doc.fontSize(9).font('Helvetica-Bold').text(table.headers.join('  |  '));
      doc.font('Helvetica');
      for (const row of table.rows) {
        doc.text(row.map((cell) => (cell === null || cell === undefined ? '—' : String(cell))).join('  |  '));
      }
      doc.moveDown(0.8);
    }

    // Methodology & Data-Source Notes
    doc.fontSize(12).font('Helvetica-Bold').text('Methodology & Provenance Notes');
    doc.moveDown(0.4);
    doc.fontSize(9).font('Helvetica');
    const allNotes = [
      ...notes,
      'All metrics in this report are sourced directly from persisted ITSOS MySQL records and verified ML Engine artifacts.',
      'ITSOS operates exclusively in a simulated SUMO environment (SRS NFR-10).',
    ];
    for (const note of allNotes) {
      doc.text(`• ${note}`);
    }

    doc.end();
  });
}

export default generatePdfReportFile;
