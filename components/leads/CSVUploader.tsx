'use client';

import { useState, useCallback } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { Upload, FileText, CheckCircle, AlertCircle, Loader2, X } from 'lucide-react';
import { SectionCard } from '@/components/ui/section-card';
import { UpgradeModal } from '@/components/billing/UpgradeModal';

interface CSVUploaderProps {
  campaignId: string;
  onSuccess?: () => void;
}

export default function CSVUploader({ campaignId, onSuccess }: CSVUploaderProps) {
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState<{ inserted: number; duplicates: number; blacklisted?: number; invalid: number; total_rows: number } | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [upgradeModal, setUpgradeModal] = useState<{ reason: string; cost: number } | null>(null);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const dropped = e.dataTransfer.files[0];
    if (dropped?.name.endsWith('.csv')) { setFile(dropped); setResult(null); }
    else toast.error('Please upload a CSV file');
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (selected) { setFile(selected); setResult(null); }
  };

  const handleUpload = async () => {
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('campaign_id', campaignId);
      const { data } = await axios.post('/api/leads/upload', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      setResult(data);
      toast.success(`Imported ${data.inserted} leads`);
      if (onSuccess) onSuccess();
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string; reason?: string; upgrade_required?: boolean; estimated_monthly_cost?: number } } };
      if (e?.response?.data?.upgrade_required) {
        setUpgradeModal({
          reason: e.response.data.reason || 'You have reached your free plan limits.',
          cost: e.response.data.estimated_monthly_cost ?? 10,
        });
      } else {
        toast.error(e?.response?.data?.error || 'Upload failed');
      }
    } finally { setUploading(false); }
  };

  return (
    <SectionCard title="Import Leads from CSV">
      {upgradeModal && (
        <UpgradeModal
          open
          onClose={() => setUpgradeModal(null)}
          reason={upgradeModal.reason}
          estimatedMonthlyCost={upgradeModal.cost}
        />
      )}

      <div className="bg-[#EFF5FF] border border-[#C9DCFD] rounded-[8px] px-4 py-3 mb-4 text-[12.5px]">
        <p className="font-medium text-[#0B5CD5] mb-0.5">
          Required column: <code className="bg-white px-1.5 py-0.5 rounded border border-[#C9DCFD] font-mono">linkedin_url</code>
        </p>
        <p className="text-[#575752]">Optional columns: first_name, last_name, company, title, email, phone</p>
      </div>

      <div
        onDrop={handleDrop}
        onDragOver={e => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onClick={() => document.getElementById('csv-input')?.click()}
        className={`border-2 border-dashed rounded-[10px] p-8 text-center cursor-pointer transition-colors ${
          dragOver ? 'border-[#0B5CD5] bg-[#EFF5FF]' : 'border-[#D4D4CE] bg-[#F9F9F7] hover:border-[#8C8C85]'
        }`}
      >
        <input id="csv-input" type="file" accept=".csv" onChange={handleFileChange} className="hidden" />
        {file ? (
          <div className="flex items-center justify-center gap-3">
            <FileText className="h-7 w-7 text-[#0B5CD5]" />
            <div className="text-left">
              <p className="text-[14px] font-medium text-[#141413]">{file.name}</p>
              <p className="text-[12px] text-[#8C8C85]">{(file.size / 1024).toFixed(1)} KB</p>
            </div>
            <button
              type="button"
              onClick={e => { e.stopPropagation(); setFile(null); setResult(null); }}
              className="ml-2 p-1.5 hover:bg-white rounded-[6px] transition-colors cursor-pointer"
            >
              <X className="h-4 w-4 text-[#8C8C85]" />
            </button>
          </div>
        ) : (
          <div>
            <Upload className="h-6 w-6 text-[#8C8C85] mx-auto mb-2" />
            <p className="text-[13.5px] text-[#575752]">
              Drop your CSV here or <span className="text-[#0B5CD5] font-medium">browse</span>
            </p>
            <p className="text-[12px] text-[#8C8C85] mt-1">Supports .csv files</p>
          </div>
        )}
      </div>

      {file && !result && (
        <button
          onClick={handleUpload}
          disabled={uploading}
          className="mt-4 w-full h-10 flex items-center justify-center gap-2 bg-[#0B5CD5] text-white rounded-[8px] text-[13.5px] font-medium hover:bg-[#094BB0] disabled:opacity-50 transition-colors cursor-pointer"
        >
          {uploading ? <><Loader2 className="h-4 w-4 animate-spin" /> Importing...</> : <><Upload className="h-4 w-4" /> Import Leads</>}
        </button>
      )}

      {result && (
        <div className="mt-4 bg-[#ECFDF3] border border-[#ABEFC6] rounded-[8px] p-4">
          <div className="flex items-center gap-2 mb-3">
            <CheckCircle className="h-4 w-4 text-[#157F4B]" />
            <span className="text-[13.5px] font-semibold text-[#157F4B]">Import Complete</span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-white rounded-[8px] p-3 text-center border border-[#ABEFC6]">
              <p className="text-[24px] font-semibold text-[#157F4B] tabular-nums">{result.inserted}</p>
              <p className="text-[12px] text-[#575752] mt-0.5">Imported</p>
            </div>
            <div className="bg-white rounded-[8px] p-3 text-center border border-[#E4E4DF]">
              <p className="text-[24px] font-semibold text-[#575752] tabular-nums">{result.duplicates}</p>
              <p className="text-[12px] text-[#8C8C85] mt-0.5">Duplicates</p>
            </div>
          </div>
          {result.blacklisted ? (
            <div className="flex items-center gap-1.5 mt-2.5 text-[12px] text-[#B54708]">
              <AlertCircle className="h-3.5 w-3.5" />
              {result.blacklisted} leads skipped (matched Do-Not-Contact blacklist)
            </div>
          ) : null}
          {result.invalid > 0 && (
            <div className="flex items-center gap-1.5 mt-2 text-[12px] text-[#B54708]">
              <AlertCircle className="h-3.5 w-3.5" />
              {result.invalid} rows skipped (no valid LinkedIn URL)
            </div>
          )}
        </div>
      )}
    </SectionCard>
  );
}
