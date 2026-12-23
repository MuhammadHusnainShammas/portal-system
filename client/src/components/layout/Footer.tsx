import React from 'react';

export const Footer: React.FC = () => {
  return (
    <footer className="border-t border-border bg-card py-4 px-6 text-center text-xs text-text">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 sm:flex-row">
        <p>© 2026 Riphah International University — SmartUni Learning &amp; Management Portal</p>
        <p className="font-semibold italic text-pending">Learning Today, Leading Tomorrow.</p>
      </div>
    </footer>
  );
};
