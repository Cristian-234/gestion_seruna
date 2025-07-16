
'use client';

import Image from 'next/image';
import { Phone, Globe, MapPin } from 'lucide-react';

interface StudentIdCardBackProps {
  logo: string | null;
  termsText: string;
  contact: {
    phone: string;
    website: string;
    address: string;
  };
  colors: {
    primary: string;
    secondary: string;
    background: string;
    text: string;
  };
}

export function StudentIdCardBack({ logo, termsText, contact, colors }: StudentIdCardBackProps) {
  return (
    <div
      style={{ backgroundColor: colors.background }}
      className="w-[500px] h-[300px] rounded-2xl shadow-xl overflow-hidden relative font-sans flex flex-col"
    >
      {/* Header */}
      <div 
        style={{ backgroundColor: colors.primary }}
        className="h-16 flex items-center justify-between px-6 relative"
      >
        <div className="flex items-center gap-3">
          {logo && (
            <div className="h-10 w-10 bg-white rounded-full flex items-center justify-center p-1">
              <Image src={logo} alt="Logo Institucional" width={36} height={36} className="object-contain" />
            </div>
          )}
          <span className="text-white font-bold text-lg tracking-wider">SOFIA EDUCA</span>
        </div>
        <div 
            className="absolute -right-10 -top-8 w-40 h-24 opacity-80"
            style={{ 
              backgroundColor: colors.secondary,
              clipPath: 'path("M 50 0 C 77.61 0 100 22.39 100 50 C 100 77.61 77.61 100 50 100 C 22.39 100 0 77.61 0 50 C 0 22.39 22.39 0 50 0 Z M 120 0 L 120 100 L 20 100")'
            }}
        />
      </div>

      {/* Body */}
      <div className="flex-1 px-8 py-6 flex flex-col justify-between">
        <p className="text-xs leading-relaxed" style={{ color: colors.text }}>
          {termsText}
        </p>
        <div className="flex justify-between items-center text-xs" style={{ color: colors.text }}>
          <div className="flex items-center gap-2">
            <Phone className="h-4 w-4" />
            <span>{contact.phone}</span>
          </div>
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4" />
            <span>{contact.website}</span>
          </div>
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4" />
            <span>{contact.address}</span>
          </div>
        </div>
      </div>

      {/* Footer decorative element */}
      <div className="h-10 relative overflow-hidden">
        <div 
          className="absolute -left-12 -bottom-2 w-full h-24 opacity-80"
          style={{ 
            backgroundColor: colors.primary,
            transform: 'skewY(-5deg)',
          }}
        />
         <div 
          className="absolute -right-10 -bottom-16 w-48 h-24"
          style={{ 
            backgroundColor: colors.secondary,
            clipPath: 'path("M 50 0 C 77.61 0 100 22.39 100 50 C 100 77.61 77.61 100 50 100 C 22.39 100 0 77.61 0 50 C 0 22.39 22.39 0 50 0 Z")'
          }}
        />
      </div>
    </div>
  );
}
