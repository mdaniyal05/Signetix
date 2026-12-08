import { useLayoutEffect, useRef, useState } from "react";

import { ParticipantTile } from "./ParticipantTile";
import type { TileCaption } from "./ParticipantTile";

interface ParticipantGridProps {
  participantIds: string[];
  captions: Record<string, TileCaption>;
}

const TILE_ASPECT = 16 / 9;
const GAP = 12;

function columnsFor(count: number): number {
  return Math.ceil(Math.sqrt(count));
}

export function ParticipantGrid({
  participantIds,
  captions,
}: ParticipantGridProps) {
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

  const count = participantIds.length;
  const columns = columnsFor(count);
  const rows = Math.ceil(count / columns);
  const widthLimited = (size.width - (columns - 1) * GAP) / columns;
  const heightLimited = ((size.height - (rows - 1) * GAP) / rows) * TILE_ASPECT;
  const tileWidth = Math.floor(Math.max(0, Math.min(widthLimited, heightLimited)));
  const tileHeight = tileWidth / TILE_ASPECT;
  const rowWidth = columns * tileWidth + (columns - 1) * GAP;
  const ready = size.width > 0 && size.height > 0 && tileWidth > 0;

  return (
    <div
      ref={containerRef}
      className="flex h-full w-full items-center justify-center"
    >
      {ready ? (
        <div
          className="flex flex-wrap justify-center"
          style={{ gap: GAP, width: rowWidth, maxWidth: "100%" }}
        >
          {participantIds.map((id) => (
            <div key={id} style={{ width: tileWidth, height: tileHeight }}>
              <ParticipantTile
                participantId={id}
                caption={captions[id] ?? null}
              />
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
