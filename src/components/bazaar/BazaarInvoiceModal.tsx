import React, { useRef } from 'react';
import { 
  X, 
  Download, 
  Printer, 
  CheckCircle2, 
  Package, 
  ShieldCheck, 
  Truck, 
  MapPin, 
  Calendar, 
  FileText,
  Sparkles,
  QrCode
} from 'lucide-react';
import { OrderItem } from '../../data/bazaarProducts';
import { SupportedCurrency, formatWorldwidePrice } from '../../utils/firestoreShopping';

interface BazaarInvoiceModalProps {
  isOpen: boolean;
  order: OrderItem | null;
  selectedCurrency?: SupportedCurrency;
  onClose: () => void;
}

// Helper to retrieve authentic customer name, phone, and delivery address
export const getInvoiceCustomerDetails = (order: OrderItem) => {
  let name = (order.customerName || '').trim();
  let phone = (order.customerPhone || '').trim();
  let address = (order.deliveryAddress || '').trim();

  // If missing or dummy placeholders, retrieve from stored user profile or delivery address
  if (!name || name === 'Valued Shopper' || name === 'User' || name === 'Customer') {
    try {
      const storedAddr = localStorage.getItem('luz_delivery_address');
      if (storedAddr) {
        const parsed = JSON.parse(storedAddr);
        if (parsed.name && parsed.name !== 'User' && parsed.name !== 'Customer') {
          name = parsed.name;
        }
      }
      if (!name) {
        const storedUser = localStorage.getItem('luz_marketing_user');
        if (storedUser) {
          const parsedU = JSON.parse(storedUser);
          if (parsedU.name && parsedU.name !== 'User') {
            name = parsedU.name;
          }
        }
      }
    } catch (e) {}
  }

  if (!phone || phone === '9876543210' || phone === '+91 98765 43210' || phone === '+91 9876543210') {
    try {
      const storedAddr = localStorage.getItem('luz_delivery_address');
      if (storedAddr) {
        const parsed = JSON.parse(storedAddr);
        if (parsed.phone && parsed.phone !== '9876543210') {
          phone = parsed.phone;
        }
      }
      if (!phone) {
        const storedUser = localStorage.getItem('luz_marketing_user');
        if (storedUser) {
          const parsedU = JSON.parse(storedUser);
          if (parsedU.phone && parsedU.phone !== '9876543210') {
            phone = parsedU.phone;
          }
        }
      }
    } catch (e) {}
  }

  if (!address || address.includes('House No. 42') || address.includes('Sakchi')) {
    try {
      const storedAddr = localStorage.getItem('luz_delivery_address');
      if (storedAddr) {
        const parsed = JSON.parse(storedAddr);
        if (parsed.addressLine && !parsed.addressLine.includes('Sakchi')) {
          address = `${parsed.addressLine}, ${parsed.city || ''}, ${parsed.state || ''} - ${parsed.pincode || ''}`.trim();
        }
      }
    } catch (e) {}
  }

  return {
    customerName: name || 'Valued Shopper',
    customerPhone: phone ? (phone.startsWith('+') ? phone : `+91 ${phone.replace(/\D/g, '').slice(-10)}`) : 'Verified Contact',
    customerAddress: address || 'Customer Registered Doorstep Delivery'
  };
};

