import asyncio
import json
import logging
import os
from typing import Dict, List, Optional
import numpy as np
import aubio
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import uvicorn
import base64
import time

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Configuration models
class AudioConfig(BaseModel):
    f0_min: int = 80
    f0_max: int = 400
    update_interval: int = 100
    plot_duration: float = 5.0
    rms_threshold_db: float = -60.0
    jitter_ymax: float = 3.0
    jitter_window_size: int = 20
    sample_rate: int = 11025  # Match original
    block_size: int = 128     # Match original
    aubio_buffer: int = 256   # Aubio buffer size
    aubio_hop: int = 128      # Aubio hop size

class JitterData(BaseModel):
    timestamp: float
    jitter_percentage: float
    pitch_hz: float
    rms_db: float
    is_voice_detected: bool

class ConnectionManager:
    def __init__(self):
        self.active_connections: List[WebSocket] = []
        self.client_configs: Dict[WebSocket, AudioConfig] = {}
        self.client_data: Dict[WebSocket, Dict] = {}
        self.audio_buffers: Dict[WebSocket, np.ndarray] = {}  # Buffer for accumulating audio

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)
        # Initialize client data
        self.client_configs[websocket] = AudioConfig()
        self.client_data[websocket] = {
            'f0_values': [],
            'time_values': [],
            'jitter_values': [],
            'pitch_detector': None,
            'start_time': time.time(),
            'sample_count': 0
        }
        self.audio_buffers[websocket] = np.array([], dtype=np.float32)
        logger.info(f"Client connected. Total connections: {len(self.active_connections)}")

    def disconnect(self, websocket: WebSocket):
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)
        if websocket in self.client_configs:
            del self.client_configs[websocket]
        if websocket in self.client_data:
            del self.client_data[websocket]
        if websocket in self.audio_buffers:
            del self.audio_buffers[websocket]
        logger.info(f"Client disconnected. Total connections: {len(self.active_connections)}")

    async def send_personal_message(self, message: str, websocket: WebSocket):
        await websocket.send_text(message)

    def initialize_pitch_detector(self, websocket: WebSocket):
        """Initialize aubio pitch detector for a client - matching original rt_jitter.py"""
        config = self.client_configs[websocket]
        # Use same parameters as original: aubio.pitch("default", 256, 128, 11025)
        pitch_detector = aubio.pitch("default", config.aubio_buffer, config.aubio_hop, config.sample_rate)
        pitch_detector.set_unit("Hz")
        pitch_detector.set_silence(-40)  # Match original
        self.client_data[websocket]['pitch_detector'] = pitch_detector
        self.client_data[websocket]['sample_count'] = 0

app = FastAPI(title="Audio Enigma API", description="Real-time voice jitter analysis API", version="1.0.0")

# Enable CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

manager = ConnectionManager()

def compute_relative_jitter(f0_list: List[float]) -> float:
    """Calculate relative jitter from F0 values"""
    periods = [1.0 / f for f in f0_list if f > 0]
    if len(periods) < 3:
        return 0.0
    
    diffs = [abs(periods[i] - periods[i+1]) for i in range(len(periods)-1)]
    avg_diff = sum(diffs) / len(diffs)
    avg_period = sum(periods) / len(periods)
    return (avg_diff / avg_period) * 100

