import Sidebar from '@/components/layout/Sidebar';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-screen overflow-hidden bg-[#F4F4F1] text-[#141413]">
      <Sidebar />
      <main className="flex-1 min-w-0 my-2.5 mr-2.5 bg-white border border-[#E4E4DF] rounded-[14px] flex flex-col overflow-hidden">
        <div className="flex-1 min-h-0 overflow-y-auto flex flex-col">
          {children}
        </div>
      </main>
    </div>
  );
}
