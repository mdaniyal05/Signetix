import {
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { MeetingProvider } from "@videosdk.live/react-sdk";

import { useAuth } from "@/auth/AuthContext";
import { CallView } from "@/components/call/CallView";
import { VoiceCallView } from "@/components/call/VoiceCallView";
import { VIDEOSDK_TOKEN, hasVideoSdkToken } from "@/config/env";

export function CallPage() {
  const { meetingId = "" } = useParams();
  const [params] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { session } = useAuth();

  const isVoiceCall = params.get("voice") === "1";
  const peerPhone = (location.state as { peerPhone?: string } | null)?.peerPhone;

  if (!hasVideoSdkToken() || !meetingId) {
    navigate("/", { replace: true });
    return null;
  }

  return (
    <MeetingProvider
      config={{
        meetingId,
        micEnabled: true,
        webcamEnabled: !isVoiceCall,
        name: session?.name ?? "Guest",
        debugMode: false,
      }}
      token={VIDEOSDK_TOKEN}
    >
      {isVoiceCall ? (
        <VoiceCallView
          meetingId={meetingId}
          peerPhone={peerPhone}
          onLeave={() => navigate("/")}
        />
      ) : (
        <CallView meetingId={meetingId} onLeave={() => navigate("/")} />
      )}
    </MeetingProvider>
  );
}
