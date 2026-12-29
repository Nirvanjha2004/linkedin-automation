import { Suspense } from 'react';
import CampaignDetailClient from './campaign-detail-client';
import { Loader2 } from 'lucide-react';

export default function CampaignDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense
      fallback={
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-[#0B5CD5]" />
        </div>
      }
    >
      <CampaignDetailClient params={params} />
    </Suspense>
  );
}
