import { useRef, useState } from 'react';
import { ImagePlus } from 'lucide-react';
import { Avatar } from './Avatar.jsx';
import { Button } from './Button.jsx';

export function FileUpload({
  previewUrl = '',
  fallbackName = '',
  accept = 'image/jpeg,image/png,image/webp',
  onFileSelect,
  error = '',
}) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const handleFiles = (files) => {
    const file = files?.[0];
    if (file) {
      onFileSelect?.(file);
    }
  };

  return (
    <div>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
        className={`flex flex-col gap-4 rounded-xl border border-dashed p-4 transition-colors sm:flex-row sm:items-center ${
          error
            ? 'border-[#b91c1c] bg-[#fef2f2]/40'
            : dragging
              ? 'border-[#171717] bg-[#E8DDCA]/45'
              : 'border-[#E5E0D6] bg-[#F7F4ED]/70 hover:border-[#bfb8aa]'
        }`}
      >
        <Avatar src={previewUrl} name={fallbackName} size="lg" />

        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-[#171717]">
            {previewUrl ? 'Profile photo ready' : 'Upload a profile picture'}
          </p>
          <p className="mt-0.5 text-xs text-[#8A877F]">
            Drag and drop or browse JPEG, PNG, or WebP (max 5MB). You can crop before saving.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <input
              ref={inputRef}
              type="file"
              accept={accept}
              className="hidden"
              onChange={(e) => {
                handleFiles(e.target.files);
                e.target.value = '';
              }}
            />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => inputRef.current?.click()}
            >
              <ImagePlus size={14} />
              <span>{previewUrl ? 'Change Photo' : 'Upload Photo'}</span>
            </Button>
          </div>
        </div>
      </div>
      {error && <p className="mt-1.5 text-xs font-medium text-[#b91c1c]">{error}</p>}
    </div>
  );
}
