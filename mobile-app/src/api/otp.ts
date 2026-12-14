import { api } from "./client";

const enc = encodeURIComponent;

export const otpApi = {
  request: (phoneNumber: string) =>
    api.get<{ status: string; channel: string; to: string }>(
      `/resend/getOtp/${enc(phoneNumber)}`,
    ),

  verify: (phoneNumber: string, otpCode: string) =>
    api.post<{ valid: boolean; status: string }>("/resend/verifyOtp", {
      phoneNumber,
      otpCode,
    }),
};
