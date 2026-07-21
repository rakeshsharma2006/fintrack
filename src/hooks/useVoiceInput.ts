import { useEffect, useRef, useState } from "react";
import { useToast } from "../components/ui/ToastProvider";

function getSpeechAPI() {
  return (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition || null;
}

function getSpeechErrorMessage(error?: string) {
  switch (error) {
    case "not-allowed":
    case "service-not-allowed":
      return "Microphone permission was denied. Allow mic access in browser settings.";
    case "audio-capture":
      return "No microphone was detected. Check your mic connection and OS input device.";
    case "network":
      return "Speech recognition failed due to a network error. Try again.";
    case "no-speech":
      return "No speech detected. Speak clearly and try again.";
    case "aborted":
      return "Voice input was interrupted. Try again.";
    default:
      return "Voice input could not start. Check microphone access and try again.";
  }
}

export function useVoiceInput() {
  const { toast } = useToast();
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const recognitionRef = useRef<any>(null);
  const isVoiceSupported = typeof window !== "undefined" && !!getSpeechAPI();

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch (error) {
          console.warn("Failed to stop speech recognition during cleanup", error);
        }
      }
    };
  }, []);

  const startListening = async () => {
    const SpeechRecognitionAPI = getSpeechAPI();

    if (!SpeechRecognitionAPI) {
      toast("Voice input requires Chrome or Edge browser", "warning");
      return;
    }

    if (!window.isSecureContext) {
      console.error("Speech recognition blocked: insecure context", {
        href: window.location.href,
      });
      toast("Voice input needs HTTPS or localhost. This page is not in a secure context.", "warning");
      return;
    }

    if (isListening || recognitionRef.current) {
      console.warn("Speech recognition start ignored: already active");
      return;
    }

    setTranscript("");

    if ("permissions" in navigator && typeof navigator.permissions.query === "function") {
      try {
        const status = await navigator.permissions.query({
          name: "microphone" as PermissionName,
        });
        console.log("Speech recognition permission state", status.state);
        if (status.state === "denied") {
          toast("Microphone access is blocked. Allow mic access in browser settings.", "warning");
          return;
        }
      } catch (error) {
        console.warn("Unable to query microphone permission", error);
      }
    }

    try {
      const recognition = new SpeechRecognitionAPI();
      recognition.lang = "en-IN";
      recognition.continuous = false;
      recognition.interimResults = false;

      recognition.onstart = () => {
        console.log("Speech recognition started");
        setIsListening(true);
      };

      recognition.onresult = (event: any) => {
        const text = event.results?.[0]?.[0]?.transcript ?? "";
        console.log("Speech recognition result", text);
        setTranscript(text);
      };

      recognition.onerror = (event: any) => {
        console.error("Speech recognition error", event.error, event);
        toast(getSpeechErrorMessage(event.error), "warning");
        setIsListening(false);
        recognitionRef.current = null;
      };

      recognition.onend = () => {
        console.log("Speech recognition ended");
        setIsListening(false);
        recognitionRef.current = null;
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (error: any) {
      console.error("Failed to start speech recognition", error);
      const message =
        error?.message?.toLowerCase().includes("start") || error?.message?.toLowerCase().includes("already")
          ? "Voice input is already running. Please wait a moment and try again."
          : "Voice input could not start. Check microphone access and try again.";
      toast(message, "warning");
      setIsListening(false);
      recognitionRef.current = null;
    }
  };

  const stopListening = () => {
    if (recognitionRef.current) {
      try {
        console.log("Speech recognition stopped manually");
        recognitionRef.current.stop();
      } catch (error) {
        console.warn("Failed to stop speech recognition", error);
      }
    }
  };

  return { isListening, transcript, startListening, stopListening, isVoiceSupported, setTranscript };
}
