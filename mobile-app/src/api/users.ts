import { api } from "./client";
import type { User } from "../types/api";

const enc = encodeURIComponent;

export const usersApi = {
  getByPhone: (phoneNumber: string) =>
    api.get<User>(`/users/phone/${enc(phoneNumber)}`),
};
