import React from 'react';
import { Phone, MessageCircle } from 'lucide-react';

const Header = () => {
  return (
    <div className="h-10 bg-brand-green fixed top-0 right-0 left-64 z-30 flex items-center justify-end px-8 gap-8 border-b border-white/5">
      <div className="text-[11px] font-medium text-white/70">
        Contact & Report:
      </div>
      
      <button className="btn-green-bar group">
        <Phone size={14} className="fill-white/20 group-hover:fill-white/40 transition-all" />
        <span>Call Toll-Free: 1800-123-4567</span>
      </button>

      <div className="h-4 w-px bg-white/20" />

      <button className="btn-green-bar group">
        <MessageCircle size={14} className="fill-white/20 group-hover:fill-white/40 transition-all" />
        <span>WhatsApp: +1-555-123-4567</span>
      </button>
    </div>
  );
};

export default Header;
