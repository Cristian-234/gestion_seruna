'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card } from '@/components/ui/card';
import { Mail, Lock, Eye, EyeOff, ArrowLeft, Loader2 } from 'lucide-react';
import loginImg from '@/recursos/login_excelencia.jpg';
import insigniaImg from '@/recursos/insignia_excelencia.png';
import { initialConfig } from '@/lib/config';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/useAuth';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();
  const schoolName = initialConfig.name;
  const { toast } = useToast();
  const { login } = useAuth();

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    
    if (isLoading) return;
    
    setIsLoading(true);

    try {
      const success = await login(email, password);

      if (success) {
        toast({
          title: "¡Éxito!",
          description: "Has iniciado sesión correctamente. Redirigiendo...",
          variant: "success",
        });
      } else {
        throw new Error('Credenciales inválidas o error del servidor.');
      }
    } catch (error) {
      toast({
        title: "Error de inicio de sesión",
        description: error instanceof Error ? error.message : "Credenciales inválidas o error del servidor.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4 relative">
      <Link href="/" className="absolute top-4 left-4 md:top-8 md:left-8 flex items-center text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
        <ArrowLeft className="mr-2 h-4 w-4" />
        Volver al inicio
      </Link>
      
      <Card className="w-full max-w-4xl shadow-2xl overflow-hidden md:grid md:grid-cols-2 rounded-2xl border border-border/80">
        <div className="p-6 sm:p-10 flex flex-col justify-center bg-card">
          <div className="mb-6 text-center md:text-left">
            <div className="flex items-center gap-3 mb-4 justify-center md:justify-start">
              <div className="relative w-9 h-11 shrink-0 drop-shadow">
                <Image
                  src={insigniaImg}
                  alt="Insignia Excelencia Seruna"
                  fill
                  className="object-contain"
                  priority
                />
              </div>
              <div className="text-left">
                <p className="text-sm font-bold text-foreground leading-tight">
                  Excelencia <span className="text-accent">Seruna</span>
                </p>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">
                  Colegio y Academia
                </p>
              </div>
            </div>
            
            <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">Inicia Sesión</h1>
            <p className="text-xs text-muted-foreground mt-1">Portal institucional para Directivos, Docentes y Estudiantes</p>
            <div className="mt-2.5 h-1 w-16 bg-primary mx-auto md:mx-0 rounded-full" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="email" className="text-xs font-semibold text-foreground/80">Correo Electrónico Institucional</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  placeholder="ejemplo@excelenciaseruna.edu.pe"
                  className="pl-10 bg-input/40 border-border focus:bg-card h-11"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={isLoading}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="password" className="text-xs font-semibold text-foreground/80">Contraseña</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Ingrese su contraseña"
                  className="pl-10 pr-10 bg-input/40 border-border focus:bg-card h-11"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={isLoading}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  disabled={isLoading}
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>

            <div className="text-xs text-right">
              <Link href="/forgot-password" className="font-semibold text-primary hover:underline hover:text-accent transition-colors">
                ¿Olvidaste tu contraseña?
              </Link>
            </div>

            <Button 
              type="submit" 
              className="w-full bg-primary text-primary-foreground hover:bg-primary/90 h-11 text-base font-semibold shadow-md hover:shadow-lg transition-all"
              disabled={isLoading}
            >
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Iniciando sesión...
                </>
              ) : (
                'Iniciar Sesión'
              )}
            </Button>
          </form>
        </div>

        <div className="hidden md:block relative min-h-[500px]">
          <Image
            src={loginImg}
            alt="Estudiantes en aula de Excelencia Seruna"
            fill
            style={{ objectFit: 'cover' }}
            className="rounded-r-2xl"
            priority
            placeholder="blur"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/20 rounded-r-2xl" />
          
          {/* Overlay informativo institucional sobre la foto */}
          <div className="absolute bottom-8 left-8 right-8 text-white">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-accent text-accent-foreground text-[10px] font-bold uppercase tracking-wider mb-2.5 shadow-sm">
              Sede Juliaca • Sede Puno
            </div>
            <h2 className="text-xl font-bold drop-shadow leading-snug">Colegio y Academia Excelencia Seruna</h2>
            <p className="text-xs text-white/85 mt-1 drop-shadow leading-relaxed">
              Sistema Integrado de Gestión Administrativa y Control Escolar • Ciclo 2026
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}
