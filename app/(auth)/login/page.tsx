'use client';

import { useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Loader2, Mail, Lock } from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();
  const supabase = createClient();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setAuthError('');
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setAuthError(error.message);
      toast.error(error.message);
      setLoading(false);
    } else {
      router.push('/dashboard');
      router.refresh();
    }
  };

  const baseInputCls =
    'w-full pl-9 pr-3.5 h-10 border rounded-[8px] text-[13.5px] bg-white text-[#141413] placeholder:text-[#8C8C85] focus:outline-none focus:ring-2 focus:border-transparent transition-colors';
  const inputCls = authError
    ? `${baseInputCls} border-[#FECDCA] focus:ring-[#B42318]`
    : `${baseInputCls} border-[#E4E4DF] focus:ring-[#0B5CD5]`;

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
          Sign in to OutreachIQ
        </h1>
        <p className="text-[13.5px] text-[#787872] mt-1">
          Enter your credentials to access your campaigns and inbox.
        </p>
      </div>

      <form onSubmit={handleLogin} className="space-y-4">
        <div>
          <label className="block text-[13px] font-medium text-[#141413] mb-1.5">Email</label>
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8C8C85] pointer-events-none" />
            <input
              type="email"
              value={email}
              onChange={(e) => { setEmail(e.target.value); setAuthError(''); }}
              required
              placeholder="you@company.com"
              className={inputCls}
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="block text-[13px] font-medium text-[#141413]">Password</label>
            <Link
              href="/forgot-password"
              className="text-[12px] text-[#787872] hover:text-[#0B5CD5] transition-colors"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8C8C85] pointer-events-none" />
            <input
              type="password"
              value={password}
              onChange={(e) => { setPassword(e.target.value); setAuthError(''); }}
              required
              placeholder="••••••••"
              className={inputCls}
            />
          </div>
        </div>

        {authError && (
          <div className="rounded-[8px] bg-[#FEF3F2] border border-[#FECDCA] px-3 py-2 text-[12.5px] text-[#B42318]">
            {authError}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full h-10 flex items-center justify-center gap-2 bg-[#0B5CD5] text-white rounded-[8px] text-[13.5px] font-medium hover:bg-[#094BB0] disabled:opacity-60 transition-colors mt-2 cursor-pointer"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Signing in...
            </>
          ) : (
            'Sign In'
          )}
        </button>
      </form>

      <p className="mt-6 pt-6 border-t border-[#EFEFEA] text-center text-[13.5px] text-[#787872]">
        No account yet?{' '}
        <Link href="/register" className="text-[#0B5CD5] font-medium hover:underline">
          Create one
        </Link>
      </p>
    </div>
  );
}
