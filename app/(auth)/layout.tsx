export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#F4F4F1] text-[#141413] grid grid-cols-1 lg:grid-cols-12">
      {/* Left Brand & Product Pillar Panel */}
      <aside className="hidden lg:flex lg:col-span-5 flex-col justify-between p-12 select-none">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-[#141413] rounded-[8px] flex items-center justify-center">
            <span className="text-xs font-bold tracking-tight text-white">OQ</span>
          </div>
          <span className="text-[16px] font-semibold tracking-[-0.02em] text-[#141413]">
            OutreachIQ
          </span>
        </div>

        <div className="max-w-md space-y-6">
          <h2 className="text-[40px] font-semibold tracking-[-0.035em] leading-[1.08] text-[#141413]">
            LinkedIn outreach, quietly automated.
          </h2>
          <p className="text-[15.5px] text-[#575752] leading-relaxed">
            Run multi-step connection and follow-up sequences within safe daily limits, and manage every prospect reply from one unified inbox.
          </p>

          <div className="pt-6 border-t border-[#E2E2DC] space-y-4">
            {[
              ['Multi-step outreach sequences', 'Profile views, invite notes, follow-ups, and auto-withdrawals.'],
              ['Operational working windows', 'Enforce per-campaign daily caps, active days, and timezones.'],
              ['Synced unified inbox', 'Automatically pauses scheduled follow-ups when a lead replies.'],
            ].map(([title, desc]) => (
              <div key={title} className="flex items-start gap-3">
                <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[#0B5CD5] shrink-0" />
                <div>
                  <p className="text-[13.5px] font-semibold text-[#141413]">{title}</p>
                  <p className="text-[12.5px] text-[#787872]">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <p className="text-[12px] text-[#8C8C85]">
          OutreachIQ · Production LinkedIn Automation Platform
        </p>
      </aside>

      {/* Right Inset Auth Sheet */}
      <main className="lg:col-span-7 lg:my-2.5 lg:mr-2.5 bg-white lg:border lg:border-[#E4E4DF] lg:rounded-[14px] flex items-center justify-center p-6 sm:p-12">
        {children}
      </main>
    </div>
  );
}
