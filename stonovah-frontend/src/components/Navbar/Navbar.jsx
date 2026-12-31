import React, { useState } from 'react';
import Logo from './Logo';
import { MobileDrawer } from '../Sidebar/Sidebar';
import { FiMenu, FiX, FiChevronDown } from 'react-icons/fi';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { ROUTES, homeFor } from '../../config/routes';

// ',Add a lin`k to `the Product```ion dropdown by adding one line here.
const PRODUCTION_MENU = [
  {
    heading: 'Project types',
    items: [
      { name: 'Film', to: '/production/types/film' },
      { name: 'TV', to: '/production/types/tv' },
      { name: 'Commercials', to: '/production/types/commercials' },
    ],
  },
  {
    heading: 'Production',
    items: [
      { name: 'Production Home', to: '/production' },
      { name: 'Services', to: '/production/services' },
      { name: 'Full Production Packaging', to: '/production/services/full-production' },
      { name: 'Projects', to: '/production/projects' },
      { name: 'Who We Work With', to: '/production#who-we-work-with' },
      { name: 'Build Your Package', to: '/production/build-package' },
      { name: 'Request a Production Service', to: '/production/request' },
     { name: 'About the Studio', to: '/about' }, // change to your real About route
    ],
  },
];

const PUBLISHING_MENU = [
  {
    heading: 'Services',
    items: [
      { name: 'Ghostwriting', to: '/publishing/ghostwriting' },
      { name: 'Idea to Book', to: '/publishing/idea-to-book' },
      { name: 'Editing', to: '/publishing/editing' },
      { name: 'Book Design', to: '/publishing/book-design' },
      { name: 'Request a Service', to: '/publishing/request' },
    ],
  },
  {
    heading: 'Ebook Store',
    items: [
      { name: 'Browse Books', to: '/publishing/store' },
      { name: 'My Dashboard', to: ROUTES.customerDashboard },
      { name: 'My Library', to: ROUTES.customerLibrary },
      { name: 'Archived Books', to: ROUTES.customerArchive },
      { name: 'Claim a Purchase', to: ROUTES.customerClaim },
      { name: 'Sell Your Book', to: '/publishing/sell' },
      { name: 'FAQ', to: '/publishing/faq' },
    ],
  },
];

const MUSIC_MENU = [
  {
    heading: 'Music',
    items: [
      { name: 'Music Home', to: '/music' },
      { name: 'Services', to: '/music/services' },
      { name: 'Our Work', to: '/music/work' },
      { name: 'Build a Package', to: '/music/request' },
      { name: 'FAQ', to: '/music/faq' },
    ],
  },
];

const TALENT_MENU = [
  {
    heading: 'Talent',
    items: [
      { name: 'Talent Home', to: '/talent' },
      { name: 'Explore Talent', to: '/talent/browse' },
      { name: 'Custom Brief', to: '/talent/brief' },
      { name: 'Join the Roster', to: '/talent/apply' },
      { name: 'Shortlist', to: '/talent/shortlist' },
      { name: 'Request a Booking', to: '/talent/hire' },
    ],
  },
];

const DISTRIBUTION_MENU = [
  {
    heading: 'Distribution',
    items: [
      { name: 'Distribution Home', to: '/distribution' },
      { name: 'Submit Work', to: '/distribution/submit' },
      { name: 'FAQ', to: '/distribution#faqs' },
    ],
  },
];

const ACADEMY_MENU = [
  {
    heading: 'Stonovah Academy',
    items: [
      { name: 'Academy Home', to: '/academy' },
      { name: 'Browse Courses', to: '/academy#courses' },
      { name: 'Live Classes', to: '/academy#live-classes' },
      { name: 'My Learning', to: '/publishing/dashboard?tab=learning' },
      { name: 'My Certificates', to: '/publishing/dashboard?tab=certificates' },
    ],
  },
];

const EVENT_MENU = [
  {
    heading: 'Events',
    items: [
      { name: 'Events Home', to: '/events' },
      { name: 'Browse Events', to: '/events' },
      { name: 'Past Events & Portfolio', to: '/events/past' },
      { name: 'Send Feedback', to: '/feedback' },
    ],
  },
  {
    heading: 'Event services',
    items: [
      { name: 'Livestream Coordination', to: '/events/livestream' },
      { name: 'Media Handling', to: '/events/media' },
      { name: 'Event Coordination', to: '/events/coordination' },
      { name: 'Ticketing Infrastructure', to: '/events/ticketing' },
      { name: 'Request Event Service', to: '/request-service-event-coordination' },
    ],
  },
  {
    heading: 'For organisers',
    items: [
      { name: 'Create Event', to: '/create-event' },
      { name: 'My Events', to: '/my-events' },
    ],
  },
];

const navLinks = [
  { name: 'PRODUCTION', to: '/production', menu: PRODUCTION_MENU },
  { name: 'MUSIC', to: '/music', menu: MUSIC_MENU },
  { name: 'TALENT MANAGEMENT', to: '/talent', menu: TALENT_MENU },
  { name: 'DISTRIBUTION', to: '/distribution', menu: DISTRIBUTION_MENU },
  { name: 'PUBLISHING', to: '/publishing', menu: PUBLISHING_MENU },
  { name: 'EVENTS', to: '/events', menu: EVENT_MENU },
  { name: 'ACADEMY', to: '/academy', menu: ACADEMY_MENU },
];

const ghostBtn = 'bg-transparent border border-[#FFBF00] text-[#FFBF00] font-bold text-xs px-4 py-2 rounded hover:bg-brand-black hover:text-white transition-all text-center';
const solidBtn = 'bg-red-600 text-white font-bold text-xs px-4 py-2 rounded hover:bg-red-700 transition-all text-center';

