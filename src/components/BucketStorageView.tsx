import React from 'react';
import { Database, Globe, Plus, FolderOpen, Trash2 } from 'lucide-react';

interface BucketItem {
  id: string;
  name: string;
  description?: string;
  fileCount?: number;
}

interface BucketStorageViewProps {
  buckets: BucketItem[];
  onOpenBucket: (bucketId: string) => void;
  onOpenCreateBucket: () => void;
  onDeleteBucket?: (bucketId: string) => void;
}

export const BucketStorageView: React.FC<BucketStorageViewProps> = ({
  buckets,
  onOpenBucket,
  onOpenCreateBucket,
  onDeleteBucket,
}) => {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200">
        <div>
          <h2 className="text-xl font-bold text-slate-800">Bucket Storage</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Kelola seluruh wadah penyimpanan objek ({buckets.length} bucket aktif)
          </p>
        </div>
        <button
          onClick={onOpenCreateBucket}
          className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-medium text-sm flex items-center justify-center gap-2 shadow-sm shadow-blue-200 transition"
        >
          <Plus className="w-4 h-4" />
          Buat Bucket Baru
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {buckets.map((bucket) => (
          <div
            key={bucket.id}
            className="bg-white p-5 rounded-2xl border border-slate-200 hover:border-blue-300 hover:shadow-md hover:shadow-blue-50 transition flex flex-col justify-between space-y-4"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                  <Database className="w-5 h-5" />
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-100">
                  <Globe className="w-3 h-3" />
                  Akses Publik
                </span>
              </div>

              <h3 className="font-bold text-slate-800 text-base mt-4">
                {bucket.name}
              </h3>
              <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                {bucket.description || 'Penyimpanan objek dan dokumen akademik terstruktur'}
              </p>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-600">
                {bucket.fileCount ?? 0} File Tersimpan
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => onOpenBucket(bucket.id)}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium flex items-center gap-1.5 transition"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  Buka
                </button>
                {onDeleteBucket && (
                  <button
                    onClick={() => onDeleteBucket(bucket.id)}
                    className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition"
                    title="Hapus Bucket"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
