
import { LandingShell } from '../../components/layout/LandingShell';

export default function LandingLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <LandingShell>
      {children}
      <elevenlabs-convai agent-id="agent_01k0f36bzdfc5b20nnvdswhxbj"></elevenlabs-convai>
    </LandingShell>
  );
}
