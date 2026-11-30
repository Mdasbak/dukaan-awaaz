import { Suspense } from 'react';
import type { Metadata } from 'next';
import { connection } from 'next/server';
import { BarChart3 } from 'lucide-react';
import { ComingSoonPanel } from '@/components/dashboard/coming-soon-panel';
import { ProtectedPageShell } from '@/components/layout/protected-page-shell';

export const metadata: Metadata = {
  title: 'Business Insights — Dukaan Awaaz',
};

async function InsightsContent() {
  await connection();
  return (
    <ProtectedPageShell>
      <ComingSoonPanel
        icon={BarChart3}
        badge="Coming Soon • Business Insights"
        title="Shop Cashflow & Udhaar Analytics"
        description="Monthly sales trends, cash-vs-credit mix, expense breakdowns, and repayment collection insights will be available here."
        plannedCapabilities={[
          'Weekly and monthly sales vs expense comparisons in INR.',
          'Cash vs credit (udhaar) ratio and collection velocity tracking.',
          'Top udhaar accounts and overdue balance summaries.',
        ]}
      />
    </ProtectedPageShell>
  );
}

export default function InsightsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#060B16] p-8">
          <div className="mx-auto h-64 max-w-4xl animate-pulse rounded-3xl bg-[#0B1324]" />
        </div>
      }
    >
      <InsightsContent />
    </Suspense>
  );
}

