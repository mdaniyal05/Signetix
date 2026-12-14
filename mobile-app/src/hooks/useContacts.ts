import { useCallback, useEffect, useState } from "react";

import { contactsApi } from "../api/contacts";
import type { Contact } from "../types/api";

export function useContacts(phoneNumber?: string) {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!phoneNumber) {
      setContacts([]);
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      const data = await contactsApi.listByPhone(phoneNumber);
      setContacts(data);
      setError(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load contacts");
    } finally {
      setIsLoading(false);
    }
  }, [phoneNumber]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { contacts, isLoading, error, reload };
}
