import { Suspense } from 'react';
import type { Metadata } from 'next';
import { connection } from 'next/server';
import { ProtectedPageShell } from '@/components/layout/protected-page-shell';
import { VoiceAssistantView } from '@/components/voice/voice-assistant-view';
import { requireShopkeeperContext } from '@/lib/auth/shopkeeper';
import { getCustomersDirectoryData } from '@/lib/customers/queries';

export const metadata: Metadata = {
  title: 'Voice Assistant — Dukaan Awaaz',
};

async function VoiceContent() {
  await connection();
  const context = await requireShopkeeperContext();
  const directory = await getCustomersDirectoryData(context.user.id);

  return (
    <ProtectedPageShell>
      <VoiceAssistantView
        customers={directory.customers}
        directoryError={directory.error}
        preferredLanguage={context.preferredLanguage}
      />
    </ProtectedPageShell>
  );
}

export default function VoicePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#060B16] p-8">
          <div className="mx-auto max-w-4xl space-y-6 animate-pulse">
            <div className="h-24 rounded-3xl bg-[#0B1324]" />
            <div className="h-80 rounded-3xl bg-[#0B1324]" />
          </div>
        </div>
      }
    >
      <VoiceContent />
    </Suspense>
  );
}
