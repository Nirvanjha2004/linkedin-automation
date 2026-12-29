'use client';

import { useState } from 'react';
import { Loader2, ArrowUpRight, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface UpgradeModalProps {
  open: boolean;
  onClose: () => void;
  reason: string;
  estimatedMonthlyCost: number;
}

export function UpgradeModal({ open, onClose, reason, estimatedMonthlyCost }: UpgradeModalProps) {
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  const handleUpgrade = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/billing/checkout', { method: 'POST' });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      }
    } catch {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/35" onClick={onClose} />
      <div className="relative bg-white rounded-[12px] border border-[#E4E4DF] shadow-xl p-6 w-full max-w-md">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 h-7 w-7 flex items-center justify-center rounded-[6px] text-[#8C8C85] hover:text-[#141413] hover:bg-[#F4F4F1] transition-colors cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-4 pr-6">
          <p className="text-[16px] font-semibold text-[#141413]">Upgrade to Pro Plan</p>
          <p className="text-[13.5px] text-[#575752] mt-1">{reason}</p>
        </div>

        <div className="rounded-[8px] bg-[#EFF5FF] border border-[#C9DCFD] px-4 py-3.5 mb-5">
          <p className="text-[13.5px] text-[#0B5CD5]">
            Unlock unlimited campaigns, unlimited leads, and multiple LinkedIn accounts.{' '}
            <span className="font-semibold">
              Estimated charge: ${estimatedMonthlyCost}/month.
            </span>
          </p>
        </div>

        <div className="flex items-center justify-end gap-2.5">
          <Button variant="outline" size="sm" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button size="sm" onClick={handleUpgrade} disabled={loading}>
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ArrowUpRight className="h-3.5 w-3.5" />}
            Continue to Checkout
          </Button>
        </div>
      </div>
    </div>
  );
}
