import React, { useLayoutEffect, useRef, useState } from 'react';
import { ResumeData, CustomizationSettings } from '../../types';
import PreviewPanel from '../preview/PreviewPanel';

interface ResumeThumbProps {
  resumeData: ResumeData;
  customization: CustomizationSettings;
}

/** Natural paper width the templates are laid out for (A4 at 96 dpi). */
const SHEET_WIDTH = 794;

/**
 * The resume as a small page. It renders the real preview, so it is also what
 * the PDF export prints: the export clones the `#resume-preview` node, and the
 * scale lives on a wrapper around it, never on the node itself.
 */
const ResumeThumb: React.FC<ResumeThumbProps> = ({ resumeData, customization }) => {
  const frameRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.2);

  useLayoutEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const measure = () => {
      const width = frame.clientWidth;
      if (width > 0) setScale(width / SHEET_WIDTH);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={frameRef}
      data-testid="resume-thumb"
      className="relative w-full aspect-[210/297] overflow-hidden rounded bg-white shadow-md ring-1 ring-black/10 dark:ring-white/10"
    >
      <div
        style={{ width: SHEET_WIDTH, transform: `scale(${scale})`, transformOrigin: 'top left' }}
        aria-hidden="true"
        className="pointer-events-none select-none"
      >
        <PreviewPanel resumeData={resumeData} customization={customization} variant="bare" />
      </div>
    </div>
  );
};

export default ResumeThumb;
