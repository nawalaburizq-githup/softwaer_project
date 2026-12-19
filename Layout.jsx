import { useEffect, useState } from 'react';
import { NavLink, Link, useLocation } from 'react-router-dom';
import { api } from '../api.js';
import { useApp } from '../context.jsx';

export default function Layout({ children }) {
  const { user, toast } = useApp();
  const [unread, setUnread] = useState(0);
  const loc = useLocation();

  useEffect(() => {
    if (!user) { setUnread(0); return; }
    api('/notifications/unread-count').then((r) => setUnread(r.count)).catch(() => {});
  }, [user, loc.pathname]);

  return (
    <div className="app">
      <header className="bar">
        <Link to="/" className="brand">UniMarket</Link>
        <nav className="top-links">
          {user && (user.role === 'ADMIN' || user.role === 'MODERATOR') && <Link to="/admin">لوحة الإدارة</Link>}
          {user && <Link to="/favorites">♡ المفضلة</Link>}
          {!user && <Link to="/login">دخول</Link>}
        </nav>
      </header>
      <main>{children}</main>
      {toast && <div className={`toast ${toast.error ? 'err' : ''}`}>{toast.msg}</div>}
      <nav className="tabbar">
        <NavLink to="/" end>الرئيسية</NavLink>
        <NavLink to="/add">إضافة غرض</NavLink>
        <NavLink to="/orders">طلباتي</NavLink>
        <NavLink to="/notifications">الإشعارات{unread > 0 && <i className="badge">{unread}</i>}</NavLink>
        <NavLink to="/me">حسابي</NavLink>
      </nav>
    </div>
  );
}
