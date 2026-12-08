import { useEffect, useMemo, useRef, useState } from "react";
import { useParticipant } from "@videosdk.live/react-sdk";
import { MicOff, VideoOff } from "lucide-react";

export interface TileCaption {
  label: string;
  at: number;
}

interface ParticipantTileProps {
  participantId: string;
  caption?: TileCaption | null;
}

const CAPTION_TTL_MS = 4000;

function streamTrack(stream: unknown): MediaStreamTrack | undefined {
  return (stream as { track?: MediaStreamTrack } | undefined)?.track;
}

export function ParticipantTile({
  participantId,
  caption,
}: ParticipantTileProps) {
  const { webcamStream, micStream, webcamOn, micOn, displayName, isLocal } =
    useParticipant(participantId);

  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);

  const webcamMediaStream = useMemo(() => {
    const track = streamTrack(webcamStream);
    return webcamOn && track ? new MediaStream([track]) : null;
  }, [webcamOn, webcamStream]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.srcObject = webcamMediaStream;
    if (webcamMediaStream) void video.play().catch(() => undefined);
  }, [webcamMediaStream]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || isLocal) return;
    const track = streamTrack(micStream);
    audio.srcObject = micOn && track ? new MediaStream([track]) : null;
    if (micOn && track) void audio.play().catch(() => undefined);
  }, [micStream, micOn, isLocal]);

  const captionLabel = caption?.label ?? null;
  const captionAt = caption?.at ?? 0;
  const [hiddenAt, setHiddenAt] = useState(0);
  useEffect(() => {
    if (isLocal || !captionLabel) return;
    const timer = window.setTimeout(() => setHiddenAt(captionAt), CAPTION_TTL_MS);
    return () => window.clearTimeout(timer);
  }, [isLocal, captionLabel, captionAt]);
  const captionShown = !isLocal && !!captionLabel && captionAt !== hiddenAt;

  return (
    <div className="relative h-full w-full overflow-hidden rounded-xl border bg-muted">
      {webcamMediaStream ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={isLocal}
          className="size-full object-cover"
        />
      ) : (
        <div className="flex size-full flex-col items-center justify-center gap-2 text-muted-foreground">
          <VideoOff className="size-8" />
          <span className="text-sm">Camera off</span>
        </div>
      )}

      {!isLocal && <audio ref={audioRef} autoPlay />}

      {captionShown ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-9 flex justify-center px-3">
          <span className="max-w-[90%] truncate rounded-md bg-black/70 px-3 py-1 text-center text-sm font-medium capitalize text-white backdrop-blur-sm">
            {captionLabel}
          </span>
        </div>
      ) : null}

      <div className="absolute bottom-2 left-2 flex items-center gap-2 rounded-md bg-black/60 px-2 py-1 text-xs text-white">
        {!micOn && <MicOff className="size-3.5 text-red-400" />}
        <span>
          {displayName || "Guest"}
          {isLocal ? " (You)" : ""}
        </span>
      </div>
    </div>
  );
}
