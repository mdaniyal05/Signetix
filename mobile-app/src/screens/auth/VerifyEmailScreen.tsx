import { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import { useAuth } from "../../auth/AuthContext";
import { otpApi } from "../../api/otp";
import { Button } from "../../components/ui/Button";
import { Card, CardDescription, CardTitle } from "../../components/ui/Card";
import { Logo } from "../../components/ui/Logo";
import { TextField } from "../../components/ui/TextField";
import { useTheme } from "../../theme/ThemeContext";
import type { AppStackParamList } from "../../navigation/types";

type Props = NativeStackScreenProps<AppStackParamList, "Verify">;

function maskEmail(email?: string): string {
  if (!email) return "your email";
  const [name, domain] = email.split("@");
  if (!domain) return email;
  return `${name[0]}${"*".repeat(Math.max(name.length - 1, 1))}@${domain}`;
}

export function VerifyEmailScreen({ navigation }: Props) {
  const { session, patchSession } = useAuth();
  const { colors } = useTheme();
  const phone = session?.phoneNumber ?? "";

  const [code, setCode] = useState("");
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const autoSent = useRef(false);

  const sendCode = useCallback(async () => {
    if (!phone) return;
    setSending(true);
    try {
      await otpApi.request(phone);
      Alert.alert("Code sent", `We emailed a code to ${maskEmail(session?.email)}.`);
    } catch (error) {
      Alert.alert(
        "Could not send code",
        error instanceof Error ? error.message : "Please try again.",
      );
    } finally {
      setSending(false);
    }
  }, [phone, session?.email]);

  useEffect(() => {
    if (autoSent.current || !phone) return;
    autoSent.current = true;
    sendCode();
  }, [phone, sendCode]);

  const handleVerify = async () => {
    if (code.trim().length < 6) return;
    setVerifying(true);
    try {
      await otpApi.verify(phone, code.trim());
      patchSession({ isVerified: true });
      navigation.replace("Home");
    } catch (error) {
      Alert.alert(
        "Invalid or expired code",
        error instanceof Error ? error.message : "Please try again.",
      );
    } finally {
      setVerifying(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          <Card style={styles.card}>
            <View style={styles.header}>
              <Logo style={styles.logo} />
              <CardTitle>Verify your email</CardTitle>
              <CardDescription>
                Enter the 6-digit code we sent to {maskEmail(session?.email)}
              </CardDescription>
            </View>

            <View style={styles.form}>
              <TextField
                label="Verification code"
                keyboardType="number-pad"
                maxLength={6}
                placeholder="123456"
                value={code}
                onChangeText={(value) => setCode(value.replace(/\D/g, ""))}
              />
              <Button
                label="Verify"
                onPress={handleVerify}
                disabled={code.trim().length < 6}
                loading={verifying}
              />
            </View>

            <View style={styles.actions}>
              <Text
                style={[
                  styles.resend,
                  { color: colors.foreground },
                  sending ? styles.resendDisabled : null,
                ]}
                onPress={sending ? undefined : sendCode}
              >
                {sending ? "Sending…" : "Resend code"}
              </Text>
              <Text
                style={[styles.skip, { color: colors.mutedForeground }]}
                onPress={() => navigation.replace("Home")}
              >
                Skip for now
              </Text>
            </View>
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 16,
  },
  card: {
    width: "100%",
    maxWidth: 448,
    alignSelf: "center",
  },
  header: {
    alignItems: "center",
  },
  logo: {
    marginBottom: 8,
  },
  form: {
    marginTop: 24,
    gap: 16,
  },
  actions: {
    marginTop: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  resend: {
    fontSize: 14,
    fontWeight: "500",
    textDecorationLine: "underline",
  },
  resendDisabled: {
    opacity: 0.5,
  },
  skip: {
    fontSize: 14,
  },
});
