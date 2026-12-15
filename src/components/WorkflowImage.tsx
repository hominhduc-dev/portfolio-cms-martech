"use client";

import { useEffect, useRef, useState } from "react";

export default function WorkflowImage({still}: {still?: boolean}) {
  const frame = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!frame.current || !("IntersectionObserver" in window)) {
      setVisible(true);
      return;
    }
    // Native lazy loading can start the SVG animation far below the viewport.
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio >= 0.25) {
        setVisible(true);
        observer.disconnect();
      }
    }, { threshold: 0.25 });
    observer.observe(frame.current);
    return () => observer.disconnect();
  }, []);

  const image = (
    <img src={still ? "/workflow.svg#still" : "/workflow.svg"} width="540" height="500"
      alt="Automation connecting email, CRM, analytics and APIs" />
  );
  return (
    <div ref={frame} className="aspect-[540/500] max-w-[540px] mx-auto">
      {visible && image}
      <noscript>{image}</noscript>
    </div>
  );
}