const ACCOUNT_MENU = [
  { name: 'Organiser account', to: ROUTES.organizerRegister },
  { name: 'Seller account', to: ROUTES.sellerRegister },
  { name: 'Customer account', to: ROUTES.customerRegister },
];

function CreateAccountMenu({ mobile = false, close = () => {} }) {
  const [open, setOpen] = useState(false);
  const choose = () => { setOpen(false); close(); };
  return (
    <div
      className={`relative ${mobile ? 'w-full' : ''}`}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}
    >
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setOpen(mobile ? (v) => !v : true)}
        className={`${solidBtn} ${mobile ? 'flex w-full cursor-pointer items-center justify-center gap-2' : 'flex cursor-pointer items-center justify-center gap-2'}`}
      >
        CREATE ACCOUNT <FiChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className={mobile ? 'mt-2 w-full rounded-lg border border-neutral-800 bg-brand-black p-2 shadow-2xl' : 'absolute right-0 top-full z-50 w-60 pt-3'}>
          <div className="rounded-lg border border-neutral-800 bg-brand-black p-2 shadow-2xl">
            <p className="px-3 py-1.5 font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-neutral-500">Create an account</p>
            {ACCOUNT_MENU.map((item) => (
              <Link key={item.name} to={item.to} onClick={choose} className="block rounded px-3 py-2 text-[11px] font-bold tracking-wider text-white/80 hover:bg-white/5 hover:text-[#FFBF00]">
                {item.name}
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function NavItem({ link, className, onClick }) {
  return link.to
    ? <Link to={link.to} onClick={onClick} className={className}>{link.name}</Link>
    : <a href={link.href} onClick={onClick} className={className}>{link.name}</a>;
}

function DesktopMenu({ link }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)} onFocus={() => setOpen(true)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <Link to={link.to} onClick={() => setOpen(false)} className="flex items-center gap-1 hover:text-brand-red transition-colors cursor-pointer">
        {link.name} <FiChevronDown className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </Link>
      {open && (
        <div className="absolute left-0 top-full pt-3">
          <div className="w-64 rounded-lg border border-neutral-800 bg-brand-black p-2 shadow-2xl">
            {link.menu.map((g) => (
              <div key={g.heading} className="py-1">
                <p className="px-3 py-1.5 font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-neutral-500">{g.heading}</p>
                {g.items.map((it) => (
                  <Link key={it.name} to={it.to} onClick={() => setOpen(false)} className="block rounded px-3 py-2 text-[11px] font-bold tracking-wider text-white/80 hover:bg-white/5 hover:text-brand-red">
                    {it.name}
                  </Link>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function MobileMenu({ link, close }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex w-full cursor-pointer items-center justify-between hover:text-brand-red">
        {link.name} <FiChevronDown className={`transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
      </button>
      <div className={`grid transition-all duration-300 ease-out ${open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}>
        <div className="overflow-hidden">
          <div className="mt-2 flex flex-col gap-2 border-l border-neutral-800 pl-4">
            {link.menu.flatMap((g) => g.items).map((it) => (
              <Link key={it.name} to={it.to} onClick={close} className="text-xs font-semibold text-white/75 hover:text-brand-red">{it.name}</Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Navbar() {
  const [isOpen, setIsOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    setIsOpen(false);
    await logout();
    navigate('/');
  };

  const accountActions = (mobile = false) => (user
    ? (
      <>
        <Link to={user.role === 'CUSTOMER' ? ROUTES.customerDashboard : homeFor(user)} onClick={() => setIsOpen(false)} className={ghostBtn}>
          {user.role === 'ADMIN' ? 'ADMIN CONSOLE' : user.role === 'CUSTOMER' ? 'MY DASHBOARD' : 'DASHBOARD'}
        </Link>
        <button type="button" onClick={handleLogout} className={`${solidBtn} cursor-pointer`}>LOG OUT</button>
      </>
    )
    : (
      <>
        <Link to={ROUTES.login} onClick={() => setIsOpen(false)} className={ghostBtn}>LOGIN</Link>
        <CreateAccountMenu mobile={mobile} close={() => setIsOpen(false)} />
      </>
    ));

  return (
    <nav className="bg-brand-black text-white sticky top-0 z-50 px-6 py-4 border-b border-neutral-800">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        <Logo />

        <div className="hidden lg:flex items-center gap-6 text-xs font-bold tracking-wider">
          {navLinks.map((link) =>
            link.menu
              ? <DesktopMenu key={link.name} link={link} />
              : <NavItem key={link.name} link={link} className="hover:text-brand-red transition-colors cursor-pointer" />
          )}
        </div>

        <div className="hidden md:flex items-center gap-3">{accountActions(false)}</div>

        <button type="button" aria-label="Menu" aria-expanded={isOpen} className="lg:hidden text-2xl text-white cursor-pointer" onClick={() => setIsOpen(true)}>
          {isOpen ? <FiX /> : <FiMenu />}
        </button>
      </div>

      <MobileDrawer open={isOpen} onClose={() => setIsOpen(false)} title="Site menu">
        <div className="flex flex-col gap-4 text-sm font-bold">
          {navLinks.map((link) =>
            link.menu
              ? <MobileMenu key={link.name} link={link} close={() => setIsOpen(false)} />
              : <NavItem key={link.name} link={link} onClick={() => setIsOpen(false)} className="hover:text-brand-red" />
          )}
          <div className="flex flex-col gap-2 border-t border-neutral-800 pt-4">{accountActions(true)}</div>
        </div>
      </MobileDrawer>
    </nav>
  );
}
