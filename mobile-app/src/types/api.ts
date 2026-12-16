export interface User {
  _id: string;
  name: string;
  phoneNumber: string;
  email?: string;
  profilePicture?: string;
  profileStatus?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface UserAuthenticationRecord {
  _id: string;
  userId: string;
  isVerified: boolean;
  refreshToken?: string;
}

export interface AuthResponse extends User {
  accessToken: string;
  userAuthenticationRecord: UserAuthenticationRecord;
}

export interface AuthSession {
  userId: string;
  name: string;
  phoneNumber: string;
  email?: string;
  accessToken: string;
  refreshToken: string;
  profilePicture?: string;
  profileStatus?: string;
  isVerified?: boolean;
}

export interface UserRef {
  _id: string;
  name: string;
  phoneNumber: string;
  profilePicture?: string;
}

export interface Contact {
  _id: string;
  userId: string;
  contactUserId: UserRef;
  status: boolean;
  createdAt?: string;
}

export type PslLanguage = "English" | "Urdu";
