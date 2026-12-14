import React from 'react';
import { Link } from 'react-router-dom';
import { Building2, Mail, Phone, MapPin, ShieldCheck } from 'lucide-react';

export default function StoreFooter() {
  return (
    <footer className="bg-[#172337] text-slate-300 mt-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
        <div>
          <div className="flex items-center gap-2 mb-3">
            <div className="w-8 h-8 rounded bg-[#2874f0] text-white font-black flex items-center justify-center text-sm">
              RNT
            </div>
            <div>
              <h4 className="font-bold text-white text-sm">RNT Logistic Private Limited</h4>
              <p className="text-[11px] text-slate-400">B2B Wholesale Stationery Distribution</p>
            </div>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Supplying Classmate, Paperkraft, ITC, Camlin, Faber-Castell, and institutional stationery across India
            with automated GST billing, credit control, and dedicated fleet logistics.
          </p>
          <div className="mt-3 text-[11px] text-slate-400 space-y-1">
            <div>GSTIN: <span className="text-white font-medium">27AAACR5055K1Z8</span></div>
            <div>CIN: <span className="text-white font-medium">U63090MH2020PTC341209</span></div>
          </div>
        </div>

        <div>
          <h5 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">Wholesale Catalog</h5>
          <ul className="space-y-2 text-xs">
            <li><Link to="/products?brand=classmate" className="hover:text-white">Classmate Notebooks</Link></li>
            <li><Link to="/products?brand=paperkraft" className="hover:text-white">Paperkraft Executive Range</Link></li>
            <li><Link to="/products?brand=itc" className="hover:text-white">ITC Copier & Registers</Link></li>
            <li><Link to="/products?category=pens-pencils" className="hover:text-white">Pens & Pencils Bulk Packs</Link></li>
            <li><Link to="/products?category=geometry-boxes" className="hover:text-white">Geometry Boxes & School Kits</Link></li>
          </ul>
        </div>

        <div>
          <h5 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">Distributor Portal</h5>
          <ul className="space-y-2 text-xs">
            <li><Link to="/register-distributor" className="hover:text-white">Apply for Distributorship</Link></li>
            <li><Link to="/account/orders" className="hover:text-white">Track Wholesale Orders</Link></li>
            <li><Link to="/account/invoices" className="hover:text-white">Download GST Tax Invoices</Link></li>
            <li><Link to="/account/ledger" className="hover:text-white">Credit Limit & Ledger</Link></li>
            <li><Link to="/login" className="hover:text-white">Authorized Partner Login</Link></li>
          </ul>
        </div>

        <div>
          <h5 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">Central Logistics Hub</h5>
          <div className="space-y-2.5 text-xs text-slate-300">
            <p className="flex items-start gap-2">
              <MapPin className="w-4 h-4 text-[#2874f0] shrink-0 mt-0.5" />
              9, Dharmatalla Road, Ghusuri, Howrah, Kolkata, West Bengal
            </p>
            <p className="flex items-center gap-2">
              <Phone className="w-4 h-4 text-[#2874f0] shrink-0" />
              +91 22 4890 7700
            </p>
            <p className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-[#2874f0] shrink-0" />
              orders@rntlogistic.in
            </p>
            <div className="pt-2 flex items-center gap-2 text-[11px] text-emerald-400">
              <ShieldCheck className="w-4 h-4" />
              <span>100% GST Compliant B2B Trade</span>
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-slate-700/80 py-4 px-4 text-center text-xs text-slate-400">
        © {new Date().getFullYear()} RNT Logistic Private Limited. All rights reserved. B2B Wholesale Distribution Platform.
      </div>
    </footer>
  );
}
