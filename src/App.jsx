import { useState, useEffect, useRef } from "react";
import React from "react";

function App() {
  // --- IMAGE GENERATION STATE ---
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [image, setImage] = useState(null);
  const [refinedPrompt, setRefinedPrompt] = useState(""); // ✅ Refined prompt state
  const [history, setHistory] = useState([]);

  // --- INDEPENDENT VOICE ANALYSIS STATE ---
  const [isRecording, setIsRecording] = useState(false);
  const [voiceResults, setVoiceResults] = useState({
    text: "",
    silenceTime: 0,
    totalDuration: 0,
    isAnalyzed: false
  });
  
  const mediaRecorder = useRef(null);
  const audioChunks = useRef([]);

  // Load history on mount
  useEffect(() => {
    const saved = localStorage.getItem("imageHistory");
    if (saved) setHistory(JSON.parse(saved));
  }, []);

  // Save history on change
  useEffect(() => {
    localStorage.setItem("imageHistory", JSON.stringify(history));
  }, [history]);

  // --- DOWNLOAD LOGIC ---
  const downloadImage = (base64Data, filename = "ai-generated-image.png") => {
    const link = document.createElement("a");
    link.href = base64Data;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // --- INDEPENDENT VOICE RECORDING LOGIC ---
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorder.current = new MediaRecorder(stream);
      audioChunks.current = [];

      mediaRecorder.current.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunks.current.push(e.data);
      };

      mediaRecorder.current.onstop = async () => {
        const audioBlob = new Blob(audioChunks.current, { type: "audio/wav" });
        await analyzeVoice(audioBlob);
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.current.start();
      setIsRecording(true);
      setVoiceResults(prev => ({ ...prev, isAnalyzed: false }));
    } catch (err) {
      console.error(err);
      alert("Microphone access denied.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorder.current && mediaRecorder.current.state !== "inactive") {
      mediaRecorder.current.stop();
      setIsRecording(false);
    }
  };

  const analyzeVoice = async (blob) => {
    setLoading(true);
    const formData = new FormData();
    formData.append("audio", blob, "recording.wav");

    try {
      const res = await fetch("http://localhost:5000/api/transcribe", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || "Transcription failed");
      }

      const data = await res.json();
      setVoiceResults({
        text: data.text,
        silenceTime: data.silenceTime,
        totalDuration: data.totalDuration,
        isAnalyzed: true
      });
    } catch (err) {
      console.error("Voice analysis error:", err.message);
    } finally {
      setLoading(false);
    }
  };

  // --- IMAGE GENERATION LOGIC ---
  async function generateImage() {
    if (!prompt.trim()) return;
    setLoading(true);
    setImage(null);
    setRefinedPrompt(""); // Clear previous refinement

    try {
      const res = await fetch("http://localhost:5000/api/generate-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt }),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);

      setImage(data.image);
      setRefinedPrompt(data.refinedPrompt); // ✅ CAPTURE OLLAMA REFINEMENT

      const newEntry = {
        id: Date.now(),
        prompt,
        refinedPrompt: data.refinedPrompt,
        image: data.image,
        time: new Date().toLocaleString(),
      };
      setHistory([newEntry, ...history]);
    } catch (err) {
      console.error(err);
      alert("Error generating image.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="p-8 max-w-4xl mx-auto border border-gray-200 mt-10 rounded-2xl shadow-2xl bg-white">
      <h1 className="text-4xl font-black mb-1 text-blue-600">AI Project Hub</h1>
      <p className="text-gray-400 mb-8">Audio Analysis & Image Generation Tools</p>

      {/* 📊 VOICE ANALYSIS DASHBOARD */}
      <div className="mb-10 p-6 bg-slate-900 text-white rounded-2xl shadow-xl border border-slate-700">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-bold flex items-center gap-2">
            <span className="text-blue-400">🎙️</span> Silence Analyzer
          </h2>
          <button
            onClick={isRecording ? stopRecording : startRecording}
            className={`px-6 py-2 rounded-full font-bold transition-all shadow-lg ${
              isRecording ? "bg-red-500 animate-pulse hover:bg-red-600" : "bg-blue-600 hover:bg-blue-700"
            }`}
          >
            {isRecording ? "Stop & Analyze" : "Record Voice Sample"}
          </button>
        </div>

        {voiceResults.isAnalyzed ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 animate-in fade-in duration-500">
            <div className="p-4 bg-slate-800 rounded-xl border border-slate-700">
              <p className="text-slate-400 text-xs uppercase font-black mb-1">Total Silence</p>
              <p className="text-3xl font-mono text-orange-400">{voiceResults.silenceTime}s</p>
            </div>
            <div className="p-4 bg-slate-800 rounded-xl border border-slate-700">
              <p className="text-slate-400 text-xs uppercase font-black mb-1">Total Duration</p>
              <p className="text-3xl font-mono text-green-400">{voiceResults.totalDuration}s</p>
            </div>
            <div className="p-4 bg-slate-800 rounded-xl border border-slate-700 md:col-span-1">
              <p className="text-slate-400 text-xs uppercase font-black mb-1">Transcription</p>
              <p className="text-sm italic text-slate-300">"{voiceResults.text}"</p>
            </div>
          </div>
        ) : (
          !isRecording && <p className="text-slate-500 text-center py-4 italic text-sm">No analysis performed yet.</p>
        )}
      </div>

      <hr className="mb-10 border-gray-100" />

      {/* 🎨 IMAGE GENERATION SECTION */}
      <h2 className="text-2xl font-bold mb-4 text-blue-600">AI Image Generator</h2>
      <textarea
        placeholder="Type your image description here..."
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        className="w-full h-32 p-4 border border-gray-200 rounded-xl focus:ring-4 focus:ring-blue-100 outline-none text-lg transition-all"
      />

      <button
        onClick={generateImage}
        disabled={loading || !prompt}
        className={`w-full mt-4 py-4 rounded-xl text-white font-bold text-lg shadow-lg transition-all
        ${loading || !prompt ? "bg-gray-300 cursor-not-allowed" : "bg-blue-600 hover:bg-blue-700 active:scale-95"}`}
      >
        {loading ? " Processing..." : " Generate Image"}
      </button>

      {/* ✨ REFINED PROMPT DISPLAY & PREVIEW */}
      {image && (
        <div className="mt-8 animate-in fade-in duration-700">
          {/* ✅ Ollama Refined Prompt Display */}
          <div className="mb-4 p-4 bg-blue-50 border border-blue-100 rounded-xl">
            <h3 className="text-sm font-bold text-blue-800 uppercase mb-1 flex items-center gap-2">
               🪄 Ollama Refined Prompt
            </h3>
            <p className="text-gray-700 italic text-sm leading-relaxed">
              "{refinedPrompt}"
            </p>
          </div>

          {/* Image Preview with Download */}
          <div className="relative group rounded-2xl overflow-hidden shadow-2xl border border-gray-100">
            <img src={image} className="w-full h-auto" alt="Generated AI" />
            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
              <button
                onClick={() => downloadImage(image, `ai-gen-${Date.now()}.png`)}
                className="bg-white text-blue-600 px-6 py-2 rounded-full font-bold shadow-lg hover:bg-blue-50 transition-colors"
              >
                 Download Image
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;