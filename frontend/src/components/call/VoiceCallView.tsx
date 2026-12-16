import { useEffect, useMemo, useRef, useState } from "react";
import { useParticipant } from "@videosdk.live/react-sdk";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Mic, MicOff, PhoneOff } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/auth/AuthContext";
import { usersApi } from "@/api/users";
import { usePresence } from "@/realtime/PresenceContext";
import { useSocket } from "@/realtime/SocketContext";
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

function VoiceParticipant({
  participantId,
  localPicture,
  peerPicture,
}: {
  participantId: string;
  localPicture?: string;
  peerPicture?: string;
}) {
  const { micStream, displayName, micOn, isLocal } =
    useParticipant(participantId);
  const audioRef = useRef<HTMLAudioElement>(null);
  const name = displayName || "Guest";
  const picture = isLocal ? localPicture : peerPicture;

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
          {picture ? <AvatarImage src={picture} alt={name} /> : null}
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
  const { socket } = useSocket();
  const { session } = useAuth();

  const { data: peer } = useQuery({
    queryKey: ["user", "by-phone", peerPhone ?? ""],
    queryFn: () => usersApi.getByPhone(peerPhone!),
    enabled: Boolean(peerPhone),
  });

  const participantIds = useMemo(() => {
    const ids = new Set<string>();
    if (localParticipant?.id) ids.add(localParticipant.id);
    for (const id of participants.keys()) ids.add(id);
    return [...ids];
  }, [participants, localParticipant]);

  const connected = participantIds.length > 1;

  const endCallRef = useRef<() => void>(() => {});
  useEffect(() => {
    endCallRef.current = () => {
      handleLeaveCall();
      onLeave();
    };
  });

  const wasConnectedRef = useRef(false);
  useEffect(() => {
    if (connected) {
      wasConnectedRef.current = true;
    } else if (wasConnectedRef.current) {
      endCallRef.current();
    }
  }, [connected]);

  useEffect(() => {
    if (!socket) return;
    const onDeclined = () => endCallRef.current();
    socket.on("call-declined", onDeclined);
    return () => {
      socket.off("call-declined", onDeclined);
    };
  }, [socket]);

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
    const peerName = peer?.name ?? "";
    return (
      <div className="flex h-dvh flex-col items-center justify-between p-6">
        <p className="pt-6 text-sm text-muted-foreground">Voice call</p>

        <div className="flex flex-col items-center gap-5 text-center">
          <Avatar className="size-28 border bg-card">
            {peer?.profilePicture ? (
              <AvatarImage src={peer.profilePicture} alt={peerName} />
            ) : null}
            <AvatarFallback className="text-2xl font-medium">
              {initials(peerName)}
            </AvatarFallback>
          </Avatar>
          {peerName ? <p className="text-lg font-medium">{peerName}</p> : null}
          <div className="flex flex-col items-center gap-2">
            <Loader2 className="size-6 animate-spin text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              {peerOnline ? "Ringing" : "Connecting"}
            </p>
            {peerOffline ? (
              <p className="text-sm text-muted-foreground">User is not online</p>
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
          <VoiceParticipant
            key={id}
            participantId={id}
            localPicture={session?.profilePicture}
            peerPicture={peer?.profilePicture}
          />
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
