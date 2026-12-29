import { PageHeader } from '@/components/ui/page-header';
import CampaignForm from '@/components/campaigns/CampaignForm';

export default function NewCampaignPage() {
  return (
    <div className="flex-1 flex flex-col min-h-0">
      <PageHeader
        title="Create Campaign"
        subtitle="Configure schedule, sender limits, and multi-step sequence"
      />
      <div className="p-7 flex-1">
        <CampaignForm />
      </div>
    </div>
  );
}
