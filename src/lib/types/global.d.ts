declare namespace JSX {
  interface IntrinsicElements {
    'elevenlabs-convai': React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement> & { 'agent-id'?: string }, HTMLElement>;
  }
}

declare module 'cookie' {
  export function serialize(name: string, value: string, options?: Record<string, unknown>): string;
}

declare module 'formidable';
