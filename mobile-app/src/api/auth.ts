import { api } from "./client";
import type { AuthResponse } from "../types/api";

export const authApi = {
  login: (identifier: string, password: string) =>
    api.post<AuthResponse>("/auth/users/login", { identifier, password }),

  signup: (name: string, phoneNumber: string, email: string, password: string) =>
    api.post<AuthResponse>("/auth/users/create", {
      name,
      phoneNumber,
      email,
      password,
    }),
};
