import {
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Folder,
  FolderOpen,
  Image as ImageIcon,
  Trash2,
} from 'lucide-react';
import {
  FileFormat,
  StorageFile,
  StorageFolder,
  formatBytes,
  formatTimestamp,
} from '../types/storage';

interface ObjectTableProps {
  folders: StorageFolder[];
  files: StorageFile[];
  isGlobalSearch: boolean;
  onOpenFolder: (folder: StorageFolder) => void;
  onPreviewFile: (file: StorageFile) => void;
  onDownloadFile: (file: StorageFile) => void;
  onRequestDeleteFolder: (folder: StorageFolder) => void;
  onRequestDeleteFile: (file: StorageFile) => void;
}

function FormatBadge({ format }: { format: 'FOLDER' | FileFormat }) {
  const styles: Record<'FOLDER' | FileFormat, string> = {
    FOLDER: 'bg-amber-50 text-amber-700 border-amber-200',
    PDF: 'bg-rose-50 text-rose-700 border-rose-200',
    DOCX: 'bg-sky-50 text-sky-700 border-sky-200',
    XLSX: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    JPG: 'bg-violet-50 text-violet-700 border-violet-200',
    OTHER: 'bg-slate-100 text-slate-600 border-slate-200',
  };

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-mono font-semibold tracking-tight whitespace-nowrap ${styles[format]}`}
    >
      {format}
    </span>
  );
}

function FileIcon({ format }: { format: FileFormat }) {
  switch (format) {
    case 'PDF':
      return <FileText className="w-4 h-4 text-rose-600 shrink-0" />;
    case 'DOCX':
      return <FileText className="w-4 h-4 text-sky-600 shrink-0" />;
    case 'XLSX':
      return <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />;
    case 'JPG':
      return <ImageIcon className="w-4 h-4 text-violet-600 shrink-0" />;
    default:
      return <FileText className="w-4 h-4 text-slate-500 shrink-0" />;
  }
}

export function ObjectTable({
  folders,
  files,
  isGlobalSearch,
  onOpenFolder,
  onPreviewFile,
  onDownloadFile,
  onRequestDeleteFolder,
  onRequestDeleteFile,
}: ObjectTableProps) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-500">
              <th className="py-3 px-4 min-w-[220px]">Nama Objek</th>
              <th className="py-3 px-4 whitespace-nowrap">Format</th>
              <th className="py-3 px-4 whitespace-nowrap text-right">Ukuran</th>
              <th className="py-3 px-4 min-w-[180px]">Lokasi Path</th>
              <th className="py-3 px-4 whitespace-nowrap">Waktu Unggah</th>
              <th className="py-3 px-4 whitespace-nowrap text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {/* Folders */}
            {folders.map((folder) => {
              const displayPath = `${folder.bucket_name}/${folder.full_path}/`;

              return (
                <tr
                  key={`folder-${folder.id}`}
                  className="hover:bg-slate-50/90 transition-colors group"
                >
                  <td className="py-2.5 px-4">
                    <button
                      type="button"
                      onClick={() => onOpenFolder(folder)}
                      className="flex items-center gap-2.5 font-medium text-slate-800 hover:text-[#146C53] transition-colors cursor-pointer text-left max-w-full"
                    >
                      <Folder className="w-4 h-4 text-amber-500 fill-amber-100 shrink-0" />
                      <span className="truncate">{folder.name}</span>
                      {isGlobalSearch && (
                        <span className="text-xs font-normal text-slate-400 shrink-0">
                          ({folder.bucket_name})
                        </span>
                      )}
                    </button>
                  </td>
                  <td className="py-2.5 px-4">
                    <FormatBadge format="FOLDER" />
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-slate-400">
                    —
                  </td>
                  <td className="py-2.5 px-4 font-mono text-xs text-slate-500 max-w-[260px] truncate">
                    {displayPath}
                  </td>
                  <td className="py-2.5 px-4 font-mono tabular-nums text-xs text-slate-500 whitespace-nowrap">
                    {formatTimestamp(folder.created_at)}
                  </td>
                  <td className="py-2.5 px-4">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => onOpenFolder(folder)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-[#146C53] hover:bg-[#E6F2EE] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <FolderOpen className="w-3.5 h-3.5" />
                        <span>Buka</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onRequestDeleteFolder(folder)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer whitespace-nowrap"
                        title="Hapus folder"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus</span>
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}

            {/* Files */}
            {files.map((file) => {
              const displayPath = file.folder_path
                ? `${file.bucket_name}/${file.folder_path}/`
                : `${file.bucket_name}/`;

              return (
                <tr
                  key={`file-${file.id}`}
                  className="hover:bg-slate-50/90 transition-colors group"
                >
                  <td className="py-2.5 px-4">
                    <button
                      type="button"
                      onClick={() => onPreviewFile(file)}
                      className="flex items-center gap-2.5 font-medium text-slate-800 hover:text-[#146C53] transition-colors cursor-pointer text-left max-w-full"
                    >
                      <FileIcon format={file.extension} />
                      <span className="truncate">{file.name}</span>
                      {isGlobalSearch && (
                        <span className="text-xs font-normal text-slate-400 shrink-0">
                          ({file.bucket_name})
                        </span>
                      )}
                    </button>
                  </td>
                  <td className="py-2.5 px-4">
                    <FormatBadge format={file.extension} />
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                    {formatBytes(file.size_bytes)}
                  </td>
                  <td
                    className="py-2.5 px-4 font-mono text-xs text-slate-500 max-w-[260px] truncate"
                    title={displayPath}
                  >
                    {displayPath}
                  </td>
                  <td className="py-2.5 px-4 font-mono tabular-nums text-xs text-slate-500 whitespace-nowrap">
                    {formatTimestamp(file.uploaded_at)}
                  </td>
                  <td className="py-2.5 px-4">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => onPreviewFile(file)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Lihat</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDownloadFile(file)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-[#146C53] hover:bg-[#E6F2EE] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Unduh</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onRequestDeleteFile(file)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus</span>
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
