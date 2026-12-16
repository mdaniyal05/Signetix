export interface PredictionMessage {
  type: "prediction";
  word: string;
  confidence: number;
  duration: number;
}

export interface StatusMessage {
  type: "status";
  signing: boolean;
}

export type ServerMessage = PredictionMessage | StatusMessage;

export interface TranscriptEntry {
  id: string;
  word: string;
  confidence: number;
  at: number;
}

export interface RemoteCaptionEntry extends TranscriptEntry {
  speakerId: string;
  speakerName: string;
}

export interface DisplayEntry extends TranscriptEntry {
  speaker: string;
}

export type ConnectionStatus =
  | "idle"
  | "connecting"
  | "open"
  | "closed"
  | "error";