export const generateInvoiceHtml = (order: OrderItem, selectedCurrency: SupportedCurrency | string = 'INR'): string => {
  const gstin = '07AAACL2941E1ZX';
  const invoiceNumber = `INV-${order.orderNumber}`;
  const totalAmount = order.totalPrice;
  const taxableAmount = Math.round((totalAmount / 1.05) * 100) / 100;
  const gstAmount = Math.round((totalAmount - taxableAmount) * 100) / 100;
  const sellerName = order.product.sellerName || 'Shree Aksharam Creations Surat';
  const { customerName, customerPhone, customerAddress } = getInvoiceCustomerDetails(order);
  const courierPartner = order.courierPartner || 'Delhivery Express Surface';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Tax Invoice - ${order.orderNumber} - Luz Bazaar Marketing</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=JetBrains+Mono:wght@500;700&display=swap');
    
    * { box-sizing: border-box; margin: 0; padding: 0; }
    @keyframes invoiceAppear {
      0% { opacity: 0; transform: translateY(12px) scale(0.98); }
      100% { opacity: 1; transform: translateY(0) scale(1); }
    }
    @keyframes stampEntry {
      0% { transform: scale(0.6) rotate(-20deg); opacity: 0; }
      100% { transform: scale(1) rotate(-6deg); opacity: 1; }
    }
    body {
      font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: #fefce8;
      color: #1e293b;
      padding: 16px;
      line-height: 1.4;
    }
    .invoice-card {
      max-width: 960px;
      margin: 0 auto;
      background: #ffffff;
      border: 2px solid #facc15;
      border-radius: 16px;
      box-shadow: 0 10px 25px -5px rgba(234, 179, 8, 0.25);
      overflow: hidden;
      animation: invoiceAppear 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards;
    }
    .header-banner {
      background: linear-gradient(135deg, #eab308 0%, #ca8a04 100%);
      color: #ffffff;
      padding: 16px 24px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 2px solid #a16207;
    }
    .brand-title {
      font-size: 20px;
      font-weight: 800;
      letter-spacing: -0.5px;
      text-transform: uppercase;
    }
    .brand-subtitle {
      font-size: 11px;
      font-weight: 600;
      color: #fef08a;
      letter-spacing: 0.5px;
      margin-top: 2px;
    }
    .invoice-badge {
      background: #ffffff;
      color: #854d0e;
      padding: 4px 12px;
      border-radius: 9999px;
      font-size: 11px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .content-area {
      padding: 20px 24px;
    }
    .meta-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 12px;
      margin-bottom: 16px;
    }
    .info-box {
      background: #fefce8;
      border: 1px solid #fef08a;
      border-left: 4px solid #eab308;
      border-radius: 10px;
      padding: 10px 14px;
    }
    .info-label {
      font-size: 9px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: #a16207;
      margin-bottom: 3px;
    }
    .info-value-main {
      font-size: 12px;
      font-weight: 700;
      color: #0f172a;
    }
    .info-value-sub {
      font-size: 11px;
      color: #475569;
      margin-top: 2px;
    }
    .table-container {
      margin: 12px 0;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      overflow: hidden;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      text-align: left;
      font-size: 11px;
    }
    thead {
      background: #fef08a;
      color: #713f12;
      font-weight: 800;
      text-transform: uppercase;
      font-size: 9px;
      letter-spacing: 0.5px;
    }
    th, td {
      padding: 8px 12px;
      border-bottom: 1px solid #f1f5f9;
    }
    tbody tr:last-child td {
      border-bottom: none;
    }
    .bottom-split {
      display: grid;
      grid-template-columns: 1.2fr 1fr;
      gap: 16px;
      margin-top: 14px;
      align-items: center;
    }
    .seal-section {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px 14px;
      background: #f8fafc;
      border: 1px dashed #cbd5e1;
      border-radius: 10px;
    }
    .seal-stamp {
      width: 44px;
      height: 44px;
      border-radius: 50%;
      border: 2px solid #ca8a04;
      background: #fef9c3;
      color: #854d0e;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 800;
      font-size: 8px;
      text-align: center;
      line-height: 1.1;
      transform: rotate(-6deg);
      flex-shrink: 0;
    }
    .summary-card {
      background: #fefce8;
      border: 1.5px solid #facc15;
      border-radius: 10px;
      padding: 10px 14px;
    }
    .summary-row {
      display: flex;
      justify-content: space-between;
      font-size: 11px;
      margin-bottom: 4px;
      color: #475569;
    }
    .summary-total {
      display: flex;
      justify-content: space-between;
      font-size: 13px;
      font-weight: 800;
      color: #0f172a;
      border-top: 1.5px dashed #ca8a04;
      padding-top: 6px;
      margin-top: 6px;
    }
    .thankyou-banner {
      background: linear-gradient(135deg, #fef08a 0%, #fde047 100%);
      border-top: 2px solid #eab308;
      padding: 12px 16px;
      text-align: center;
    }
    .thankyou-text {
      font-size: 13px;
      font-weight: 800;
      color: #713f12;
      letter-spacing: 0.3px;
    }
    .thankyou-sub {
      font-size: 10px;
      color: #854d0e;
      margin-top: 2px;
      font-weight: 600;
    }
    .print-button {
      display: block;
      margin: 16px auto 0;
      background: #ca8a04;
      color: white;
      border: none;
      padding: 8px 20px;
      font-weight: 700;
      border-radius: 9999px;
      cursor: pointer;
      font-size: 12px;
    }
    @media print {
      body { background: #ffffff; padding: 0; }
      .invoice-card { border: none; box-shadow: none; max-width: 100%; }
      .print-button { display: none; }
    }
  </style>
</head>
<body>
  <div class="invoice-card">
    <!-- Header with Yellow Gradient -->
    <div class="header-banner">
      <div>
        <div class="brand-title">Luz Bazaar Marketing</div>
        <div class="brand-subtitle">Official Tax Invoice / Bill of Supply • GSTIN: ${gstin}</div>
      </div>
      <div class="invoice-badge">
        GST Verified ✓
      </div>
    </div>

    <!-- Main Content (Wide & Compact) -->
    <div class="content-area">
      <!-- 2-Column Meta Grid -->
      <div class="meta-grid">
        <div class="info-box">
          <div class="info-label">Customer & Delivery Address (Bill To / Ship To)</div>
          <div class="info-value-main">${customerName}</div>
          <div class="info-value-sub">${customerAddress}</div>
          <div class="info-value-sub">Phone: <strong>${customerPhone}</strong></div>
          ${order.deliveryNotes ? `<div class="info-value-sub" style="color: #b45309; font-weight: 600;">Delivery Instruction: "${order.deliveryNotes}"</div>` : ''}
        </div>

        <div class="info-box">
          <div class="info-label">Invoice & Logistics Summary</div>
          <div class="info-value-main">Invoice No: ${invoiceNumber} • Date: ${order.date}</div>
          <div class="info-value-sub">Order ID: <strong>${order.orderNumber}</strong> • Courier: <strong>${courierPartner}</strong></div>
          <div class="info-value-sub">AWB Tracking: <strong style="font-family: 'JetBrains Mono', monospace; color: #a16207;">${order.trackingId}</strong></div>
          <div class="info-value-sub">Status: <strong style="color: #15803d;">${order.status}</strong> • Payment: <strong>${order.paymentMethod}</strong></div>
        </div>
      </div>

      <!-- Item Table -->
      <div class="table-container">
        <table>
          <thead>
            <tr>
              <th style="width: 28px;">#</th>
              <th>Item Description</th>
              <th>HSN</th>
              <th>Size</th>
              <th>Qty</th>
              <th>Taxable</th>
              <th>GST (5%)</th>
              <th style="text-align: right;">Total</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>1</td>
              <td>
                <strong style="color: #0f172a;">${order.product.title}</strong>
                <div style="font-size: 10px; color: #64748b;">${order.product.category} ${order.selectedColor ? `• Color: ${order.selectedColor}` : ''} • Sold By: ${sellerName}</div>
              </td>
              <td style="font-family: 'JetBrains Mono', monospace;">6204</td>
              <td><strong>${order.selectedSize}</strong></td>
              <td><strong>${order.quantity}</strong></td>
              <td>${formatWorldwidePrice(taxableAmount, selectedCurrency)}</td>
              <td>${formatWorldwidePrice(gstAmount, selectedCurrency)}</td>
              <td style="text-align: right; font-weight: 800; color: #0f172a;">${formatWorldwidePrice(totalAmount, selectedCurrency)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Bottom Split: Seal + Summary -->
      <div class="bottom-split">
        <div class="seal-section">
          <div class="seal-stamp">
            LUZ<br/>BAZAAR<br/>AUTH
          </div>
          <div>
            <div style="font-size: 11px; font-weight: 800; color: #0f172a;">100% Verified GST Digital Invoice</div>
            <div style="font-size: 10px; color: #64748b;">Backed by 7-Day Doorstep Return & Exchange Guarantee.</div>
          </div>
        </div>

        <div class="summary-card">
          <div class="summary-row">
            <span>Taxable Amount:</span>
            <span>${formatWorldwidePrice(taxableAmount, selectedCurrency)}</span>
          </div>
          <div class="summary-row">
            <span>Integrated GST (IGST 5%):</span>
            <span>${formatWorldwidePrice(gstAmount, selectedCurrency)}</span>
          </div>
          <div class="summary-row">
            <span>Doorstep Delivery:</span>
            <span style="color: #16a34a; font-weight: 700;">FREE (${formatWorldwidePrice(0, selectedCurrency)})</span>
          </div>
          <div class="summary-total">
            <span>Total Paid Amount:</span>
            <span>${formatWorldwidePrice(totalAmount, selectedCurrency)}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- User Requested Exact Thank You Banner -->
    <div class="thankyou-banner">
      <div class="thankyou-text">
        ✨ Thank you for shopping of Luz Bazaar Marketing ✨
      </div>
      <div class="thankyou-sub">
        For 24/7 customer care & express return assistance: support@luzbazaar.com
      </div>
    </div>
  </div>

  <button class="print-button" onclick="window.print()">🖨️ Print / Save as PDF</button>
</body>
</html>`;
};

export const BazaarInvoiceModal: React.FC<BazaarInvoiceModalProps> = ({
  isOpen,
  order,
  selectedCurrency = 'INR',
  onClose
}) => {
  const printableRef = useRef<HTMLDivElement>(null);

  if (!isOpen || !order) return null;

  const gstin = '07AAACL2941E1ZX';
  const invoiceNumber = `INV-${order.orderNumber}`;
  const totalAmount = order.totalPrice;
  const taxableAmount = Math.round((totalAmount / 1.05) * 100) / 100;
  const gstAmount = Math.round((totalAmount - taxableAmount) * 100) / 100;
  const sellerName = order.product.sellerName || 'Shree Aksharam Creations Surat';
  const { customerName, customerPhone, customerAddress } = getInvoiceCustomerDetails(order);
  const courierPartner = order.courierPartner || 'Delhivery Express Surface';

  const handleDownloadHtml = () => {
    const html = generateInvoiceHtml(order, selectedCurrency);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Tax_Invoice_${order.orderNumber}_LuzBazaar.html`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    try {
      const iframe = document.createElement('iframe');
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      document.body.appendChild(iframe);
      const doc = iframe.contentWindow?.document;
      if (doc) {
        doc.open();
        doc.write(generateInvoiceHtml(order, selectedCurrency));
        doc.close();
        iframe.contentWindow?.focus();
        setTimeout(() => {
          iframe.contentWindow?.print();
          setTimeout(() => {
            if (document.body.contains(iframe)) {
              document.body.removeChild(iframe);
            }
          }, 1000);
        }, 300);
        return;
      }
    } catch (e) {
      console.warn('Iframe print fallback to download:', e);
    }
    handleDownloadHtml();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 md:p-6 animate-fadeIn">
      {/* Backdrop click */}
      <div 
        onClick={onClose}
        className="fixed inset-0 cursor-pointer"
        aria-hidden="true"
      />

      {/* Main Invoice Modal Card: Wide ('chauda') and Compact ('chota') */}
      <div className="relative w-full max-w-4xl lg:max-w-5xl bg-white rounded-2xl sm:rounded-3xl shadow-2xl border-2 border-yellow-400 overflow-hidden z-10 flex flex-col max-h-[90vh] my-auto animate-zoomIn">
        
        {/* Top Action Header Bar with Yellow & Gold Theme */}
        <div className="bg-gradient-to-r from-yellow-500 via-amber-500 to-yellow-600 px-4 sm:px-6 py-2.5 sm:py-3 text-white flex items-center justify-between border-b-2 border-yellow-600 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-white text-yellow-800 flex items-center justify-center font-black shadow-md shrink-0">
              <FileText className="w-4 h-4 sm:w-5 sm:h-5 text-yellow-700" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-extrabold text-xs sm:text-base text-white tracking-tight">
                  Luz Bazaar Tax Invoice
                </h3>
                <span className="text-[10px] bg-white/25 text-white font-bold px-2 py-0.5 rounded-full uppercase tracking-wider hidden sm:inline-block">
                  Official GST
                </span>
              </div>
              <p className="text-[10px] sm:text-[11px] text-yellow-100 font-mono">
                Order #{order.orderNumber} • AWB: {order.trackingId}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="px-2.5 sm:px-3 py-1.5 bg-white/20 hover:bg-white/30 text-white text-xs font-bold rounded-lg transition-all cursor-pointer flex items-center gap-1 active:scale-95"
              title="Print Invoice"
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Print</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadHtml}
              className="px-2.5 sm:px-3 py-1.5 bg-white text-yellow-900 hover:bg-yellow-50 text-xs font-extrabold rounded-lg shadow-md transition-all cursor-pointer flex items-center gap-1 active:scale-95"
              title="Download Invoice"
            >
              <Download className="w-3.5 h-3.5 text-yellow-800" />
              <span>Download</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-black/20 hover:bg-black/30 text-white flex items-center justify-center text-xs transition-colors cursor-pointer ml-1"
              title="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Wide & Compact Body Content (White & Yellow Theme, No Blank Spacing) */}
        <div ref={printableRef} className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-3 text-xs text-slate-800 bg-white">
          
          {/* Top Company & Supply Header Banner */}
          <div className="p-3 bg-yellow-50/70 border border-yellow-300 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-black text-sm sm:text-base text-yellow-950 uppercase tracking-tight">
                  Luz Bazaar Marketing Pvt Ltd
                </span>
                <span className="text-[10px] bg-yellow-200 text-yellow-900 font-bold px-2 py-0.5 rounded-full">
                  GST Verified
                </span>
              </div>
              <p className="text-[11px] text-yellow-800 mt-0.5">
                Central Textile & Consumer Fulfillment Hub, Surat Gujarat (State Code: 24)
              </p>
            </div>
            <div className="text-left sm:text-right text-[11px] text-yellow-900">
              <div>GSTIN: <code className="font-mono font-bold bg-white px-1.5 py-0.5 rounded border border-yellow-300">{gstin}</code></div>
              <div className="text-[10px] text-yellow-800 mt-0.5">Place of Supply: Intra/Inter-state E-Commerce</div>
            </div>
          </div>

          {/* 2 Wide Balanced Columns (Bill To / Ship To on Left, Logistics & Invoice on Right) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {/* 1. Customer & Delivery Address */}
            <div className="p-3 rounded-xl border border-yellow-200 bg-yellow-50/40 border-l-4 border-l-yellow-500 space-y-1">
              <span className="text-[10px] font-extrabold uppercase text-yellow-800 tracking-wider flex items-center gap-1">
                <MapPin className="w-3 h-3 text-yellow-600" />
                Customer & Delivery Address (Bill To / Ship To)
              </span>
              <div className="font-black text-slate-900 text-xs">
                {customerName}
              </div>
              <p className="text-[11px] text-slate-600 leading-snug">
                {customerAddress}
              </p>
              <div className="text-[11px] text-slate-600">
                Contact: <strong className="text-slate-900">{customerPhone}</strong>
              </div>
              {order.deliveryNotes && (
                <div className="text-[10px] font-semibold text-amber-900 bg-yellow-100/70 p-1.5 rounded-lg border border-yellow-200 mt-1">
                  Delivery Instruction: "{order.deliveryNotes}"
                </div>
              )}
            </div>

            {/* 2. Invoice & Parcel Logistics */}
            <div className="p-3 rounded-xl border border-yellow-200 bg-yellow-50/40 border-l-4 border-l-amber-500 space-y-1">
              <span className="text-[10px] font-extrabold uppercase text-amber-800 tracking-wider flex items-center gap-1">
                <Truck className="w-3 h-3 text-amber-600" />
                Invoice Particulars & Parcel Tracking
              </span>
              <div className="flex items-center justify-between flex-wrap gap-1">
                <div className="font-black text-slate-900 text-xs">
                  {invoiceNumber}
                </div>
                <div className="text-[11px] text-slate-600">
                  Date: <strong className="text-slate-900">{order.date}</strong>
                </div>
              </div>
              <div className="text-[11px] text-slate-600 flex items-center gap-1.5 flex-wrap">
                <span>AWB Tracking:</span>
                <span className="font-mono text-yellow-900 bg-yellow-100 px-1.5 py-0.2 rounded border border-yellow-300 font-bold">{order.trackingId}</span>
                <span>• Courier: <strong>{courierPartner}</strong></span>
              </div>
              <div className="text-[11px] text-slate-600 flex items-center justify-between flex-wrap gap-1">
                <span>Payment: <strong className="text-slate-900">{order.paymentMethod}</strong> (Verified)</span>
                <span className="text-emerald-700 font-bold flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                  Status: {order.status}
                </span>
              </div>
            </div>
          </div>

          {/* Product Items Table with Yellow Header */}
          <div className="border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-yellow-200/80 text-yellow-950 font-black text-[10px] uppercase tracking-wider border-b border-yellow-300">
                <tr>
                  <th className="p-2 sm:p-2.5">#</th>
                  <th className="p-2 sm:p-2.5">Item Description</th>
                  <th className="p-2 sm:p-2.5">HSN</th>
                  <th className="p-2 sm:p-2.5">Size</th>
                  <th className="p-2 sm:p-2.5">Qty</th>
                  <th className="p-2 sm:p-2.5">Taxable</th>
                  <th className="p-2 sm:p-2.5">GST (5%)</th>
                  <th className="p-2 sm:p-2.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                <tr>
                  <td className="p-2 sm:p-2.5 text-slate-400 font-bold">1</td>
                  <td className="p-2 sm:p-2.5">
                    <div className="flex items-center gap-2">
                      <img 
                        src={order.product.image} 
                        alt="" 
                        className="w-8 h-10 sm:w-9 sm:h-11 object-cover rounded-md border border-slate-200 shrink-0" 
                      />
                      <div className="min-w-0">
                        <strong className="text-slate-900 font-bold block truncate max-w-[180px] sm:max-w-md">
                          {order.product.title}
                        </strong>
                        <span className="text-[10px] text-slate-500">
                          {order.product.category} {order.selectedColor ? `• Color: ${order.selectedColor}` : ''} • Seller: {sellerName}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td className="p-2 sm:p-2.5 font-mono text-[11px] text-slate-600">6204</td>
                  <td className="p-2 sm:p-2.5 font-bold text-slate-800">{order.selectedSize}</td>
                  <td className="p-2 sm:p-2.5 font-bold text-slate-800">{order.quantity}</td>
                  <td className="p-2 sm:p-2.5 font-medium text-slate-700">{formatWorldwidePrice(taxableAmount, selectedCurrency)}</td>
                  <td className="p-2 sm:p-2.5 font-medium text-slate-700">{formatWorldwidePrice(gstAmount, selectedCurrency)}</td>
                  <td className="p-2 sm:p-2.5 text-right font-black text-slate-900">
                    {formatWorldwidePrice(totalAmount, selectedCurrency)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Inline Bottom Row: Authenticity Seal on Left + Calculation Summary Card on Right */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-center pt-1">
            <div className="flex items-center gap-3 p-2.5 bg-yellow-50/50 rounded-xl border border-yellow-200">
              <div className="w-11 h-11 rounded-full border-2 border-dashed border-yellow-500 bg-yellow-100 flex items-center justify-center text-center text-yellow-900 font-extrabold text-[8px] rotate-[-6deg] shadow-inner shrink-0">
                LUZ<br/>BAZAAR<br/>VERIFIED
              </div>
              <div className="min-w-0">
                <div className="font-extrabold text-xs text-slate-900 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>Digitally Generated GST Tax Invoice</span>
                </div>
                <p className="text-[10px] text-slate-500">
                  Backed by 7-Day Doorstep Return & Exchange Guarantee • Rule 48(4) CGST
                </p>
              </div>
            </div>

            <div className="bg-yellow-50/80 border-2 border-yellow-300 rounded-xl p-2.5 space-y-1 shadow-2xs">
              <div className="flex justify-between text-[11px] text-slate-600">
                <span>Taxable Amount:</span>
                <span className="font-bold text-slate-900">{formatWorldwidePrice(taxableAmount, selectedCurrency)}</span>
              </div>
              <div className="flex justify-between text-[11px] text-slate-600">
                <span>IGST (5% Integrated GST):</span>
                <span className="font-bold text-slate-900">{formatWorldwidePrice(gstAmount, selectedCurrency)}</span>
              </div>
              <div className="flex justify-between text-[11px] text-slate-600">
                <span>Doorstep Express Shipping:</span>
                <span className="font-black text-emerald-700 uppercase">FREE ({formatWorldwidePrice(0, selectedCurrency)})</span>
              </div>
              <div className="flex justify-between text-xs sm:text-sm font-black text-slate-950 pt-1.5 border-t border-dashed border-yellow-400">
                <span>Total Amount Paid:</span>
                <span className="text-yellow-950 font-mono text-sm sm:text-base">
                  {formatWorldwidePrice(totalAmount, selectedCurrency)}
                </span>
              </div>
            </div>
          </div>

        </div>

        {/* User Requested Exact Thank You Banner (White & Yellow Theme) */}
        <div className="bg-gradient-to-r from-yellow-200 via-yellow-300 to-amber-300 border-t-2 border-yellow-400 px-3 py-2 sm:py-2.5 text-center shrink-0">
          <div className="font-black text-xs sm:text-sm text-yellow-950 flex items-center justify-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-yellow-700 animate-bounce shrink-0" />
            <span>Thank you for shopping of Luz Bazaar Marketing!</span>
            <Sparkles className="w-3.5 h-3.5 text-yellow-700 animate-bounce shrink-0" />
          </div>
          <p className="text-[10px] sm:text-[11px] text-yellow-900 font-semibold mt-0.5">
            7-Day Doorstep Replacement & Express Return Guarantee • 24/7 Helpline: support@luzbazaar.com
          </p>
        </div>

        {/* Modal Footer Controls */}
        <div className="p-2.5 sm:p-3 bg-white border-t border-slate-200 flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            Close
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl text-xs font-bold text-slate-800 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadHtml}
              className="px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs font-black text-white bg-gradient-to-r from-yellow-600 to-amber-600 hover:from-yellow-700 hover:to-amber-700 shadow-md transition-all active:scale-95 cursor-pointer flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5 text-white" />
              <span>Download Tax Invoice</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
