import { useMemo, useState } from "react";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/auth/AuthContext";
import { useSettings } from "@/hooks/useSettings";

import { RecognitionStatus } from "@/components/recognition/RecognitionStatus";
import { TranscriptPanel } from "@/components/recognition/TranscriptPanel";
import { useLocalWebcamStream } from "@/hooks/useLocalWebcamStream";
import { usePslRecognition } from "@/hooks/usePslRecognition";
import { useSignSpeech, speechSupported } from "@/hooks/useSignSpeech";
import { useSharedCaptions } from "@/hooks/useSharedCaptions";
import { useMeetingLifecycle } from "@/hooks/useMeetingLifecycle";
import { transcriptToSentence } from "@/lib/recognition-state";
import { signLabel } from "@/lib/psl-translations";
import type { DisplayEntry } from "@/types/recognition";
import { CallControls } from "./CallControls";
import { ParticipantGrid } from "./ParticipantGrid";
import type { TileCaption } from "./ParticipantTile";

interface CallViewProps {
  meetingId: string;
  onLeave: () => void;
}

/** Inner meeting UI; must be rendered inside a VideoSDK <MeetingProvider>. */
export function CallView({ meetingId, onLeave }: CallViewProps) {
  const [recognitionOn, setRecognitionOn] = useState(true);
  const [speechOn, setSpeechOn] = useState(true);

  const { session } = useAuth();
  const { data: settings } = useSettings(session?.phoneNumber);
  const language = settings?.pslTranslationLanguage ?? "English";

  const {
    joined,
    joinError,
    handleLeaveCall,
    toggleMic,
    toggleWebcam,
    participants,
    localParticipant,
    localMicOn,
    localWebcamOn,
  } = useMeetingLifecycle(meetingId, onLeave);

  const participantIds = useMemo(() => {
    const ids = new Set<string>();
    if (localParticipant?.id) ids.add(localParticipant.id);
    for (const id of participants.keys()) ids.add(id);
    return [...ids];
  }, [participants, localParticipant]);

  const localStream = useLocalWebcamStream();
  const recognition = usePslRecognition({
    stream: localStream,
    enabled: recognitionOn && localWebcamOn,
  });

  const shared = useSharedCaptions(recognition.latest, localParticipant?.id);

  const transcript = useMemo<DisplayEntry[]>(() => {
    const mine: DisplayEntry[] = recognition.transcript.map((entry) => ({
      ...entry,
      speaker: "You",
    }));
    const theirs: DisplayEntry[] = shared.remoteTranscript.map((entry) => ({
      ...entry,
      speaker: entry.speakerName,
    }));
    return [...mine, ...theirs].sort((a, b) => a.at - b.at).slice(-100);
  }, [recognition.transcript, shared.remoteTranscript]);
  const sentence = useMemo(() => transcriptToSentence(transcript), [transcript]);

  const captions = useMemo<Record<string, TileCaption>>(() => {
    const map: Record<string, TileCaption> = {};
    for (const [id, entry] of Object.entries(shared.remoteByParticipant)) {
      map[id] = { label: signLabel(entry.word, language), at: entry.at };
    }
    return map;
  }, [shared.remoteByParticipant, language]);

  useSignSpeech(shared.remoteLatest ?? null, speechOn, language);

  if (joinError) {
    return (
      <div className="mx-auto flex h-dvh max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="font-medium">Couldn't join the meeting</p>
        <p className="text-sm text-muted-foreground">{joinError}</p>
        <Button variant="outline" onClick={onLeave}>
          Go back
        </Button>
      </div>
    );
  }

  if (!joined) {
    return (
      <div className="flex h-dvh flex-col items-center justify-center gap-3 text-muted-foreground">
        <Loader2 className="size-8 animate-spin" />
        <p>Joining meeting</p>
      </div>
    );
  }

  return (
    <div className="flex h-dvh flex-col gap-3 p-3 sm:p-4">
      <div className="flex shrink-0 items-center justify-between">
        <div className="text-sm text-muted-foreground">
          Meeting <span className="font-mono text-foreground">{meetingId}</span>
        </div>
        <RecognitionStatus
          connection={recognition.connection}
          isSigning={recognition.isSigning}
        />
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[1fr_11rem] gap-3 lg:grid-cols-[1fr_320px] lg:grid-rows-1">
        <div className="min-h-0">
          <ParticipantGrid participantIds={participantIds} captions={captions} />
        </div>

        <div className="min-h-0">
          <TranscriptPanel
            transcript={transcript}
            sentence={sentence}
            language={language}
            onClear={() => {
              recognition.clearTranscript();
              shared.clearRemote();
            }}
          />
        </div>
      </div>

      <CallControls
        micOn={localMicOn}
        webcamOn={localWebcamOn}
        recognitionOn={recognitionOn}
        speechOn={speechOn}
        speechSupported={speechSupported()}
        onToggleMic={() => toggleMic()}
        onToggleWebcam={() => toggleWebcam()}
        onToggleRecognition={setRecognitionOn}
        onToggleSpeech={() => setSpeechOn((on) => !on)}
        onLeave={handleLeaveCall}
      />
    </div>
  );
}
