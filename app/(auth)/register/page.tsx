'use client';

import { useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Loader2, Mail, Lock, User } from 'lucide-react';

export default function RegisterPage() {
  const router = useRouter();
  const supabase = createClient();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) { toast.error('Password must be at least 6 characters'); return; }
    setLoading(true);
    const { error } = await supabase.auth.signUp({
      email, password, options: { data: { full_name: fullName } },
    });
    if (error) { toast.error(error.message); setLoading(false); }
    else { toast.success('Account created! Check your email to verify.'); router.push('/login'); }
  };

  const inputCls =
    'w-full pl-9 pr-3.5 h-10 border border-[#E4E4DF] rounded-[8px] text-[13.5px] bg-white text-[#141413] placeholder:text-[#8C8C85] focus:outline-none focus:ring-2 focus:ring-[#0B5CD5] focus:border-transparent transition-colors';

  return (
    <div className="w-full max-w-[400px]">
      <div className="lg:hidden flex items-center gap-2.5 mb-8">
        <div className="w-7 h-7 bg-[#141413] rounded-[7px] flex items-center justify-center">
          <span className="text-[11px] font-bold text-white">OQ</span>
        </div>
        <span className="text-[15px] font-semibold text-[#141413]">OutreachIQ</span>
      </div>

      <div className="mb-7">
        <h1 className="text-[24px] font-semibold tracking-[-0.025em] text-[#141413]">
          Create your account
        </h1>
        <p className="text-[13.5px] text-[#787872] mt-1">
          Start automating your LinkedIn outreach and referral campaigns.
        </p>
      </div>

      <form onSubmit={handleRegister} className="space-y-4">
        <div>
          <label className="block text-[13px] font-medium text-[#141413] mb-1.5">Full Name</label>
          <div className="relative">
            <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8C8C85] pointer-events-none" />
            <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} required placeholder="Nirvaan Mehta" className={inputCls} />
          </div>
        </div>
        <div>
          <label className="block text-[13px] font-medium text-[#141413] mb-1.5">Email</label>
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8C8C85] pointer-events-none" />
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="you@company.com" className={inputCls} />
          </div>
        </div>
        <div>
          <label className="block text-[13px] font-medium text-[#141413] mb-1.5">Password</label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8C8C85] pointer-events-none" />
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required placeholder="Minimum 6 characters" className={inputCls} />
          </div>
        </div>
        <button
          type="submit"
          disabled={loading}
          className="w-full h-10 flex items-center justify-center gap-2 bg-[#0B5CD5] text-white rounded-[8px] text-[13.5px] font-medium hover:bg-[#094BB0] disabled:opacity-60 transition-colors mt-2 cursor-pointer"
        >
          {loading ? <><Loader2 className="h-4 w-4 animate-spin" /> Creating...</> : 'Create Account'}
        </button>
      </form>

      <p className="mt-6 pt-6 border-t border-[#EFEFEA] text-center text-[13.5px] text-[#787872]">
        Already have an account?{' '}
        <Link href="/login" className="text-[#0B5CD5] font-medium hover:underline">Sign in</Link>
      </p>
    </div>
  );
}
