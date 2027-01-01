import { useEffect, useRef, useState } from 'react';

// A single sweep of light across a card the moment it becomes done.
// Needs a parent with position: relative and overflow: hidden.
export default function Sweep({ on }: { on: boolean }) {
  const prev = useRef(on);
  const [run, setRun] = useState(0);

  useEffect(() => {
    if (on && !prev.current) setRun((n) => n + 1);
    prev.current = on;
  }, [on]);

  useEffect(() => {
    if (!run) return;
    const t = window.setTimeout(() => setRun(0), 1400);
    return () => window.clearTimeout(t);
  }, [run]);

  return run ? <span key={run} className="lk-sweep" aria-hidden="true" /> : null;
}
