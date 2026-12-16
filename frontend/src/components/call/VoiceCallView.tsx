import { useEffect, useMemo, useRef, useState } from "react";
import { useParticipant } from "@videosdk.live/react-sdk";
import { Loader2, Mic, MicOff, PhoneOff } from "lucide-react";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { usePresence } from "@/realtime/PresenceContext";
import { formatDuration, initials } from "@/lib/format";
import { useMeetingLifecycle } from "@/hooks/useMeetingLifecycle";

interface VoiceCallViewProps {
  meetingId: string;
  peerPhone?: string;
  onLeave: () => void;
}

function streamTrack(stream: unknown): MediaStreamTrack | undefined {
  return (stream as { track?: MediaStreamTrack } | undefined)?.track;
}

function VoiceParticipant({ participantId }: { participantId: string }) {
  const { micStream, displayName, micOn, isLocal } =
    useParticipant(participantId);
  const audioRef = useRef<HTMLAudioElement>(null);
  const name = displayName || "Guest";

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || isLocal) return;
    const track = streamTrack(micStream);
    audio.srcObject = micOn && track ? new MediaStream([track]) : null;
    if (micOn && track) void audio.play().catch(() => undefined);
  }, [micStream, micOn, isLocal]);

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative">
        <Avatar className="size-28 border bg-card">
          <AvatarFallback className="text-2xl font-medium">
            {initials(name)}
          </AvatarFallback>
        </Avatar>
        {!micOn ? (
          <span className="absolute -bottom-1 -right-1 flex size-8 items-center justify-center rounded-full border bg-background">
            <MicOff className="size-4 text-destructive" />
          </span>
        ) : null}
      </div>
      <p className="font-medium">
        {name}
        {isLocal ? " (You)" : ""}
      </p>
      {!isLocal ? <audio ref={audioRef} autoPlay /> : null}
    </div>
  );
}

/** Audio-only call UI; must be rendered inside a VideoSDK <MeetingProvider>. */
export function VoiceCallView({
  meetingId,
  peerPhone,
  onLeave,
}: VoiceCallViewProps) {
  const {
    joinError,
    handleLeaveCall,
    toggleMic,
    participants,
    localParticipant,
    localMicOn,
  } = useMeetingLifecycle(meetingId, onLeave);
  const { isOnline } = usePresence();

  const participantIds = useMemo(() => {
    const ids = new Set<string>();
    if (localParticipant?.id) ids.add(localParticipant.id);
    for (const id of participants.keys()) ids.add(id);
    return [...ids];
  }, [participants, localParticipant]);

  const connected = participantIds.length > 1;
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (!connected) return;
    const started = Date.now();
    const timer = window.setInterval(() => {
      setElapsed(Math.floor((Date.now() - started) / 1000));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [connected]);

  if (joinError) {
    return (
      <div className="mx-auto flex h-dvh max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="font-medium">Couldn't join the call</p>
        <p className="text-sm text-muted-foreground">{joinError}</p>
        <Button variant="outline" onClick={onLeave}>
          Go back
        </Button>
      </div>
    );
  }

  if (!connected) {
    const peerOnline = !!peerPhone && isOnline(peerPhone);
    const peerOffline = !!peerPhone && !peerOnline;
    return (
      <div className="flex h-dvh flex-col items-center justify-between p-6">
        <p className="pt-6 text-sm text-muted-foreground">Voice call</p>

        <div className="flex flex-col items-center gap-5 text-center">
          <Loader2 className="size-10 animate-spin text-muted-foreground" />
          <div>
            <p className="text-lg font-medium">
              {peerOnline ? "Ringing" : "Connecting"}
            </p>
            {peerOffline ? (
              <p className="mt-1 text-sm text-muted-foreground">
                User is not online
              </p>
            ) : null}
          </div>
        </div>

        <Button variant="destructive" className="mb-6" onClick={handleLeaveCall}>
          <PhoneOff />
          Leave
        </Button>
      </div>
    );
  }

  return (
    <div className="flex h-dvh flex-col items-center justify-between p-6">
      <div className="pt-6 text-center">
        <p className="text-sm text-muted-foreground">Voice call</p>
        <p className="mt-1 text-lg font-medium tabular-nums">
          {formatDuration(elapsed)}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-12">
        {participantIds.map((id) => (
          <VoiceParticipant key={id} participantId={id} />
        ))}
      </div>

      <div className="flex items-center justify-center gap-4 pb-6">
        <Button
          variant={localMicOn ? "secondary" : "outline"}
          size="icon"
          onClick={() => toggleMic()}
          aria-label={localMicOn ? "Mute microphone" : "Unmute microphone"}
        >
          {localMicOn ? <Mic /> : <MicOff />}
        </Button>
        <Button variant="destructive" onClick={handleLeaveCall}>
          <PhoneOff />
          Leave
        </Button>
      </div>
    </div>
  );
}
