'use client';

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';

type Request = {
  title: string;
  description: string;
  confirmText: string;
  variant?: 'default' | 'destructive';
};
const ConfirmationContext = createContext<((request: Request) => Promise<boolean>) | null>(null);

export function ConfirmationProvider({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<Request>();
  const [open, setOpen] = useState(false);
  const resolver = useRef<((confirmed: boolean) => void)>();
  const trigger = useRef<HTMLElement>();

  const ask = useCallback((next: Request) => new Promise<boolean>((resolve) => {
    if (resolver.current) { resolve(false); return; }
    resolver.current = resolve;
    trigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : undefined;
    setRequest(next);
    setOpen(true);
  }), []);

  function settle(confirmed: boolean) {
    const pending = resolver.current;
    if (!pending) return;
    resolver.current = undefined;
    setOpen(false);
    pending(confirmed);
  }

  return <ConfirmationContext.Provider value={ask}>
    {children}
    {request && <ConfirmDialog {...request} open={open} onOpenChange={(value) => { if (!value) settle(false); }}
      onConfirm={() => settle(true)} onCloseAutoFocus={(event) => {
        if (trigger.current?.isConnected) { event.preventDefault(); trigger.current.focus(); }
      }} />}
  </ConfirmationContext.Provider>;
}

export function useConfirmation() {
  const ask = useContext(ConfirmationContext);
  if (!ask) throw new Error('ConfirmationProvider is required.');
  return ask;
}
