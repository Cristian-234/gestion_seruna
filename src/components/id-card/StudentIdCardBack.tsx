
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
        className="h-[64px] flex-shrink-0 flex items-center px-6 relative"
      >
        <div className="flex items-center gap-4 z-10">
          {logo && (
            <div className="h-10 w-10 bg-white rounded-full flex items-center justify-center p-1">
              <Image src={logo} alt="Logo Institucional" width={36} height={36} className="object-contain" />
            </div>
          )}
          <span className="text-white font-bold text-xl tracking-wider">SOFIA EDUCA</span>
        </div>
      </div>

      {/* Top right decorative circle */}
      <div
        className="absolute -top-16 -right-16 w-48 h-48 rounded-full"
        style={{
          backgroundColor: colors.secondary,
        }}
      />
      
      {/* Body */}
      <div className="flex-grow px-8 py-4 flex flex-col justify-between">
        <p className="text-xs leading-normal" style={{ color: colors.text }}>
          {termsText}
        </p>
      </div>

      {/* Footer */}
      <div
        style={{ backgroundColor: colors.primary }}
        className="h-12 flex-shrink-0 flex items-center justify-between px-8 text-white text-xs relative overflow-hidden"
      >
        <div className="flex items-center gap-2 z-10">
            <Phone className="h-4 w-4" />
            <span>{contact.phone}</span>
        </div>
        <div className="flex items-center gap-2 z-10">
            <Globe className="h-4 w-4" />
            <span>{contact.website}</span>
        </div>
        <div className="flex items-center gap-2 z-10">
            <MapPin className="h-4 w-4" />
            <span>{contact.address}</span>
        </div>
        {/* Bottom right decorative circle */}
        <div
            className="absolute -bottom-24 -right-16 w-48 h-48 rounded-full"
            style={{
            backgroundColor: colors.secondary,
            }}
        />
      </div>
    </div>
  );
}
