export type AuthStackParamList = {
  Login: undefined;
  Signup: undefined;
};

export type AppStackParamList = {
  Home: undefined;
  Contacts: undefined;
  Call: { meetingId: string; isVoiceCall: boolean };
  Recognition: undefined;
  Verify: undefined;
};
