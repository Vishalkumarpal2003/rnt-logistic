const PDFDocument = require('pdfkit');

function formatCurrency(val) {
  return `INR ${Number(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function generateInvoicePdfBuffer(invoice) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 36, size: 'A4' });
      const chunks = [];
      doc.on('data', (c) => chunks.push(c));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const comp = invoice.companySnapshot || {};
      const dist = invoice.distributorSnapshot || {};

      // Header Banner
      doc.rect(36, 36, 523, 62).fill('#1e40af');
      doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(16).text(comp.name || 'RNT LOGISTIC PRIVATE LIMITED', 48, 46);
      doc.font('Helvetica').fontSize(8.5).text(comp.address || '', 48, 66, { width: 340 });
      doc.font('Helvetica-Bold').fontSize(9).text(`GSTIN: ${comp.gstin || '27AAACR5055K1Z8'}`, 400, 48, { align: 'right', width: 148 });
      doc.font('Helvetica').fontSize(8.5).text('TAX INVOICE (B2B WHOLESALE)', 400, 62, { align: 'right', width: 148 });
      doc.text(`State: ${comp.state || 'Maharashtra'}`, 400, 75, { align: 'right', width: 148 });

      // Invoice Meta & Distributor Details
      let y = 112;
      doc.fillColor('#111827').font('Helvetica-Bold').fontSize(10).text('Invoice Details', 36, y);
      doc.text('Bill To / Ship To (Distributor)', 290, y);

      y += 16;
      doc.font('Helvetica').fontSize(9);
      doc.text(`Invoice No: ${invoice.invoiceNumber}`, 36, y);
      doc.text(`Invoice Date: ${new Date(invoice.invoiceDate).toLocaleDateString('en-IN')}`, 36, y + 14);
      doc.text(`Due Date: ${new Date(invoice.dueDate).toLocaleDateString('en-IN')}`, 36, y + 28);
      doc.text(`Payment Status: ${invoice.paymentStatus}`, 36, y + 42);
      doc.text(`Supply Type: ${invoice.isInterState ? 'Inter-State (IGST)' : 'Intra-State (CGST + SGST)'}`, 36, y + 56);

      doc.font('Helvetica-Bold').text(dist.companyName || '', 290, y, { width: 265 });
      doc.font('Helvetica').text(`GSTIN: ${dist.gstin || ''}`, 290, y + 14);
      doc.text(`Billing: ${dist.billingAddress || ''}`, 290, y + 28, { width: 265 });
      doc.text(`Shipping: ${dist.shippingAddress || ''}`, 290, y + 52, { width: 265 });

      // Table Header
      y = 205;
      doc.rect(36, y, 523, 22).fill('#eff6ff');
      doc.fillColor('#1e3a8a').font('Helvetica-Bold').fontSize(8);
      const cols = [
        { label: '#', x: 40, w: 18 },
        { label: 'Product / SKU', x: 58, w: 148 },
        { label: 'HSN', x: 208, w: 48 },
        { label: 'Qty & Unit', x: 258, w: 58 },
        { label: 'Rate', x: 318, w: 52 },
        { label: 'Taxable', x: 372, w: 58 },
        { label: 'GST', x: 432, w: 56 },
        { label: 'Total', x: 490, w: 65 },
      ];
      cols.forEach((c) => doc.text(c.label, c.x, y + 7, { width: c.w }));

      y += 26;
      doc.fillColor('#111827').font('Helvetica').fontSize(8);
      (invoice.items || []).forEach((item, idx) => {
        if (y > 700) {
          doc.addPage();
          y = 40;
        }
        const gstLabel = invoice.isInterState
          ? `IGST ${item.gstRate}%`
          : `C+S ${item.gstRate}%`;
        doc.text(String(idx + 1), 40, y, { width: 18 });
        doc.text(`${item.productName}\n(${item.sku})`, 58, y, { width: 148 });
        doc.text(item.hsnCode || '-', 208, y, { width: 48 });
        doc.text(`${item.quantity} ${item.unitName}\n(${item.baseQuantity} pcs)`, 258, y, { width: 58 });
        doc.text(Number(item.unitPrice || 0).toFixed(2), 318, y, { width: 52 });
        doc.text(Number(item.taxableAmount || 0).toFixed(2), 372, y, { width: 58 });
        doc.text(`${gstLabel}\n${Number((item.cgst || 0) + (item.sgst || 0) + (item.igst || 0)).toFixed(2)}`, 432, y, { width: 56 });
        doc.text(Number(item.totalAmount || 0).toFixed(2), 490, y, { width: 65 });
        y += 28;
        doc.moveTo(36, y - 4).lineTo(559, y - 4).strokeColor('#e5e7eb').stroke();
      });

      // Totals Summary
      y += 10;
      const summaryX = 340;
      doc.font('Helvetica').fontSize(9).fillColor('#111827');
      doc.text(`Subtotal:`, summaryX, y);
      doc.text(formatCurrency(invoice.subtotal), 445, y, { align: 'right', width: 112 });
      y += 15;
      doc.text(`Discount:`, summaryX, y);
      doc.text(`- ${formatCurrency(invoice.discountTotal)}`, 445, y, { align: 'right', width: 112 });
      y += 15;
      doc.text(`Taxable Value:`, summaryX, y);
      doc.text(formatCurrency(invoice.taxableTotal), 445, y, { align: 'right', width: 112 });
      y += 15;
      if (invoice.isInterState) {
        doc.text(`IGST:`, summaryX, y);
        doc.text(formatCurrency(invoice.igstTotal), 445, y, { align: 'right', width: 112 });
        y += 15;
      } else {
        doc.text(`CGST:`, summaryX, y);
        doc.text(formatCurrency(invoice.cgstTotal), 445, y, { align: 'right', width: 112 });
        y += 15;
        doc.text(`SGST:`, summaryX, y);
        doc.text(formatCurrency(invoice.sgstTotal), 445, y, { align: 'right', width: 112 });
        y += 15;
      }
      doc.rect(summaryX - 6, y, 225, 22).fill('#1e40af');
      doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(10);
      doc.text(`Grand Total:`, summaryX, y + 6);
      doc.text(formatCurrency(invoice.totalAmount), 445, y + 6, { align: 'right', width: 112 });

      // Amount in Words + Bank Details
      y += 36;
      doc.fillColor('#111827').font('Helvetica-Bold').fontSize(8.5).text('Amount in Words:', 36, y);
      doc.font('Helvetica').text(invoice.amountInWords || '', 120, y, { width: 435 });

      y += 22;
      const bank = comp.bankDetails || {};
      doc.font('Helvetica-Bold').text('Bank Details for NEFT / RTGS:', 36, y);
      doc.font('Helvetica').text(
        `${bank.bankName || 'HDFC Bank'} | A/C: ${bank.accountNumber || '50200048910234'} | IFSC: ${bank.ifsc || 'HDFC0000142'} | Branch: ${bank.branch || 'Ghusuri Howrah'}`,
        36,
        y + 12
      );

      doc.font('Helvetica-Bold').text('For RNT Logistic Private Limited', 380, y + 32);
      doc.font('Helvetica').fontSize(8).text('Authorized Signatory (Computer Generated Tax Invoice)', 380, y + 54);

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

module.exports = { generateInvoicePdfBuffer };
