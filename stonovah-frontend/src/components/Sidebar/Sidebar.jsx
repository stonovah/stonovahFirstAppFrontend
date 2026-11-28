// components/Sidebar/Sidebar.jsx
import React, { useEffect } from 'react';
import { FiGrid, FiCalendar, FiPlusSquare, FiShield, FiUsers, FiDollarSign, FiCreditCard, FiSettings, FiX } from 'react-icons/fi';
import { useCan } from '../../context/AuthContext';

const navItems = [
  { name: 'Dashboard', icon: FiGrid },
  { name: 'My Events', icon: FiCalendar },
  { name: 'Create Event', icon: FiPlusSquare, perm: 'events.write' },
  { name: 'Gate Check-In & Scanner', icon: FiShield },
  { name: 'Attendees & Orders', icon: FiUsers },
  { name: 'Payouts & Revenue', icon: FiDollarSign, perm: 'finance.read' },
  { name: 'Ticket Templates', icon: FiCreditCard },
  { name: 'Settings', icon: FiSettings },
];

export function MobileDrawer({ open, onClose, title, children }) {
  useEffect(() => {
    if (!open) return undefined;
    const previous = document.body.style.overflow;
    const onKeyDown = (event) => { if (event.key === 'Escape') onClose(); };
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  return (
    <div className={`fixed inset-0 z-[70] lg:hidden ${open ? '' : 'pointer-events-none'}`} aria-hidden={!open}>
      <button type="button" tabIndex={open ? 0 : -1} aria-label="Close navigation" onClick={onClose}
        className={`absolute inset-0 cursor-pointer bg-black/70 backdrop-blur-[2px] transition-opacity duration-300 ${open ? 'opacity-100' : 'opacity-0'}`} />
      <aside className={`relative flex h-full w-[min(82vw,19rem)] flex-col overflow-y-auto border-r border-white/10 bg-brand-black p-4 shadow-2xl transition-transform duration-300 ease-out ${open ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="mb-6 flex items-center justify-between gap-3">
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-white/45">{title}</span>
          <button type="button" tabIndex={open ? 0 : -1} aria-label="Close navigation" onClick={onClose} className="cursor-pointer rounded-lg p-2 text-white/60 transition-colors hover:bg-white/5 hover:text-white"><FiX /></button>
        </div>
        {children}
      </aside>
    </div>
  );
}

export default function Sidebar({ activeTab, setActiveTab }) {
  const can = useCan();
  return (
    <nav className="space-y-1 text-xs font-bold font-mono">
      {navItems.filter((item) => !item.perm || can(item.perm)).map((item) => {
        const Icon = item.icon;
        const isActive = activeTab === item.name;
        return (
          <button
            key={item.name}
            type="button"
            onClick={() => setActiveTab(item.name)}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition cursor-pointer ${isActive ? 'bg-red-600 text-white shadow-md' : 'text-white/70 hover:bg-white/5 hover:text-white'}`}
          >
            <Icon className="text-sm shrink-0" />
            <span>{item.name}</span>
          </button>
        );
      })}
    </nav>
  );
}