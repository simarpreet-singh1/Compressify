import { useRef, useState } from 'react';
import type { DragEvent, ChangeEvent } from 'react';
import { Upload } from 'lucide-react';

interface DropZoneProps {
  title: string;
  subtitle: string;
  hint?: string;
  accept?: string;
  multiple?: boolean;
  disabled?: boolean;
  compact?: boolean;
  onFilesSelected: (files: File[]) => void;
}

export function DropZone({
  title,
  subtitle,
  hint,
  accept,
  multiple = true,
  disabled = false,
  compact = false,
  onFilesSelected,
}: DropZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const dragDepthRef = useRef(0);

  const handleOpenPicker = () => {
    if (!disabled) {
      inputRef.current?.click();
    }
  };

  const handleDragEnter = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (disabled) return;
    dragDepthRef.current += 1;
    setIsDragging(true);
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (disabled) return;
    e.dataTransfer.dropEffect = 'copy';
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDragging(false);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = 0;
    setIsDragging(false);
    if (disabled) return;

    const files = Array.from(e.dataTransfer.files ?? []);
    if (files.length > 0) {
      onFilesSelected(multiple ? files : [files[0]]);
    }
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length > 0) {
      onFilesSelected(multiple ? files : [files[0]]);
    }
    // Reset so selecting the same file again triggers change
    e.target.value = '';
  };

  return (
    <div
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-label={title}
      onClick={handleOpenPicker}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleOpenPicker();
        }
      }}
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`group flex flex-col items-center justify-center rounded-xl border border-dashed text-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 ${
        compact ? 'px-4 py-5' : 'px-6 py-12'
      } ${
        disabled
          ? 'cursor-not-allowed border-neutral-200 bg-neutral-50 opacity-60'
          : isDragging
          ? 'cursor-copy border-neutral-900 bg-neutral-100'
          : 'cursor-pointer border-neutral-300 bg-white hover:border-neutral-400 hover:bg-neutral-50/70'
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        disabled={disabled}
        onChange={handleInputChange}
        className="hidden"
      />

      <div
        className={`flex items-center justify-center rounded-lg border border-neutral-200 bg-neutral-50 text-neutral-600 transition-colors group-hover:text-neutral-900 ${
          compact ? 'mb-2 h-9 w-9' : 'mb-3.5 h-11 w-11'
        }`}
      >
        <Upload className={compact ? 'h-4 w-4' : 'h-5 w-5'} />
      </div>

      <p className={`font-medium text-neutral-900 ${compact ? 'text-sm' : 'text-[15px]'}`}>
        {isDragging ? 'Drop files to add' : title}
      </p>
      <p className="mt-1 text-sm text-neutral-500">{subtitle}</p>
      {hint && <p className="mt-2.5 text-xs text-neutral-400">{hint}</p>}
    </div>
  );
}
