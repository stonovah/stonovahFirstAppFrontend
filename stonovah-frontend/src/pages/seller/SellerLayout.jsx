import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { FiGrid, FiBook, FiBarChart2, FiDollarSign, FiUser, FiFileText, FiAlertTriangle, FiMenu } from 'react-icons/fi';
import Navbar from '../../components/Navbar/Navbar';
import Footer from '../../components/Footer/Footer';
import NotificationBell from '../../components/NotificationBell';
import { MobileDrawer } from '../../components/Sidebar/Sidebar';
import { publishingSellerApi } from '../../api/publishingSeller';
import { usePubLoad } from '../admin/publishing/pubLive';
import { mono } from '../admin/publishing/pubUi';

const NAV = [
  ['Dashboard', '/seller', true, FiGrid], ['My books', '/seller/books', false, FiBook], ['Sales', '/seller/sales', false, FiBarChart2],
  ['Payouts', '/seller/payouts', false, FiDollarSign], ['Profile & payout account', '/seller/profile', false, FiUser], ['Seller agreement', '/seller/terms', false, FiFileText],
];
const BELL_TO = { Sales: '/seller/sales', Payouts: '/seller/payouts', Books: '/seller/books', Profile: '/seller/profile' };

export default function SellerLayout() {
  const navigate = useNavigate();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const { data: ob } = usePubLoad(() => publishingSellerApi.onboarding(), []);
  const cls = ({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2 text-[11px] font-bold uppercase tracking-[0.1em] transition-colors ${isActive ? 'bg-[#e10613] text-white' : 'text-white/60 hover:bg-white/[0.05] hover:text-white'}`;
  const closeNav = () => setMobileNavOpen(false);
  const bellNavigate = (tab) => { if (BELL_TO[tab]) navigate(BELL_TO[tab]); closeNav(); };
  const portalNav = (onNavigate = () => {}) => (
    <>
      <div className="mb-5 flex items-center justify-between px-2">
        <span className={`${mono} text-[9px] text-white/35`}>Seller portal</span>
        <NotificationBell onNavigate={bellNavigate} />
      </div>
      <nav className="space-y-1">{NAV.map(([l, to, end, I]) => <NavLink key={to} to={to} end={end} onClick={onNavigate} className={cls}><I />{l}</NavLink>)}</nav>
      <Link to="/publishing/store" onClick={onNavigate} className="mt-6 block px-3 text-[10px] font-bold uppercase tracking-wider text-white/40 hover:text-white">View the store →</Link>
    </>
  );

  return (
    <div className="min-h-screen bg-brand-black font-sans text-white antialiased selection:bg-red-600">
      <Navbar />
      <MobileDrawer open={mobileNavOpen} onClose={closeNav} title="Seller portal">
        {portalNav(closeNav)}
      </MobileDrawer>
      <div className="flex">
        <aside className="sticky top-14.25 hidden max-h-[calc(100vh-57px)] min-h-[calc(100vh-57px)] w-64 shrink-0 self-start overflow-y-auto border-r border-white/5 bg-[#0d0d0d] p-4 lg:block">
          {portalNav()}
        </aside>

        <main className="min-w-0 flex-1 bg-[radial-gradient(ellipse_at_top_left,rgba(225,6,19,0.10),transparent_50%)] p-4 md:p-8">
          <div className="mb-6 flex items-center gap-3 lg:hidden">
            <button type="button" aria-label="Open navigation" aria-expanded={mobileNavOpen} onClick={() => setMobileNavOpen(true)} className="cursor-pointer rounded-lg border border-white/10 bg-white/5 p-2 text-white transition-colors hover:bg-white/10"><FiMenu /></button>
            <span className={`${mono} text-[9px] text-white/35`}>Seller portal</span>
            <div className="ml-auto shrink-0"><NotificationBell onNavigate={bellNavigate} /></div>
          </div>
          {ob?.status === 'SUSPENDED' && (
            <div className="mb-6 flex items-start gap-3 rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200">
              <FiAlertTriangle className="mt-0.5 shrink-0" /> Your seller account is suspended. You can view your books, sales and statements, but you cannot make changes. Contact the Publishing desk.
            </div>
          )}
          <div className="space-y-6"><Outlet /></div>
        </main>
      </div>
      <Footer />
    </div>
  );
}