import { useState, useRef, useEffect } from "react";

// Lazy feature detection — evaluated inside the hook so it runs after browser APIs are ready
function getSpeechAPI() {
  return (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition || null;
}

export function useVoiceInput() {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const recognitionRef = useRef<any>(null);
  // Compute once per hook instance (stable after mount)
  const isVoiceSupported = !!getSpeechAPI();

  useEffect(() => {
    return () => {
      // Cleanup on unmount
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch (e) {
          // ignore
        }
      }
    };
  }, []);

  const startListening = () => {
    const SpeechRecognitionAPI = getSpeechAPI();
    if (!SpeechRecognitionAPI) return;
    
    // reset previous transcript
    setTranscript("");
    
    try {
      const recognition = new SpeechRecognitionAPI();
      recognition.lang = "en-IN"; // Indian English for better local accent/number recognition
      recognition.continuous = false;
      recognition.interimResults = false;

      recognition.onstart = () => setIsListening(true);
      
      recognition.onresult = (event: any) => {
        const text = event.results[0][0].transcript;
        setTranscript(text);
      };
      
      recognition.onerror = (e: any) => {
        console.error("Speech recognition error", e.error);
        setIsListening(false);
      };
      
      recognition.onend = () => setIsListening(false);

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err) {
      console.error("Failed to start speech recognition", err);
      setIsListening(false);
    }
  };

  const stopListening = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {
        // ignore
      }
    }
  };

  return { isListening, transcript, startListening, stopListening, isVoiceSupported, setTranscript };
}
