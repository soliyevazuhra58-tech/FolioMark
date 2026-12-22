import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink, FileText, ImageOff, Play, ShieldAlert, X, ZoomIn, ZoomOut } from 'lucide-react';
import { extractVimeoId, extractYouTubeId, isAllowedIframeUrl, isBlockedUrl, sanitizeUrl } from '../engine/security';
import { getLocale } from '../engine/i18n';
import type { BlockNode, MarkdownConfig } from '../engine/types';

interface ImageFigureProps {
  src: string;
  alt: string;
  caption?: string;
  width?: string;
  height?: string;
  align?: string;
  dimInDark?: boolean;
  onZoom?: () => void;
}

export const ImageFigure: React.FC<ImageFigureProps> = ({
  src,
  alt,
  caption,
  width,
  height,
  align,
  dimInDark,
  onZoom,
}) => {
  const safeSrc = sanitizeUrl(src, { allowDataImage: true });
  const [failed, setFailed] = useState(isBlockedUrl(safeSrc));

  const alignClass =
    align === 'center' ? 'mx-auto text-center' : align === 'right' ? 'ml-auto text-right' : '';

  return (
    <figure className={`my-4 sm:my-5 max-w-full ${alignClass}`} style={{ width: width || undefined }}>
      {failed ? (
        <div
          className="rounded-lg border px-6 py-10 flex flex-col items-center justify-center gap-2 text-center"
          style={{ borderColor: 'var(--md-border)', backgroundColor: 'var(--md-surface)', color: 'var(--md-muted)' }}
        >
          <ImageOff className="w-6 h-6 opacity-60" />
          <span className="text-xs font-medium">{alt || 'Image unavailable'}</span>
          {isBlockedUrl(safeSrc) && (
            <span className="text-[11px] opacity-75">Blocked by image URL security policy</span>
          )}
        </div>
      ) : (
        <img
          src={safeSrc}
          alt={alt}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          onClick={onZoom}
          style={{ width: width || undefined, height: height || undefined, borderColor: 'var(--md-border)' }}
          className={`max-w-full h-auto rounded-lg border ${onZoom ? 'cursor-zoom-in' : ''} ${
            dimInDark ? 'dark:brightness-85 dark:contrast-105' : ''
          }`}
        />
      )}
      {caption && (
        <figcaption className="mt-2 text-xs" style={{ color: 'var(--md-muted)' }}>
          {caption}
        </figcaption>
      )}
    </figure>
  );
};

interface GalleryBlockProps {
  images: Array<{ alt: string; url: string; caption?: string }>;
  columns: number;
  dimInDark?: boolean;
}

