'use client';

import { useEffect, useState } from 'react';
import { useLinkStatus } from 'next/link';
import { LoaderCircle } from 'lucide-react';

export function NavigationPending() {
  const { pending } = useLinkStatus();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!pending) {
      setVisible(false);
      return;
    }
    const timer = window.setTimeout(() => setVisible(true), 150);
    return () => window.clearTimeout(timer);
  }, [pending]);

  if (!pending || !visible) return null;
  return <span role="status" aria-label="Cargando sección"
    className="pointer-events-none absolute right-2 inset-y-0 flex items-center pl-1 group-data-[collapsible=icon]:inset-x-0 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0">
    <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden="true" />
  </span>;
}