def process_audio_chunk(audio_data: np.ndarray, websocket: WebSocket) -> Optional[JitterData]:
    """Process audio chunks exactly like original rt_jitter.py - accumulate to proper block size"""
    config = manager.client_configs[websocket]
    data = manager.client_data[websocket]
    
    if data['pitch_detector'] is None:
        manager.initialize_pitch_detector(websocket)
    
    pitch_detector = data['pitch_detector']
    
    # Convert to float32 and ensure mono
    if len(audio_data.shape) > 1:
        samples = np.mean(audio_data, axis=1).astype(np.float32)
    else:
        samples = audio_data.astype(np.float32)
    
    # Accumulate audio data in buffer
    buffer = manager.audio_buffers[websocket]
    buffer = np.concatenate([buffer, samples])
    manager.audio_buffers[websocket] = buffer
    
    # Process only when we have enough samples (like original blocksize=128)
    target_block_size = config.aubio_hop  # 128 samples
    
    if len(buffer) < target_block_size:
        return None  # Not enough data yet
    
    # Extract exactly the block size we need (like original)
    samples_to_process = buffer[:target_block_size]
    manager.audio_buffers[websocket] = buffer[target_block_size:]  # Keep remainder
    
    # Now process exactly like the original rt_jitter.py
    # Calculate RMS and convert to dB (same as original)
    rms = np.sqrt(np.mean(samples_to_process ** 2))
    rms_db = 20 * np.log10(rms + 1e-12)
    
    # Detect pitch if above threshold (same logic as original)
    pitch = 0.0
    is_voice_detected = False
    if rms_db > config.rms_threshold_db:
        try:
            detected_pitch = pitch_detector(samples_to_process)[0]
            if config.f0_min < detected_pitch < config.f0_max:
                pitch = detected_pitch
                is_voice_detected = True
        except Exception as e:
            logger.warning(f"Pitch detection error: {e}")
            pitch = 0.0
    
    # Update data arrays (exactly like original)
    data['f0_values'].append(pitch)
    data['sample_count'] += 1
    
    # Calculate time exactly like original: len(f0_values) * 128 / 11025
    current_time = len(data['f0_values']) * config.aubio_hop / config.sample_rate
    data['time_values'].append(current_time)
    
    # Calculate jitter using sliding window (same as original)
    window_f0 = data['f0_values'][-config.jitter_window_size:]
    jitter_percentage = compute_relative_jitter(window_f0)
    data['jitter_values'].append(jitter_percentage)
    
    # Debug logging
    if len(data['f0_values']) % 10 == 0:  # Log every 10th sample
        logger.info(f"Processed {len(data['f0_values'])} samples. Pitch: {pitch:.1f}Hz, Jitter: {jitter_percentage:.3f}%, RMS: {rms_db:.1f}dB")
    
    # Keep arrays manageable (last 1000 points)
    max_points = 1000
    if len(data['f0_values']) > max_points:
        data['f0_values'] = data['f0_values'][-max_points:]
        data['time_values'] = data['time_values'][-max_points:]
        data['jitter_values'] = data['jitter_values'][-max_points:]
    
    return JitterData(
        timestamp=current_time,
        jitter_percentage=jitter_percentage,
        pitch_hz=pitch,
        rms_db=rms_db,
        is_voice_detected=is_voice_detected
    )

@app.get("/")
async def root():
    return {"message": "Audio Enigma API Server", "status": "running"}

@app.get("/health")
async def health_check():
    return {"status": "healthy", "active_connections": len(manager.active_connections)}

@app.post("/config")
async def update_config(config: AudioConfig):
    """Update default configuration"""
    # Save config to file
    config_path = os.path.join(os.path.dirname(__file__), "../jitter_config.json")
    with open(config_path, "w") as f:
        json.dump(config.dict(), f, indent=2)
    return {"message": "Configuration updated", "config": config}

@app.get("/config")
async def get_config() -> AudioConfig:
    """Get current configuration"""
    config_path = os.path.join(os.path.dirname(__file__), "../jitter_config.json")
    if os.path.exists(config_path):
        with open(config_path, "r") as f:
            config_data = json.load(f)
        return AudioConfig(**config_data)
    return AudioConfig()

@app.websocket("/ws/audio")
async def websocket_endpoint(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        while True:
            # Receive audio data from client
            data = await websocket.receive_text()
            message = json.loads(data)
            
            if message["type"] == "config":
                # Update client configuration
                config_data = message["data"]
                manager.client_configs[websocket] = AudioConfig(**config_data)
                await manager.send_personal_message(
                    json.dumps({"type": "config_updated", "status": "success"}), 
                    websocket
                )
                
            elif message["type"] == "audio":
                try:
                    # Decode base64 audio data
                    audio_base64 = message["data"]
                    audio_bytes = base64.b64decode(audio_base64)
                    
                    # Convert to numpy array (assuming float32 PCM)
                    audio_data = np.frombuffer(audio_bytes, dtype=np.float32)
                    
                    # Process audio and get jitter data
                    jitter_data = process_audio_chunk(audio_data, websocket)
                    
                    # Only send result if we have processed a complete block
                    if jitter_data is not None:
                        response = {
                            "type": "jitter_data",
                            "data": jitter_data.dict()
                        }
                        await manager.send_personal_message(json.dumps(response), websocket)
                    
                except Exception as e:
                    logger.error(f"Error processing audio: {e}")
                    await manager.send_personal_message(
                        json.dumps({"type": "error", "message": str(e)}), 
                        websocket
                    )
                    
            elif message["type"] == "reset":
                # Reset client data
                manager.client_data[websocket] = {
                    'f0_values': [],
                    'time_values': [],
                    'jitter_values': [],
                    'pitch_detector': None,
                    'start_time': time.time(),
                    'sample_count': 0
                }
                manager.audio_buffers[websocket] = np.array([], dtype=np.float32)
                await manager.send_personal_message(
                    json.dumps({"type": "reset_complete", "status": "success"}), 
                    websocket
                )
                
    except WebSocketDisconnect:
        manager.disconnect(websocket)
    except Exception as e:
        logger.error(f"WebSocket error: {e}")
        manager.disconnect(websocket)

if __name__ == "__main__":
    uvicorn.run(
        "api_server:app", 
        host="127.0.0.1", 
        port=4001, 
        reload=True,
        log_level="info"
    )
