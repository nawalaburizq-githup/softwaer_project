import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useApp } from './context.jsx';
import Layout from './components/Layout.jsx';
import Home from './pages/Home.jsx';
import ProductDetails from './pages/ProductDetails.jsx';
import ProductFormPage from './pages/ProductFormPage.jsx';
import Orders from './pages/Orders.jsx';
import Notifications from './pages/Notifications.jsx';
import Favorites from './pages/Favorites.jsx';
import Profile from './pages/Profile.jsx';
import Auth from './pages/Auth.jsx';
import Admin from './pages/Admin.jsx';

/** Route guard: redirects to /login (and back) or blocks by role. */
function Guard({ roles, children }) {
  const { user, ready } = useApp();
  const loc = useLocation();
  if (!ready) return <p className="muted center">جارٍ التحميل…</p>;
  if (!user) return <Navigate to="/login" state={{ from: loc.pathname }} replace />;
  if (roles && !roles.includes(user.role)) return <p className="error center">ليست لديك صلاحية لهذه الصفحة</p>;
  return children;
}

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Auth mode="login" />} />
        <Route path="/register" element={<Auth mode="register" />} />
        <Route path="/product/:id" element={<ProductDetails />} />
        <Route path="/add" element={<Guard><ProductFormPage /></Guard>} />
        <Route path="/product/:id/edit" element={<Guard><ProductFormPage /></Guard>} />
        <Route path="/orders" element={<Guard><Orders /></Guard>} />
        <Route path="/notifications" element={<Guard><Notifications /></Guard>} />
        <Route path="/favorites" element={<Guard><Favorites /></Guard>} />
        <Route path="/me" element={<Guard><Profile /></Guard>} />
        <Route path="/admin" element={<Guard roles={['ADMIN', 'MODERATOR']}><Admin /></Guard>} />
        <Route path="*" element={<p className="muted center">الصفحة غير موجودة</p>} />
      </Routes>
    </Layout>
  );
}
