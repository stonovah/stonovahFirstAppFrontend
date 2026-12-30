// src/components/NotificationBell.jsx
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { FiBell, FiCheck } from 'react-icons/fi';
import { notificationsApi } from '../api/settings';

// notification type -> dashboard tab
const TAB = {
  NEW_ORDER: 'Attendees & Orders', LOW_INVENTORY: 'My Events',
  EVENT_APPROVED: 'My Events', EVENT_REJECTED: 'My Events', EVENT_UNPUBLISHED: 'My Events',
  PAYOUT_PAID: 'Payouts & Revenue', REFUND_UPDATED: 'Attendees & Orders',
  TEAM_MEMBER_JOINED: 'Settings', ACCOUNT_STATUS_CHANGED: 'Settings', KYC_VERIFIED: 'Settings', KYC_REJECTED: 'Settings',
  PUBLISHING_SALE: 'Sales', PUBLISHING_REFUND: 'Sales',
  PUBLISHING_PAYOUT_GENERATED: 'Payouts', PUBLISHING_PAYOUT_PAID: 'Payouts', PUBLISHING_PAYOUT_HELD: 'Payouts', PUBLISHING_PAYOUT_RELEASED: 'Payouts',
  PUBLISHING_BOOK: 'Books', PUBLISHING_KYC: 'Profile', PUBLISHING_SELLER: 'Profile',
};

const ago = (iso) => {
  const m = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
};

export default function NotificationBell({ onNavigate }) {
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState(0);
  const [items, setItems] = useState(null);
  const [position, setPosition] = useState({ left: 0, top: 0, width: 320 });
  const buttonRef = useRef(null);
  const menuRef = useRef(null);

  const refreshCount = useCallback(() => notificationsApi.unread().then(setCount).catch(() => {}), []);
  useEffect(() => {
    refreshCount();
    const id = setInterval(refreshCount, 60000);
    return () => clearInterval(id);
  }, [refreshCount]);

  const placeMenu = useCallback(() => {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) return;
    const width = Math.min(320, Math.max(200, window.innerWidth - 16));
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
    const top = Math.max(8, Math.min(rect.bottom + 8, window.innerHeight - 440));
    setPosition({ left, top, width });
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    placeMenu();
    notificationsApi.list(20).then(setItems).catch(() => setItems([]));
    const onDown = (e) => {
      if (buttonRef.current?.contains(e.target) || menuRef.current?.contains(e.target)) return;
      setOpen(false);
    };
    const onViewportChange = (e) => {
      if (e.type === 'scroll' && menuRef.current?.contains(e.target)) return;
      setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('resize', onViewportChange);
    window.addEventListener('scroll', onViewportChange, true);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('resize', onViewportChange);
      window.removeEventListener('scroll', onViewportChange, true);
    };
  }, [open, placeMenu]);

  const openItem = async (n) => {
    if (!n.isRead) {
      setItems((l) => l.map((x) => (x.id === n.id ? { ...x, isRead: true } : x)));
      setCount((c) => Math.max(0, c - 1));
      notificationsApi.markRead(n.id).catch(() => {});
    }
    if (TAB[n.type] && onNavigate) { setOpen(false); onNavigate(TAB[n.type]); }
  };

  const readAll = async () => {
    setItems((l) => l.map((x) => ({ ...x, isRead: true })));
    setCount(0);
    notificationsApi.markAllRead().catch(() => {});
  };

  return (
    <>
      <button ref={buttonRef} type="button" aria-label="Notifications" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="relative w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 flex items-center justify-center cursor-pointer text-white">
        <FiBell />
        {count > 0 && <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-red-600 text-white text-[9px] font-bold flex items-center justify-center">{count > 9 ? '9+' : count}</span>}
      </button>

      {open && createPortal(
        <div ref={menuRef} style={position} className="fixed z-[100] bg-black text-white rounded-2xl border border-neutral-800 shadow-2xl font-mono overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-800">
            <b className="text-xs uppercase tracking-wider">Notifications</b>
            {count > 0 && <button type="button" onClick={readAll} className="text-[10px] font-bold text-[#FFBF00] hover:text-white cursor-pointer flex items-center gap-1"><FiCheck /> Mark all read</button>}
          </div>
          <div className="max-h-96 overflow-y-auto divide-y divide-neutral-800">
            {items === null && <p className="text-[11px] text-neutral-500 p-4">Loading…</p>}
            {items && items.length === 0 && <p className="text-[11px] text-neutral-500 p-4">You’re all caught up.</p>}
            {items?.map((n) => (
              <button key={n.id} type="button" onClick={() => openItem(n)} className={`w-full text-left px-4 py-3 hover:bg-neutral-900 transition cursor-pointer ${n.isRead ? 'opacity-60' : ''}`}>
                <div className="flex items-start gap-2">
                  {!n.isRead && <span className="w-1.5 h-1.5 rounded-full bg-red-500 mt-1.5 shrink-0" />}
                  <div className="min-w-0">
                    <b className="text-xs block">{n.title}</b>
                    <span className="text-[11px] text-neutral-400 block leading-snug">{n.message}</span>
                    <span className="text-[9px] text-neutral-600">{ago(n.createdAt)}</span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}