export const GalleryBlock: React.FC<GalleryBlockProps> = ({ images, columns, dimInDark }) => {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  useEffect(() => {
    if (activeIdx === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveIdx(null);
      if (e.key === 'ArrowRight') setActiveIdx((i) => (i === null ? 0 : (i + 1) % images.length));
      if (e.key === 'ArrowLeft') setActiveIdx((i) => (i === null ? 0 : (i - 1 + images.length) % images.length));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeIdx, images.length]);

  const gridCols =
    columns === 1
      ? 'grid-cols-1'
      : columns === 2
        ? 'grid-cols-1 sm:grid-cols-2'
        : columns === 4
          ? 'grid-cols-1 min-[420px]:grid-cols-2 md:grid-cols-4'
          : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';

  return (
    <>
      <div className={`my-5 sm:my-6 grid ${gridCols} gap-2.5 sm:gap-3`}>
        {images.map((img, i) => (
          <ImageFigure
            key={i}
            src={img.url}
            alt={img.alt}
            caption={img.caption}
            dimInDark={dimInDark}
            onZoom={() => setActiveIdx(i)}
          />
        ))}
      </div>
      {activeIdx !== null && images[activeIdx] && (
        <ImageLightbox
          images={images}
          activeIdx={activeIdx}
          onChange={setActiveIdx}
          onClose={() => setActiveIdx(null)}
        />
      )}
    </>
  );
};

export const ImageLightbox: React.FC<{
  images: Array<{ alt: string; url: string; caption?: string }>;
  activeIdx: number;
  onChange: (idx: number) => void;
  onClose: () => void;
}> = ({ images, activeIdx, onChange, onClose }) => {
  const [zoom, setZoom] = useState(1);
  const current = images[activeIdx];
  const safeSrc = sanitizeUrl(current.url, { allowDataImage: true });

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 p-2.5 sm:p-4 flex flex-col items-center justify-center"
      role="dialog"
      aria-modal="true"
      aria-label="Image lightbox viewer"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="w-full max-w-5xl flex items-center justify-between text-white text-xs mb-3">
        <span className="tabular-nums">
          {activeIdx + 1} / {images.length} {current.alt ? `· ${current.alt}` : ''}
        </span>
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))} aria-label="Zoom out" className="p-2 rounded hover:bg-white/15 cursor-pointer"><ZoomOut className="w-4 h-4" /></button>
          <span className="tabular-nums w-12 text-center">{Math.round(zoom * 100)}%</span>
          <button type="button" onClick={() => setZoom((z) => Math.min(3, z + 0.25))} aria-label="Zoom in" className="p-2 rounded hover:bg-white/15 cursor-pointer"><ZoomIn className="w-4 h-4" /></button>
          <button type="button" onClick={onClose} aria-label="Close lightbox" className="p-2 rounded hover:bg-white/15 cursor-pointer"><X className="w-4 h-4" /></button>
        </div>
      </div>

      <div className="relative flex-1 w-full flex items-center justify-center overflow-auto">
        {images.length > 1 && (
          <button
            type="button"
            onClick={() => onChange((activeIdx - 1 + images.length) % images.length)}
            aria-label="Previous image"
            className="absolute left-2 p-2 rounded-full bg-black/50 text-white hover:bg-black/75 cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}
        <img
          src={safeSrc}
          alt={current.alt}
          referrerPolicy="no-referrer"
          style={{ transform: `scale(${zoom})` }}
          className="max-h-[75vh] max-w-full rounded transition-transform"
        />
        {images.length > 1 && (
          <button
            type="button"
            onClick={() => onChange((activeIdx + 1) % images.length)}
            aria-label="Next image"
            className="absolute right-2 p-2 rounded-full bg-black/50 text-white hover:bg-black/75 cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}
      </div>
      {current.caption && <p className="mt-3 text-sm text-white/80">{current.caption}</p>}
    </div>
  );
};

export const CompareSliderBlock: React.FC<{
  images: Array<{ alt: string; url: string; caption?: string }>;
}> = ({ images }) => {
  const [pos, setPos] = useState(50);
  if (images.length < 2) {
    return (
      <div className="my-5 p-4 rounded-lg border text-xs" style={{ borderColor: 'var(--md-border)', color: 'var(--md-muted)' }}>
        Image compare requires two images inside <code>:::compare</code>.
      </div>
    );
  }
  const before = sanitizeUrl(images[0].url, { allowDataImage: true });
  const after = sanitizeUrl(images[1].url, { allowDataImage: true });

  return (
    <div className="my-6 rounded-lg border overflow-hidden select-none" style={{ borderColor: 'var(--md-border)' }}>
      <div className="relative aspect-video bg-slate-900 overflow-hidden">
        <img src={after} alt={images[1].alt} referrerPolicy="no-referrer" className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0 overflow-hidden" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
          <img src={before} alt={images[0].alt} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
        </div>
        <div className="absolute top-0 bottom-0 w-0.5 bg-white shadow" style={{ left: `${pos}%` }} />
        <input
          type="range"
          min={0}
          max={100}
          value={pos}
          aria-label="Compare before and after slider"
          onChange={(e) => setPos(Number(e.target.value))}
          className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize"
        />
      </div>
      <div className="flex justify-between px-3 py-1.5 text-xs" style={{ backgroundColor: 'var(--md-surface)', color: 'var(--md-muted)' }}>
        <span>{images[0].alt || 'Before'}</span>
        <span className="tabular-nums">{pos}%</span>
        <span>{images[1].alt || 'After'}</span>
      </div>
    </div>
  );
};

export const MediaBlock: React.FC<{ block: BlockNode; config: MarkdownConfig }> = ({ block, config }) => {
  const locale = getLocale(config.language);
  const [activated, setActivated] = useState(false);
  const rawUrl = block.mediaUrl ?? '';
  const safeUrl = sanitizeUrl(rawUrl);

  if (block.mediaKind === 'video' || block.mediaKind === 'audio' || block.mediaKind === 'pdf') {
    if (isBlockedUrl(safeUrl)) {
      return (
        <div
          className="my-4 p-4 rounded-lg border flex items-center gap-3 text-xs"
          style={{ borderColor: 'var(--md-border)', backgroundColor: 'var(--md-surface)', color: 'var(--md-muted)' }}
        >
          <ShieldAlert className="w-4 h-4 shrink-0 text-amber-500" />
          <span>{block.mediaTitle || 'Blocked unsafe media URL'}</span>
        </div>
      );
    }
  }

  if (block.mediaKind === 'video') {
    const safePoster = block.mediaPoster ? sanitizeUrl(block.mediaPoster, { allowDataImage: true }) : undefined;
    return (
      <figure className="my-6 rounded-lg border overflow-hidden" style={{ borderColor: 'var(--md-border)', backgroundColor: 'var(--md-surface)' }}>
        <video controls preload="metadata" poster={safePoster && !isBlockedUrl(safePoster) ? safePoster : undefined} className="w-full aspect-video bg-black">
          <source src={safeUrl} />
        </video>
        {block.mediaTitle && (
          <figcaption className="px-3 py-2 text-xs" style={{ color: 'var(--md-muted)' }}>
            {block.mediaTitle}
          </figcaption>
        )}
      </figure>
    );
  }

  if (block.mediaKind === 'audio') {
    return (
      <figure className="my-5 p-4 rounded-lg border space-y-2" style={{ borderColor: 'var(--md-border)', backgroundColor: 'var(--md-surface)' }}>
        {block.mediaTitle && <figcaption className="text-xs font-medium" style={{ color: 'var(--md-heading)' }}>{block.mediaTitle}</figcaption>}
        <audio controls preload="metadata" src={safeUrl} className="w-full" />
      </figure>
    );
  }

  if (block.mediaKind === 'pdf') {
    return (
      <a
        href={safeUrl}
        target="_blank"
        rel="noopener noreferrer nofollow"
        className="my-4 flex items-center justify-between gap-3 p-4 rounded-lg border hover:opacity-90 transition-opacity no-underline"
        style={{ borderColor: 'var(--md-border)', backgroundColor: 'var(--md-surface)', color: 'var(--md-heading)' }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <FileText className="w-5 h-5 shrink-0" style={{ color: 'var(--md-accent)' }} />
          <div className="min-w-0">
            <div className="text-sm font-medium truncate">{block.mediaTitle || 'PDF Document'}</div>
            <div className="text-xs truncate" style={{ color: 'var(--md-muted)' }}>{safeUrl}</div>
          </div>
        </div>
        <ExternalLink className="w-4 h-4 shrink-0" style={{ color: 'var(--md-muted)' }} />
      </a>
    );
  }

  let embedSrc: string | null = null;
  let provider = '';
  if (block.mediaKind === 'youtube') {
    const id = extractYouTubeId(rawUrl);
    if (id) {
      embedSrc = `https://www.youtube-nocookie.com/embed/${id}`;
      provider = 'YouTube (Privacy Enhanced)';
    }
  } else if (block.mediaKind === 'vimeo') {
    const id = extractVimeoId(rawUrl);
    if (id) {
      embedSrc = `https://player.vimeo.com/video/${id}`;
      provider = 'Vimeo';
    }
  } else if (block.mediaKind === 'codepen') {
    const check = isAllowedIframeUrl(rawUrl);
    if (check.allowed && check.safeUrl) {
      embedSrc = check.safeUrl;
      provider = 'CodePen';
    }
  }

  if (!embedSrc) {
    return (
      <div
        className="my-5 p-4 rounded-lg border flex items-start gap-3 text-xs"
        style={{ borderColor: 'var(--md-border)', backgroundColor: 'var(--md-surface)', color: 'var(--md-muted)' }}
      >
        <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
        <div className="space-y-1 min-w-0">
          <p className="font-medium" style={{ color: 'var(--md-heading)' }}>{locale.blockedContent}</p>
          <p className="break-all">Only verified HTTPS embeds (YouTube, Vimeo, CodePen) are allowed. Source: {rawUrl}</p>
        </div>
      </div>
    );
  }

  return (
    <figure className="my-6 rounded-lg border overflow-hidden" style={{ borderColor: 'var(--md-border)', backgroundColor: 'var(--md-surface)' }}>
      <div className="aspect-video w-full relative">
        {activated ? (
          <iframe
            src={embedSrc}
            title={block.mediaTitle || `${provider} embed`}
            sandbox="allow-scripts allow-same-origin allow-presentation"
            referrerPolicy="no-referrer"
            allow="accelerometer; encrypted-media; picture-in-picture"
            allowFullScreen
            className="w-full h-full border-0"
          />
        ) : (
          <button
            type="button"
            onClick={() => setActivated(true)}
            className="w-full h-full flex flex-col items-center justify-center gap-2 hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
            style={{ color: 'var(--md-heading)' }}
          >
            <span
              className="w-12 h-12 rounded-full flex items-center justify-center border"
              style={{ borderColor: 'var(--md-border)', backgroundColor: 'var(--md-bg)' }}
            >
              <Play className="w-5 h-5 ml-0.5" style={{ color: 'var(--md-accent)' }} />
            </span>
            <span className="text-sm font-medium">{block.mediaTitle || `Load ${provider}`}</span>
            <span className="text-xs" style={{ color: 'var(--md-muted)' }}>Click to load sandboxed embed</span>
          </button>
        )}
      </div>
      {block.mediaTitle && (
        <figcaption className="px-3 py-2 text-xs border-t" style={{ borderColor: 'var(--md-border)', color: 'var(--md-muted)' }}>
          {block.mediaTitle}
        </figcaption>
      )}
    </figure>
  );
};
