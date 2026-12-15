import { Fragment, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Phone, Video } from "lucide-react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import { ApiError } from "../api/client";
import { contactsApi } from "../api/contacts";
import { usersApi } from "../api/users";
import { useAuth } from "../auth/AuthContext";
import { Avatar } from "../components/ui/Avatar";
import { Button } from "../components/ui/Button";
import { TextField } from "../components/ui/TextField";
import { useContacts } from "../hooks/useContacts";
import { useCallSignaling } from "../realtime/CallSignalingContext";
import { usePresence } from "../realtime/PresenceContext";
import { useTheme } from "../theme/ThemeContext";
import { radius } from "../theme/tokens";
import type { AppStackParamList } from "../navigation/types";
import type { Contact } from "../types/api";

type Props = NativeStackScreenProps<AppStackParamList, "Contacts">;

export function ContactsScreen({ navigation }: Props) {
  const { session } = useAuth();
  const ownPhone = session?.phoneNumber;
  const { colors } = useTheme();
  const { contacts, isLoading, error, reload } = useContacts(ownPhone);
  const { isOnline } = usePresence();
  const { startCall } = useCallSignaling();

  const [addOpen, setAddOpen] = useState(false);
  const [phoneInput, setPhoneInput] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const existingPhones = useMemo(
    () => contacts.map((contact) => contact.contactUserId.phoneNumber),
    [contacts],
  );

  const handleAdd = async () => {
    const target = phoneInput.trim();
    if (!target || !ownPhone) return;
    if (target === ownPhone) {
      Alert.alert("Can't add yourself", "Enter another Signetix user's number.");
      return;
    }
    if (existingPhones.includes(target)) {
      Alert.alert("Already added", "This contact is already in your list.");
      return;
    }
    setSubmitting(true);
    try {
      await usersApi.getByPhone(target);
      await contactsApi.setContacts(ownPhone, [...existingPhones, target]);
      setPhoneInput("");
      setAddOpen(false);
      reload();
    } catch (caught) {
      const message =
        caught instanceof ApiError
          ? "No Signetix user has that phone number"
          : caught instanceof Error
            ? caught.message
            : "Could not add contact";
      Alert.alert("Could not add contact", message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemove = (contact: Contact) => {
    if (!session) return;
    contactsApi
      .remove(session.userId, contact.contactUserId._id)
      .then(() => reload())
      .catch((caught) =>
        Alert.alert(
          "Could not remove contact",
          caught instanceof Error ? caught.message : "Please try again.",
        ),
      );
  };

  const confirmRemove = (contact: Contact) =>
    Alert.alert(contact.contactUserId.name, contact.contactUserId.phoneNumber, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove contact",
        style: "destructive",
        onPress: () => handleRemove(contact),
      },
    ]);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <View style={styles.navRow}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={12}>
          <Text style={[styles.back, { color: colors.foreground }]}>‹</Text>
        </Pressable>
        <Button label="Add" onPress={() => setAddOpen(true)} />
      </View>

      <View style={styles.titleBlock}>
        <Text style={[styles.title, { color: colors.foreground }]}>Contacts</Text>
        <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
          People you can call and message
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {isLoading ? (
          <ActivityIndicator style={styles.loader} color={colors.primary} />
        ) : error ? (
          <Text style={[styles.message, { color: colors.mutedForeground }]}>
            {error}
          </Text>
        ) : contacts.length === 0 ? (
          <View style={[styles.empty, { borderColor: colors.border }]}>
            <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
              No contacts yet
            </Text>
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
              Add a contact by their phone number to get started.
            </Text>
          </View>
        ) : (
          <View
            style={[
              styles.listCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            {contacts.map((contact, index) => (
              <Fragment key={contact._id}>
                {index > 0 ? (
                  <View
                    style={[styles.divider, { backgroundColor: colors.border }]}
                  />
                ) : null}
                <View style={styles.row}>
                  <View>
                    <Avatar
                      name={contact.contactUserId.name}
                      src={contact.contactUserId.profilePicture}
                    />
                    {isOnline(contact.contactUserId.phoneNumber) ? (
                      <View
                        style={[styles.onlineDot, { borderColor: colors.card }]}
                      />
                    ) : null}
                  </View>
                  <View style={styles.rowMain}>
                    <Text
                      style={[styles.rowName, { color: colors.cardForeground }]}
                      numberOfLines={1}
                    >
                      {contact.contactUserId.name}
                    </Text>
                    <Text
                      style={[styles.rowPhone, { color: colors.mutedForeground }]}
                      numberOfLines={1}
                    >
                      {contact.contactUserId.phoneNumber}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() =>
                      startCall([contact.contactUserId.phoneNumber], true)
                    }
                    hitSlop={8}
                    style={styles.callBtn}
                    accessibilityRole="button"
                    accessibilityLabel="Voice call"
                  >
                    <Phone size={20} color={colors.primary} />
                  </Pressable>
                  <Pressable
                    onPress={() =>
                      startCall([contact.contactUserId.phoneNumber], false)
                    }
                    hitSlop={8}
                    style={styles.callBtn}
                    accessibilityRole="button"
                    accessibilityLabel="Video call"
                  >
                    <Video size={20} color={colors.primary} />
                  </Pressable>
                  <Pressable
                    onPress={() => confirmRemove(contact)}
                    hitSlop={8}
                    style={styles.moreBtn}
                  >
                    <Text style={[styles.more, { color: colors.mutedForeground }]}>
                      ⋮
                    </Text>
                  </Pressable>
                </View>
              </Fragment>
            ))}
          </View>
        )}
      </ScrollView>

      <Modal
        visible={addOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setAddOpen(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.cardForeground }]}>
                Add a contact
              </Text>
              <Text style={[styles.modalDesc, { color: colors.mutedForeground }]}>
                Enter the phone number of an existing Signetix user.
              </Text>
            </View>
            <TextField
              label="Phone number"
              placeholder="+1234567890"
              keyboardType="phone-pad"
              autoFocus
              value={phoneInput}
              onChangeText={setPhoneInput}
            />
            <View style={styles.modalActions}>
              <Pressable
                onPress={() => setAddOpen(false)}
                hitSlop={8}
                style={styles.cancelBtn}
              >
                <Text style={[styles.cancel, { color: colors.mutedForeground }]}>
                  Cancel
                </Text>
              </Pressable>
              <Button
                label="Add"
                onPress={handleAdd}
                loading={submitting}
                disabled={!phoneInput.trim()}
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  navRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 8,
  },
  back: {
    width: 32,
    fontSize: 32,
    lineHeight: 34,
  },
  titleBlock: {
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  title: {
    fontSize: 24,
    fontWeight: "600",
    letterSpacing: -0.4,
  },
  subtitle: {
    marginTop: 2,
    fontSize: 14,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 24,
    flexGrow: 1,
  },
  loader: {
    marginTop: 32,
  },
  message: {
    marginTop: 24,
    textAlign: "center",
    fontSize: 14,
  },
  empty: {
    marginTop: 8,
    borderWidth: 1,
    borderStyle: "dashed",
    borderRadius: radius.xl,
    padding: 32,
    alignItems: "center",
    gap: 6,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: "600",
  },
  emptyText: {
    fontSize: 14,
    textAlign: "center",
  },
  listCard: {
    borderWidth: 1,
    borderRadius: radius.xl,
    overflow: "hidden",
  },
  divider: {
    height: 1,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
  },
  onlineDot: {
    position: "absolute",
    bottom: 0,
    right: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    backgroundColor: "#22c55e",
  },
  rowMain: {
    flex: 1,
    minWidth: 0,
  },
  rowName: {
    fontSize: 16,
    fontWeight: "500",
  },
  rowPhone: {
    marginTop: 2,
    fontSize: 14,
  },
  moreBtn: {
    paddingHorizontal: 4,
  },
  callBtn: {
    paddingHorizontal: 4,
  },
  more: {
    fontSize: 22,
    fontWeight: "600",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    padding: 16,
  },
  modalCard: {
    width: "100%",
    maxWidth: 400,
    alignSelf: "center",
    borderWidth: 1,
    borderRadius: radius.xl,
    padding: 24,
    gap: 16,
  },
  modalHeader: {
    gap: 6,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "600",
  },
  modalDesc: {
    fontSize: 14,
  },
  modalActions: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 16,
  },
  cancelBtn: {
    paddingHorizontal: 8,
    paddingVertical: 10,
  },
  cancel: {
    fontSize: 15,
    fontWeight: "500",
  },
});
