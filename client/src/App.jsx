import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Outlet, Navigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { fetchMe } from './store/authSlice';
import { fetchCart } from './store/cartSlice';
import StoreHeader from './components/layout/StoreHeader';
import StoreFooter from './components/layout/StoreFooter';
import { ToastContainer } from './components/ui/UiPrimitives';

// Storefront Pages
import HomePage from './pages/store/HomePage';
import ProductsPage from './pages/store/ProductsPage';
import ProductDetailPage from './pages/store/ProductDetailPage';
import CartPage from './pages/store/CartPage';
import CheckoutPage from './pages/store/CheckoutPage';
import LoginPage from './pages/store/LoginPage';
import RegisterDistributorPage from './pages/store/RegisterDistributorPage';

// Distributor Account Pages
import AccountLayout from './pages/account/AccountLayout';
import ProfilePage from './pages/account/ProfilePage';
import MyOrdersPage from './pages/account/MyOrdersPage';
import OrderDetailPage from './pages/account/OrderDetailPage';
import MyInvoicesPage from './pages/account/MyInvoicesPage';
import MyLedgerPage from './pages/account/MyLedgerPage';
import NotificationsPage from './pages/account/NotificationsPage';

// ERP Admin 20 Modules
import AdminLayout from './pages/admin/AdminLayout';
import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import { AdminProductsPage, AdminBrandsPage, AdminCategoriesPage } from './pages/admin/AdminCatalogPages';
import AdminDistributorsPage from './pages/admin/AdminDistributorsPage';
import { AdminOrdersPage, AdminSalesPage } from './pages/admin/AdminOrdersPage';
import { AdminInventoryPage, AdminWarehousesPage } from './pages/admin/AdminInventoryPages';
import { AdminSuppliersPage, AdminPurchaseOrdersPage } from './pages/admin/AdminPurchasePages';
import { AdminInvoicesPage, AdminPaymentsPage, AdminLedgerPage, AdminReturnsPage } from './pages/admin/AdminFinancePages';
import { AdminTransportPage, AdminShipmentsPage } from './pages/admin/AdminTransportPages';
import { AdminEmployeesPage, AdminReportsPage, AdminSettingsPage } from './pages/admin/AdminSystemPages';

function StoreLayout() {
  return (
    <div className="min-h-screen flex flex-col bg-[#f1f3f6]">
      <StoreHeader />
      <main className="flex-1">
        <Outlet />
      </main>
      <StoreFooter />
    </div>
  );
}

export default function App() {
  const dispatch = useDispatch();
  const { token } = useSelector((s) => s.auth);

  useEffect(() => {
    if (token) {
      dispatch(fetchMe()).then((res) => {
        if (res.meta.requestStatus === 'fulfilled') {
          dispatch(fetchCart());
        }
      });
    }
  }, [dispatch, token]);

  return (
    <BrowserRouter>
      <ToastContainer />
      <Routes>
        {/* Storefront & Distributor Portal */}
        <Route element={<StoreLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/products" element={<ProductsPage />} />
          <Route path="/products/:id" element={<ProductDetailPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register-distributor" element={<RegisterDistributorPage />} />

          <Route path="/account" element={<AccountLayout />}>
            <Route index element={<ProfilePage />} />
            <Route path="orders" element={<MyOrdersPage />} />
            <Route path="orders/:id" element={<OrderDetailPage />} />
            <Route path="invoices" element={<MyInvoicesPage />} />
            <Route path="ledger" element={<MyLedgerPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
          </Route>
        </Route>

        {/* ERP Admin Dashboard (20 Modules) */}
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<AdminDashboardPage />} />
          <Route path="products" element={<AdminProductsPage />} />
          <Route path="brands" element={<AdminBrandsPage />} />
          <Route path="categories" element={<AdminCategoriesPage />} />
          <Route path="distributors" element={<AdminDistributorsPage />} />
          <Route path="orders" element={<AdminOrdersPage />} />
          <Route path="inventory" element={<AdminInventoryPage />} />
          <Route path="warehouses" element={<AdminWarehousesPage />} />
          <Route path="suppliers" element={<AdminSuppliersPage />} />
          <Route path="purchase-orders" element={<AdminPurchaseOrdersPage />} />
          <Route path="sales" element={<AdminSalesPage />} />
          <Route path="invoices" element={<AdminInvoicesPage />} />
          <Route path="payments" element={<AdminPaymentsPage />} />
          <Route path="ledger" element={<AdminLedgerPage />} />
          <Route path="transport" element={<AdminTransportPage />} />
          <Route path="shipments" element={<AdminShipmentsPage />} />
          <Route path="returns" element={<AdminReturnsPage />} />
          <Route path="employees" element={<AdminEmployeesPage />} />
          <Route path="reports" element={<AdminReportsPage />} />
          <Route path="settings" element={<AdminSettingsPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
