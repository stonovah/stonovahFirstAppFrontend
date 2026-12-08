import { NavLink, Outlet } from 'react-router-dom';
import Navbar from '../../components/Navbar/Navbar';
import Footer from '../../components/Footer/Footer';
import { container } from '../talent/publicKit';

const tabs = [
  ['Academy', '/academy', true],
  ['Courses', '/academy#courses', false],
  ['Live Classes', '/academy#live-classes', false],
  ['My Learning', '/publishing/dashboard?tab=learning', false],
  ['Certificates', '/publishing/dashboard?tab=certificates', false],
];

const tabClass = (isActive) =>
  `whitespace-nowrap rounded-lg px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider transition-colors ${
    isActive ? 'bg-[#e10613] text-white' : 'text-white/55 hover:bg-white/5 hover:text-white'
  }`;

export default function AcademyLayout() {
  return (
    <div className="min-h-screen bg-black text-white">
      <Navbar />
      <div className="border-b border-white/10 bg-[#0b0b0b]">
        <div className={`${container} flex gap-1 overflow-x-auto py-2`}>
          {tabs.map(([label, to, exact]) => (
            to.includes('#') ? (
              <a key={to} href={to} className={tabClass(false)}>{label}</a>
            ) : (
              <NavLink key={to} to={to} end={exact} className={({ isActive }) => tabClass(isActive)}>{label}</NavLink>
            )
          ))}
        </div>
      </div>
      <main><Outlet /></main>
      <Footer />
    </div>
  );
}
