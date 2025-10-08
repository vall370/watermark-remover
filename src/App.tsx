import { useState, useRef, useEffect } from 'react';
import axios from 'axios';
import './App.css';

interface Rectangle {
  x: number;
  y: number;
  width: number;
  height: number;
}

function App() {
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState<string>('');
  const [rectangle, setRectangle] = useState<Rectangle | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [startPoint, setStartPoint] = useState<{ x: number; y: number } | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState<string>('');
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (videoFile) {
      const url = URL.createObjectURL(videoFile);
      setVideoUrl(url);
      setRectangle(null);
      
      return () => URL.revokeObjectURL(url);
    }
  }, [videoFile]);

  useEffect(() => {
    drawCanvas();
  }, [rectangle, videoUrl]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setVideoFile(e.target.files[0]);
    }
  };

  const getCanvasCoordinates = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return null;

    const rect = canvas.getBoundingClientRect();
    const scaleX = video.videoWidth / rect.width;
    const scaleY = video.videoHeight / rect.height;

    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const coords = getCanvasCoordinates(e);
    if (coords) {
      setIsDrawing(true);
      setStartPoint(coords);
      setRectangle(null);
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing || !startPoint) return;

    const coords = getCanvasCoordinates(e);
    if (coords) {
      setRectangle({
        x: Math.min(startPoint.x, coords.x),
        y: Math.min(startPoint.y, coords.y),
        width: Math.abs(coords.x - startPoint.x),
        height: Math.abs(coords.y - startPoint.y),
      });
    }
  };

  const handleMouseUp = () => {
    setIsDrawing(false);
  };

  const drawCanvas = () => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (rectangle) {
      ctx.strokeStyle = '#ff0000';
      ctx.lineWidth = 3;
      ctx.strokeRect(rectangle.x, rectangle.y, rectangle.width, rectangle.height);
      
      ctx.fillStyle = 'rgba(255, 0, 0, 0.2)';
      ctx.fillRect(rectangle.x, rectangle.y, rectangle.width, rectangle.height);
    }
  };

  const handleSubmit = async () => {
    if (!videoFile || !rectangle) {
      alert('Please upload a video and draw a rectangle on the watermark');
      return;
    }

    setIsProcessing(true);
    setProgress('Uploading video...');

    const formData = new FormData();
    formData.append('video', videoFile);
    formData.append('x', Math.round(rectangle.x).toString());
    formData.append('y', Math.round(rectangle.y).toString());
    formData.append('width', Math.round(rectangle.width).toString());
    formData.append('height', Math.round(rectangle.height).toString());

    try {
      setProgress('Processing video...');
      const response = await axios.post('http://localhost:5000/api/remove-watermark', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        responseType: 'blob',
        onUploadProgress: (progressEvent) => {
          const percentCompleted = Math.round((progressEvent.loaded * 100) / (progressEvent.total || 100));
          setProgress(`Uploading: ${percentCompleted}%`);
        },
      });

      setProgress('Download ready!');
      
      // Create download link
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'processed_video.mp4');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);

      setProgress('Complete!');
    } catch (error) {
      console.error('Error:', error);
      alert('Error processing video. Please try again.');
      setProgress('');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="app">
      <h1>Watermark Remover</h1>
      
      <div className="upload-section">
        <input
          type="file"
          accept="video/mp4,video/x-m4v,video/*"
          onChange={handleFileChange}
          disabled={isProcessing}
        />
      </div>

      {videoUrl && (
        <div className="video-section">
          <h2>Draw a rectangle around the watermark</h2>
          <div className="video-container" ref={containerRef}>
            <video
              ref={videoRef}
              src={videoUrl}
              controls
              onLoadedMetadata={() => drawCanvas()}
            />
            <canvas
              ref={canvasRef}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseUp}
              style={{ cursor: isDrawing ? 'crosshair' : 'pointer' }}
            />
          </div>

          {rectangle && (
            <div className="coordinates">
              <p>Selected area: x={Math.round(rectangle.x)}, y={Math.round(rectangle.y)}, 
                 width={Math.round(rectangle.width)}, height={Math.round(rectangle.height)}</p>
            </div>
          )}

          <button
            className="submit-button"
            onClick={handleSubmit}
            disabled={!rectangle || isProcessing}
          >
            {isProcessing ? 'Processing...' : 'Remove Watermark'}
          </button>

          {progress && <p className="progress">{progress}</p>}
        </div>
      )}
    </div>
  );
}

export default App;