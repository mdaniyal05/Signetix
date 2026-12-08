import { useLayoutEffect, useRef, useState } from "react";

import { ParticipantTile } from "./ParticipantTile";

interface ParticipantGridProps {
  participantIds: string[];
}

const TILE_ASPECT = 16 / 9;
const GAP = 12;

interface Layout {
  tileWidth: number;
  tileHeight: number;
}

function bestLayout(count: number, width: number, height: number): Layout {
  let best: Layout = { tileWidth: 0, tileHeight: 0 };
  for (let columns = 1; columns <= count; columns += 1) {
    const rows = Math.ceil(count / columns);
    const widthLimited = (width - (columns - 1) * GAP) / columns;
    const heightLimited = ((height - (rows - 1) * GAP) / rows) * TILE_ASPECT;
    const tileWidth = Math.min(widthLimited, heightLimited);
    if (tileWidth > best.tileWidth) {
      best = { tileWidth, tileHeight: tileWidth / TILE_ASPECT };
    }
  }
  return best;
}

export function ParticipantGrid({ participantIds }: ParticipantGridProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useLayoutEffect(() => {
    const node = containerRef.current;
    if (!node) return;
    const measure = () => {
      const rect = node.getBoundingClientRect();
      setSize({ width: rect.width, height: rect.height });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  if (participantIds.length === 0) {
    return (
      <div className="flex h-full w-full items-center justify-center rounded-xl border bg-muted text-sm text-muted-foreground">
        Waiting for participants…
      </div>
    );
  }

  const layout =
    size.width > 0 && size.height > 0
      ? bestLayout(participantIds.length, size.width, size.height)
      : null;

  return (
    <div
      ref={containerRef}
      className="flex h-full w-full flex-wrap content-center items-center justify-center"
      style={{ gap: GAP }}
    >
      {layout
        ? participantIds.map((id) => (
            <div
              key={id}
              style={{ width: layout.tileWidth, height: layout.tileHeight }}
            >
              <ParticipantTile participantId={id} />
            </div>
          ))
        : null}
    </div>
  );
}
