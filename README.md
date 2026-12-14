# RNT Logistic Private Limited — B2B Wholesale Stationery E-Commerce & ERP Platform

A full-stack MERN (MongoDB, Express.js, React, Node.js) B2B wholesale stationery e-commerce and distribution management platform inspired by Flipkart's shopping experience and tailored for **RNT Logistic Private Limited**.

## Tech Stack
- **Frontend**: React 18, Vite, Tailwind CSS v4, Redux Toolkit, React Router, Axios, Lucide React, Recharts, SheetJS (`xlsx`).
- **Backend**: Node.js, Express.js, Mongoose, JWT, bcryptjs, PDFKit (GST Tax Invoice PDF), Multer + Cloudinary support.
- **Database**: MongoDB (`MONGODB_URI` with automatic `MongoMemoryReplSet` fallback in development/test when no local `mongod` is running).

## Features Implemented
1. **Flipkart-Inspired B2B Storefront**:
   - Blue-and-white RNT Logistic brand header, search bar with live autocomplete, category strip, promotional banners, brand collections (`Classmate`, `Paperkraft`, `ITC`, `Camlin`, `Faber-Castell`, `Reynolds`), best sellers, recommended & featured SKUs.
   - Product listing with brand/category/price/availability filters & sorting.
   - Product details with multiple images, specifications, HSN/GST, tier-based wholesale pricing, MOQ, stock availability, and configurable Carton/Box/Piece conversion selector.
   - Persistent MongoDB cart with packaging conversions, GST split (`CGST`/`SGST`/`IGST`), Minimum Order Value (MOV) enforcement, and B2B checkout restricted strictly to approved distributors.
2. **Distributor Account Portal**:
   - Profile & Saved Delivery Addresses, Order History & Live Shipment Timeline (`LR/GR` tracking, Vehicle/Driver details), One-Click Reorder, GST Invoice PDF Downloads, Payments & Running Balance Ledger, Credit Limit tracking, Return/Credit Note requests, and Notifications.
3. **Complete 20-Module ERP Admin Dashboard (`/admin`)**:
   - `1. Dashboard` • `2. Products` • `3. Brands` • `4. Categories` • `5. Distributors` • `6. Orders` • `7. Inventory` • `8. Warehouses` • `9. Suppliers` • `10. Purchase Orders` • `11. Sales` • `12. GST Invoices` • `13. Payments` • `14. Distributor Ledger` • `15. Transport` • `16. Shipments` • `17. Returns` • `18. Employees` • `19. Reports` • `20. Settings` (+ Audit Logs).

## Running Locally
1. Backend API:
   ```bash
   npm --prefix server run dev
   ```
2. Frontend Storefront & ERP:
   ```bash
   npm --prefix client run dev
   ```
3. Run Backend Integration Tests:
   ```bash
   npm --prefix server test
   ```
4. Build Production Frontend:
   ```bash
   npm --prefix client run build
   ```

## Seeded Demo Credentials
- **Super Admin ERP**: `superadmin@rntlogistic.in` / `Password@123`
- **Operations Admin**: `admin@rntlogistic.in` / `Password@123`
- **Approved Distributor (Gold Tier)**: `distributor@mahalaxmi.in` / `Password@123`
- **Pending Distributor (Checkout Blocked)**: `neha@vidyabookdepot.in` / `Password@123`
