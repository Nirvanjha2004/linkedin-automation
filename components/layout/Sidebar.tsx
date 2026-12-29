'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import {
  LayoutDashboard, Megaphone, Users, MessageSquare,
  BarChart3, Link2, Settings, LogOut,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const navItems = [
  { href: '/dashboard',           label: 'Overview',          icon: LayoutDashboard, exact: true },
  { href: '/dashboard/campaigns', label: 'Campaigns',         icon: Megaphone },
  { href: '/dashboard/leads',     label: 'All Leads',         icon: Users },
  { href: '/dashboard/messages',  label: 'Messages',          icon: MessageSquare },
  { href: '/dashboard/analytics', label: 'Analytics',         icon: BarChart3 },
  { href: '/dashboard/accounts',  label: 'LinkedIn Accounts', icon: Link2 },
  { href: '/dashboard/settings',  label: 'Settings',          icon: Settings },
];

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClient();

  const isActive = (href: string, exact?: boolean) =>
    exact ? pathname === href : pathname.startsWith(href);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  };

  return (
    <aside className="w-[228px] min-w-[228px] h-screen bg-[#F4F4F1] flex flex-col justify-between px-3.5 py-5 select-none shrink-0">
      <div>
        {/* Brand Mark */}
        <div className="px-2.5 pb-5">
          <Link href="/dashboard" className="flex items-center gap-2.5 no-underline">
            <div className="w-7 h-7 bg-[#141413] rounded-[7px] flex items-center justify-center shrink-0">
              <span className="text-[11px] font-bold tracking-tight text-white">OQ</span>
            </div>
            <div className="min-w-0">
              <p className="text-[15px] font-semibold tracking-[-0.02em] text-[#141413] leading-none">
                OutreachIQ
              </p>
              <p className="text-[11px] text-[#8C8C85] mt-1 leading-none">
                LinkedIn Outbound
              </p>
            </div>
          </Link>
        </div>

        {/* Navigation */}
        <nav className="space-y-1">
          {navItems.map((item) => {
            const active = isActive(item.href, item.exact);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex items-center gap-2.5 px-3 py-2.5 rounded-[8px] text-[13.5px] transition-colors no-underline',
                  active
                    ? 'bg-[#E6E6E1] text-[#141413] font-semibold'
                    : 'text-[#575752] font-medium hover:bg-[#ECECE7] hover:text-[#141413]'
                )}
              >
                <item.icon
                  className={cn(
                    'h-[16px] w-[16px] shrink-0 stroke-[1.75]',
                    active ? 'text-[#141413]' : 'text-[#787872]'
                  )}
                />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Sign Out Footer */}
      <div className="pt-3 border-t border-[#E2E2DC]">
        <button
          onClick={handleLogout}
          className="flex items-center gap-2.5 px-3 py-2.5 rounded-[8px] text-[13.5px] font-medium text-[#575752] hover:bg-[#ECECE7] hover:text-[#141413] transition-colors w-full text-left cursor-pointer"
        >
          <LogOut className="h-[16px] w-[16px] shrink-0 text-[#787872] stroke-[1.75]" />
          Sign Out
        </button>
      </div>
    </aside>
  );
}
