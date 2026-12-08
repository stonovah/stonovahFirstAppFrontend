import { Outlet } from 'react-router-dom';
import Navbar from '../../components/Navbar/Navbar';
import Footer from '../../components/Footer/Footer';
import { useLoad } from '../admin/adminBits';
import { distributionApi } from '../../api/distribution';
import { container } from '../talent/publicKit';
import { asLinks, SmartLink } from './distributionBits';

export default function DistributionLayout() {
  const q = useLoad(() => distributionApi.settings(), []);
  const settings = q.data;
  const links = [...asLinks(settings?.footerLinks), ...asLinks(settings?.socialLinks)];
  const hasContact = Boolean(settings?.contactEmail || settings?.contactPhone);

  return (
    <div className="min-h-screen bg-black text-white">
      <Navbar />
      <main><Outlet /></main>
      {(hasContact || links.length > 0) && (
        <div className="border-t border-white/10 bg-[#0b0b0b]">
          <div className={`${container} flex flex-wrap items-center justify-between gap-4 py-6 text-xs text-white/50`}>
            <div className="flex flex-wrap gap-4">
              {settings?.contactEmail && <a href={`mailto:${settings.contactEmail}`} className="hover:text-white">{settings.contactEmail}</a>}
              {settings?.contactPhone && <a href={`tel:${settings.contactPhone.replace(/[^\d+]/g, '')}`} className="hover:text-white">{settings.contactPhone}</a>}
            </div>
            {links.length > 0 && (
              <nav className="flex flex-wrap gap-4">
                {links.map((link, i) => (
                  <SmartLink key={`${link.label}-${i}`} href={link.href} className="hover:text-white">{link.label}</SmartLink>
                ))}
              </nav>
            )}
          </div>
        </div>
      )}
      <Footer />
    </div>
  );
}
