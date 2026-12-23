import React from 'react';
import { Outlet } from 'react-router-dom';
import { Navbar } from './Navbar.js';
import { Footer } from './Footer.js';

export const BaseLayout: React.FC = () => {
  return (
    <div className="flex min-h-screen flex-col bg-bg-whole text-text">
      <Navbar />
      <main className="flex-1 flex flex-col p-4 sm:p-6 lg:p-8">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
};
