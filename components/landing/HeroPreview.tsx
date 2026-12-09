import React, { useEffect, useState } from 'react';
import { Bar, Stat } from '../jobMatch/CoverageStat';

/** Counts up once, unless the visitor prefers no motion. Starts at the final number. */
const CountUp: React.FC<{ to: number; delayMs: number; durationMs: number }> = ({ to, delayMs, durationMs }) => {
  const [value, setValue] = useState(to);

  useEffect(() => {
    if (typeof window.matchMedia !== 'function' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    setValue(0);
    const start = performance.now() + delayMs;
    let frame = 0;
    const tick = (now: number) => {
      const progress = Math.min(Math.max((now - start) / durationMs, 0), 1);
      setValue(Math.round(to * progress));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [to, delayMs, durationMs]);

  return <>{value}</>;
};

const line = (width: string) => <div className="mt-2 h-1 rounded-sm bg-gray-300" style={{ width }} />;
const heading = <div className="mt-4 h-1 w-9 rounded-sm bg-blue-600" />;

/**
 * An example resume and its job-match result. Decoration only, with fixed
 * sample data: it never reads the visitor's resume.
 */
const HeroPreview: React.FC = () => (
  <div className="mx-auto h-[231px] w-[224px] max-md:[@media(max-height:600px)]:hidden md:ml-auto md:mr-0 md:h-[330px] md:w-[320px]" aria-hidden="true">
  {/* Shrunk on phones, so the whole first screen fits. */}
  <div className="relative h-[330px] w-[320px] origin-top-left scale-[0.7] md:scale-100">
    <div className="pointer-events-none absolute -right-20 -top-10 h-[420px] w-[420px] rounded-full bg-[radial-gradient(circle,rgba(37,99,235,0.35),rgba(124,58,237,0.14)_45%,transparent_68%)] motion-safe:animate-hero-glow" />

    <div className="absolute left-0 top-2.5 h-[250px] w-[190px] -rotate-[4deg] rounded-[10px] border border-gray-200 bg-white p-[18px] shadow-xl dark:border-transparent dark:bg-gray-50 motion-safe:animate-hero-paper">
      <div className="h-[9px] w-[100px] rounded-sm bg-gray-900" />
      <div className="mt-[7px] h-[5px] w-16 rounded-sm bg-gray-400" />
      {heading}{line('154px')}{line('140px')}{line('148px')}
      {heading}{line('150px')}{line('120px')}{line('146px')}
      {heading}
      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {[36, 44, 30, 40, 34].map(width => (
          <span key={width} className="block h-3.5 rounded-full bg-blue-100" style={{ width }} />
        ))}
      </div>
    </div>

    <div
      className="absolute right-0 top-[140px] w-[176px] rounded-xl bg-white p-1 shadow-xl dark:bg-gray-800 motion-safe:animate-hero-rise"
      style={{ animationDelay: '0.8s' }}
    >
      <Stat label="Job match · must-haves" value={<CountUp to={13} delayMs={1000} durationMs={600} />} total={15}>
        <Bar bucket={{ matched: 13, evaluable: 15 }} animateFrom={1.1} />
        <p className="mt-2 text-[11px] text-gray-500 dark:text-gray-400">Not found in your resume</p>
        <span className="mt-2 inline-block rounded-lg border border-blue-600 px-3 py-1 text-xs font-semibold text-blue-700 dark:text-blue-400">
          + Kubernetes
        </span>
      </Stat>
    </div>

    <p className="absolute bottom-0 left-0 text-[11px] text-gray-500">Example resume and job post</p>
  </div>
  </div>
);

export default HeroPreview;
