import type { Metadata } from 'next';
import './globals.css';
import { Toaster } from "@/components/ui/toaster";
import { ConfirmationProvider } from '@/components/common/ConfirmationProvider';
import { ThemeProvider } from '@/components/theme-provider';
import { AuthProvider } from '@/hooks/useAuth';
import { Inter } from 'next/font/google';
import { initialConfig } from '@/lib/config';
import { AsistenteSeruna } from '@/components/asistente/AsistenteSeruna';

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
});

const schoolName = initialConfig.name;

export const metadata: Metadata = {
  title: {
    default: `${schoolName} | Primaria y secundaria`,
    template: `%s | ${schoolName}`,
  },
  description: `${schoolName} | Sistema de gestión escolar de Juliaca`,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" suppressHydrationWarning className={inter.variable}>
      <body className="font-body antialiased" suppressHydrationWarning>
        <AuthProvider>
          <ThemeProvider
            attribute="class"
            defaultTheme="system"
            enableSystem={false}
            disableTransitionOnChange
          >
            <ConfirmationProvider>{children}</ConfirmationProvider>
            <Toaster />
            <AsistenteSeruna />
          </ThemeProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
