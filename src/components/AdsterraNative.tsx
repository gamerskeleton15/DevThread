'use client';

import { useEffect, useRef } from 'react';

export default function AdsterraNative() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Prevent duplicate script injection in React Strict Mode / re-renders
    if (container.querySelector('script')) return;

    const script = document.createElement('script');
    script.async = true;
    script.setAttribute('data-cfasync', 'false');
    script.src = 'https://bauval.org/21/8280735c73a01598d10a27483cae480d';

    container.appendChild(script);
  }, []);

  return (
    <div ref={containerRef} className="my-8 w-full overflow-x-auto">
      <div id="container-8280735c73a01598d10a27483cae480d" />
    </div>
  );
}
