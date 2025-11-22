import { useState, useEffect } from "react";
import React from "react";

function App() {
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [image, setImage] = useState(null);
  const [refinedPrompt, setRefinedPrompt] = useState("");
  const [history, setHistory] = useState([]);
  const [fullscreenImage, setFullscreenImage] = useState(null);

  // Load history
  useEffect(() => {
    const saved = localStorage.getItem("imageHistory");
    if (saved) setHistory(JSON.parse(saved));
  }, []);

  // Save history
  useEffect(() => {
    localStorage.setItem("imageHistory", JSON.stringify(history));
  }, [history]);

  function downloadImage(base64Image, id) {
    const link = document.createElement("a");
    link.href = base64Image;
    link.download = `ai-image-${id}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  async function generateImage() {
    if (!prompt.trim()) return;

    setLoading(true);
    setImage(null);
    setRefinedPrompt("");

    try {
      const res = await fetch("http://localhost:5000/api/generate-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt }),
      });

      const data = await res.json();

      if (data.error) {
        alert("Error: " + data.error);
        setLoading(false);
        return;
      }

      setImage(data.image);
      setRefinedPrompt(data.refinedPrompt);

      const newEntry = {
        id: Date.now(),
        prompt,
        image: data.image,
        time: new Date().toLocaleString(),
      };

      setHistory([newEntry, ...history]);
    } catch (err) {
      console.error(err);
      alert("Something went wrong!");
    }

    setLoading(false);
  }

  return (
    
    <div className="p-8 max-w-3xl mx-auto border border-gray-300 mt-20 rounded-xl shadow-lg "> 
      <h1 className="text-3xl font-bold mb-6 text-blue-500">AI Image Generator</h1>

      {/* Prompt Input */}
      <textarea
        placeholder="Enter a prompt..."
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        className="w-full h-28 p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
      />

      {/* Button */}
      <button
        onClick={generateImage}
        disabled={loading}
        className={`mt-3 px-5 py-2 rounded-lg text-white 
        ${loading ? "bg-blue-400" : "bg-blue-500 hover:bg-blue-600"} 
        transition cursor-pointer`}
      >
        {loading ? "Generating..." : "Generate Image"}
      </button>

      {/* Refined Prompt */}
      {refinedPrompt && (
        <p className="mt-3 text-gray-800">
          <strong>Refined Prompt:</strong> {refinedPrompt}
        </p>
      )}

      {/* Main Image */}
      {image && (
        <img
          src={image}
          alt="Generated"
          onClick={() => setFullscreenImage(image)}
          className="mt-5 w-full rounded-xl shadow cursor-pointer"
        />
      )}

      {/* Gallery */}
      <h2 className="mt-10 text-2xl font-semibold">Image Gallery</h2>

      {history.length === 0 && (
        <p className="text-gray-500 mt-2">No images yet.</p>
      )}

      <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-5 mt-4">
        {history.map((item) => (
          <div
            key={item.id}
            className="bg-gray-100 p-4 rounded-xl text-center shadow-sm"
          >
            <img
              src={item.image}
              alt={item.prompt}
              onClick={() => setFullscreenImage(item.image)}
              className="w-full rounded-lg cursor-pointer"
            />

            <p className="text-xs mt-2">
              <strong>Prompt:</strong> {item.prompt}
            </p>

            <p className="text-[10px] text-gray-600 mb-2">{item.time}</p>

            <button
              onClick={() => downloadImage(item.image, item.id)}
              className="px-3 py-1 text-xs bg-blue-500 hover:bg-blue-700 text-white rounded-lg cursor-pointer"
            >
              Download
            </button>
          </div>
        ))}
      </div>

      {/* Fullscreen Viewer */}
      {fullscreenImage && (
        <div
          onClick={() => setFullscreenImage(null)}
          className="fixed inset-0 bg-black bg-opacity-80 flex items-center justify-center z-50 cursor-zoom-out"
        >
          <img
            src={fullscreenImage}
            alt="Fullscreen"
            className="max-w-[90%] max-h-[90%] rounded-xl shadow-2xl"
          />
        </div>
      )}
    </div>
    
  );
}

export default App;
