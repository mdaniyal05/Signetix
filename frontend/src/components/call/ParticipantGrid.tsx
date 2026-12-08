import { ParticipantTile } from "./ParticipantTile";

interface ParticipantGridProps {
  participantIds: string[];
}

function columnsFor(count: number): number {
  if (count <= 1) return 1;
  if (count <= 4) return 2;
  if (count <= 9) return 3;
  return 4;
}

export function ParticipantGrid({ participantIds }: ParticipantGridProps) {
  if (participantIds.length === 0) {
    return (
      <div className="flex h-full w-full items-center justify-center rounded-xl border bg-muted text-sm text-muted-foreground">
        Waiting for participants…
      </div>
    );
  }

  const columns = columnsFor(participantIds.length);

  return (
    <div
      className="grid h-full w-full gap-3"
      style={{
        gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
        gridAutoRows: "minmax(0, 1fr)",
      }}
    >
      {participantIds.map((id) => (
        <ParticipantTile key={id} participantId={id} />
      ))}
    </div>
  );
}
