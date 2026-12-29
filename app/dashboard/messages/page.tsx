import { PageHeader } from '@/components/ui/page-header';
import MessagesInbox from '@/components/messages/MessagesInbox';

export default function MessagesPage() {
  return (
    <div className="flex-1 flex flex-col h-full min-h-0 overflow-hidden">
      <PageHeader title="Messages" subtitle="Synced LinkedIn conversations across connected accounts" />
      <div className="flex-1 min-h-0 flex flex-col">
        <MessagesInbox />
      </div>
    </div>
  );
}
