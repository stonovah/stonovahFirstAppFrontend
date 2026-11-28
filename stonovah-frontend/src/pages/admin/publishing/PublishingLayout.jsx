import React from 'react';
import { Outlet } from 'react-router-dom';
import Navbar from '../../../components/Navbar/Navbar';
import Footer from '../../../components/Footer/Footer';

export default function PublishingLayout() {
  return (
    <div className="min-h-screen bg-brand-black font-sans text-white antialiased selection:bg-red-600 selection:text-white">
      <Navbar />
      <main><Outlet /></main>
      <Footer />
    </div>
  );
}