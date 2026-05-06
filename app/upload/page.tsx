"use client";
import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Upload, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getApiBaseUrl } from '@/lib/api-base';
import { buildAuthHeaders } from '@/lib/auth';
import axios from 'axios';

export default function UploadPage() {
  const [uploading, setUploading] = useState(false);
  const router = useRouter();

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await axios.post(`${getApiBaseUrl()}/analyze`, formData, {
        headers: buildAuthHeaders(),
      });
      localStorage.setItem('analysisResults', JSON.stringify(res.data));
      router.push('/dashboard');
    } catch (err) {
      console.error("Upload failed", err);
      alert("Backend not responding. Make sure uvicorn is running!");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[80vh] px-4">
      <div className="w-full max-w-4xl border-2 border-dashed border-gray-200 bg-white p-20 flex flex-col items-center justify-center space-y-6">
        <div className="p-4 bg-purple-50 text-[#7B61FF]">
          <Upload size={48} />
        </div>
        <div className="text-center">
          <h2 className="text-2xl font-bold text-[#1A1A3A]">Upload Server Log</h2>
          <p className="text-gray-400 mt-2">Drop a .log or .txt file here, or click to browse.</p>
        </div>
        <input 
          type="file" 
          id="fileInput" 
          className="hidden" 
          onChange={handleFileUpload}
          accept=".log,.txt"
        />
        <Button
          type="button"
          onClick={() => document.getElementById('fileInput')?.click()}
          className="bg-white border border-gray-200 text-[#1A1A3A] hover:bg-gray-50 rounded-none px-8 py-2"
        >
          {uploading ? "Analyzing..." : "Choose File"}
        </Button>
      </div>
    </div>
  );
}