import { Outlet } from 'react-router-dom';
import Navbar from '../../components/Navbar/Navbar';
import Footer from '../../components/Footer/Footer';
import { useShortlist } from './useShortlist';

export default function TalentLayout() {
  const sl = useShortlist();
  return (
    <div className="min-h-screen bg-black text-white">
      <Navbar />
      <main><Outlet context={sl} /></main>
      <Footer />
    </div>
  );
}