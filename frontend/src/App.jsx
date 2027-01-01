import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { DataProvider } from './context/DataContext';

// Admin
import AdminLayout from './components/admin/AdminLayout';
import AdminLogin from './pages/admin/Login';
import Dashboard from './pages/admin/Dashboard';
import Orders from './pages/admin/Orders';
import OrderDetails from './pages/admin/OrderDetails';
import Categories from './pages/admin/Categories';
import Products from './pages/admin/Products';
import ProductForm from './pages/admin/ProductForm';
import Customers from './pages/admin/Customers';
import CustomerDetails from './pages/admin/CustomerDetails';
import DeliveryStaff from './pages/admin/DeliveryStaff';
import Vendors from './pages/admin/Vendors';
import Enquiries from './pages/admin/Enquiries';
import Inventory from './pages/admin/Inventory';
import Support from './pages/admin/Support';
import Banners from './pages/admin/Banners';
import Offers from './pages/admin/Offers';
import Coupons from './pages/admin/Coupons';
import Analytics from './pages/admin/Analytics';
import Cancelled from './pages/admin/Cancelled';
import Reviews from './pages/admin/Reviews';
import Notifications from './pages/admin/Notifications';
import Settings from './pages/admin/Settings';

// Delivery boy
import DeliveryLayout from './components/delivery/DeliveryLayout';
import DeliveryLogin from './pages/delivery/Login';
import AssignedOrders from './pages/delivery/AssignedOrders';
import DeliveryOrderDetails from './pages/delivery/OrderDetails';
import DeliveryHistory from './pages/delivery/History';
import DeliveryProfile from './pages/delivery/Profile';
import DeliverySupport from './pages/delivery/Support';
import DeliveryNotifications from './pages/delivery/Notifications';


function RequireRole({ role, loginPath, children }) {
  const auth = useAuth();
  if (!auth[role]) return <Navigate to={loginPath} replace />;
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <DataProvider>
          <BrowserRouter>
            <Routes>
              {/* Admin (/admin) */}
              <Route path="/admin/login" element={<AdminLogin />} />
              <Route
                path="/admin"
                element={
                  <RequireRole role="admin" loginPath="/admin/login">
                    <AdminLayout />
                  </RequireRole>
                }
              >
                <Route index element={<Dashboard />} />
                <Route path="analytics" element={<Analytics />} />
                <Route path="cancelled" element={<Cancelled />} />
                <Route path="reviews" element={<Reviews />} />
                <Route path="notifications" element={<Notifications />} />
                <Route path="orders" element={<Orders />} />
                <Route path="orders/:id" element={<OrderDetails />} />
                <Route path="categories" element={<Categories />} />
                <Route path="products" element={<Products />} />
                <Route path="products/new" element={<ProductForm />} />
                <Route path="products/:id/edit" element={<ProductForm />} />
                <Route path="inventory" element={<Inventory />} />
                <Route path="banners" element={<Banners />} />
                <Route path="offers" element={<Offers />} />
                <Route path="coupons" element={<Coupons />} />
                <Route path="support" element={<Support />} />
                <Route path="customers" element={<Customers />} />
                <Route path="customers/:id" element={<CustomerDetails />} />
                <Route path="delivery-staff" element={<DeliveryStaff />} />
                <Route path="vendors" element={<Vendors />} />
                <Route path="enquiries" element={<Enquiries />} />
                <Route path="settings" element={<Settings />} />
              </Route>

              {/* Delivery boy (/delivery) */}
              <Route path="/delivery/login" element={<DeliveryLogin />} />
              <Route
                path="/delivery"
                element={
                  <RequireRole role="delivery" loginPath="/delivery/login">
                    <DeliveryLayout />
                  </RequireRole>
                }
              >
                <Route index element={<AssignedOrders />} />
                <Route path="orders/:id" element={<DeliveryOrderDetails />} />
                <Route path="history" element={<DeliveryHistory />} />
                <Route path="profile" element={<DeliveryProfile />} />
                <Route path="support" element={<DeliverySupport />} />
                <Route path="notifications" element={<DeliveryNotifications />} />
              </Route>

              <Route path="*" element={<Navigate to="/admin" replace />} />
            </Routes>
          </BrowserRouter>
      </DataProvider>
    </AuthProvider>
  );
}
