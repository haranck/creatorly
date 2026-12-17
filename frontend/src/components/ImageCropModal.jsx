import { useEffect, useRef, useState } from 'react';
import { Button } from './ui/Button.jsx';
import { Modal } from './ui/Modal.jsx';

const STAGE_SIZE = 260;
const OUTPUT_SIZE = 512;

export function ImageCropModal({ file, onCancel, onConfirm }) {
  const [imageUrl, setImageUrl] = useState('');
  const [imageMeta, setImageMeta] = useState({ width: 0, height: 0 });
  const [zoom, setZoom] = useState(1.2);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0, origX: 0, origY: 0 });
  const imgRef = useRef(null);

  useEffect(() => {
    if (!file) return undefined;
    const url = URL.createObjectURL(file);
    setImageUrl(url);
    setZoom(1.2);
    setOffset({ x: 0, y: 0 });
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const baseScale =
    imageMeta.width && imageMeta.height
      ? Math.max(STAGE_SIZE / imageMeta.width, STAGE_SIZE / imageMeta.height)
      : 1;
  const effectiveScale = baseScale * zoom;

  const handlePointerDown = (e) => {
    setDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      origX: offset.x,
      origY: offset.y,
    };
  };

  const handlePointerMove = (e) => {
    if (!dragging) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setOffset({
      x: dragStartRef.current.origX + dx,
      y: dragStartRef.current.origY + dy,
    });
  };

  const handlePointerUp = () => {
    setDragging(false);
  };

  const handleApplyCrop = () => {
    const img = imgRef.current;
    if (!img || !imageMeta.width) return;

    const canvas = document.createElement('canvas');
    canvas.width = OUTPUT_SIZE;
    canvas.height = OUTPUT_SIZE;
    const ctx = canvas.getContext('2d');

    const ratio = OUTPUT_SIZE / STAGE_SIZE;
    const drawWidth = imageMeta.width * effectiveScale * ratio;
    const drawHeight = imageMeta.height * effectiveScale * ratio;
    const drawX = OUTPUT_SIZE / 2 - drawWidth / 2 + offset.x * ratio;
    const drawY = OUTPUT_SIZE / 2 - drawHeight / 2 + offset.y * ratio;

    ctx.fillStyle = '#FCFBF8';
    ctx.fillRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
    ctx.drawImage(img, drawX, drawY, drawWidth, drawHeight);

    canvas.toBlob(
      (blob) => {
        if (blob) {
          onConfirm(blob);
        }
      },
      'image/png',
      0.95
    );
  };

  return (
    <Modal
      open={Boolean(file)}
      onClose={onCancel}
      title="Adjust profile photo"
      subtitle="Drag to center and use the slider to zoom."
      maxWidth="max-w-md"
    >
      <div
        className="crop-stage my-4"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
      >
        {imageUrl && (
          <img
            ref={imgRef}
            src={imageUrl}
            alt="Crop preview"
            draggable={false}
            onLoad={(e) => {
              setImageMeta({
                width: e.currentTarget.naturalWidth,
                height: e.currentTarget.naturalHeight,
              });
            }}
            style={{
              position: 'absolute',
              left: '50%',
              top: '50%',
              width: imageMeta.width ? `${imageMeta.width * effectiveScale}px` : '100%',
              height: imageMeta.height ? `${imageMeta.height * effectiveScale}px` : '100%',
              maxWidth: 'none',
              transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))`,
              pointerEvents: 'none',
            }}
          />
        )}
        <div className="crop-circle-mask" />
      </div>

      <div className="mb-6 flex flex-col gap-1.5">
        <div className="flex items-center justify-between text-xs font-medium text-[#8A877F]">
          <label htmlFor="crop-zoom">Zoom</label>
          <span className="text-[#171717]">{zoom.toFixed(1)}x</span>
        </div>
        <input
          id="crop-zoom"
          type="range"
          min="1"
          max="3"
          step="0.05"
          value={zoom}
          onChange={(e) => setZoom(Number(e.target.value))}
          className="w-full accent-[#171717]"
        />
      </div>

      <div className="flex items-center justify-end gap-2.5">
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button variant="primary" onClick={handleApplyCrop}>
          Use Photo
        </Button>
      </div>
    </Modal>
  );
}
