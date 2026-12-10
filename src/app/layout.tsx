import type { Metadata } from 'next';
import './globals.css';
import { Toaster } from "@/components/ui/toaster";
import { ConfirmationProvider } from '@/components/common/ConfirmationProvider';
import { ThemeProvider } from '@/components/theme-provider';
import { AuthProvider } from '@/hooks/useAuth';
import { Inter } from 'next/font/google';
import { initialConfig } from '@/lib/config';

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
});

const schoolName = initialConfig.name;

export const metadata: Metadata = {
  title: {
    default: `${schoolName} | Colegio y Academia`,
    template: `%s | ${schoolName}`,
  },
  description: `${schoolName} – Sistema Integrado de Gestión Administrativa y Académica (Juliaca - Puno)`,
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
          </ThemeProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
