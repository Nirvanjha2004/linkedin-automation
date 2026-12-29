import { PageHeader } from '@/components/ui/page-header';
import LeadTable from '@/components/leads/LeadTable';

export default function LeadsPage() {
  return (
    <div className="flex-1 flex flex-col min-h-0">
      <PageHeader title="All Leads" subtitle="View and manage leads across all campaigns" />
      <div className="p-7 flex-1 flex flex-col min-h-0">
        <LeadTable />
      </div>
    </div>
  );
}
