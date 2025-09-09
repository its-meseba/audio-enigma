#!/usr/bin/env python3
"""
Test script for Audio Enigma API
This script tests the jitter calculation with synthetic audio data
"""

import asyncio
import websockets
import json
import numpy as np
import base64
import time

def generate_test_audio(frequency=150, sample_rate=11025, duration=0.1, noise_level=0.1):
    """Generate synthetic audio with known pitch for testing"""
    samples = int(sample_rate * duration)
    t = np.linspace(0, duration, samples)
    
    # Generate sine wave with some noise and slight frequency variation
    frequency_variation = frequency + 5 * np.sin(2 * np.pi * 0.5 * t)  # Small jitter
    audio = np.sin(2 * np.pi * frequency_variation * t)
    
    # Add some noise
    noise = np.random.normal(0, noise_level, samples)
    audio = audio + noise
    
    return audio.astype(np.float32)

async def test_websocket():
    uri = "ws://localhost:4001/ws/audio"
    
    try:
        async with websockets.connect(uri) as websocket:
            print("✅ Connected to WebSocket")
            
            # Send configuration
            config = {
                "type": "config",
                "data": {
                    "f0_min": 80,
                    "f0_max": 400,
                    "rms_threshold_db": -60.0,
                    "jitter_window_size": 20,
                    "sample_rate": 11025,
                    "block_size": 128,
                    "aubio_buffer": 256,
                    "aubio_hop": 128
                }
            }
            await websocket.send(json.dumps(config))
            print("✅ Configuration sent")
            
            # Generate and send test audio
            print("🎵 Generating test audio...")
            
            # Send multiple chunks
            for i in range(50):  # Send 50 chunks
                # Generate audio chunk (128 samples at 11025 Hz)
                audio_chunk = generate_test_audio(
                    frequency=150 + i * 2,  # Vary frequency slightly
                    sample_rate=11025, 
                    duration=128/11025,  # Exact duration for 128 samples
                    noise_level=0.05
                )
                
                # Convert to base64
                buffer = audio_chunk.tobytes()
                base64_data = base64.b64encode(buffer).decode('utf-8')
                
                # Send audio data
                message = {
                    "type": "audio",
                    "data": base64_data
                }
                await websocket.send(json.dumps(message))
                
                # Wait for response
                try:
                    response = await asyncio.wait_for(websocket.recv(), timeout=1.0)
                    data = json.loads(response)
                    
                    if data["type"] == "jitter_data":
                        jitter_data = data["data"]
                        print(f"📊 Chunk {i+1:2d}: Pitch={jitter_data['pitch_hz']:6.1f}Hz, "
                              f"Jitter={jitter_data['jitter_percentage']:6.3f}%, "
                              f"Voice={jitter_data['is_voice_detected']}")
                        
                        # Check if we're getting non-zero jitter values
                        if jitter_data['jitter_percentage'] > 0:
                            print("✅ SUCCESS: Non-zero jitter detected!")
                    
                except asyncio.TimeoutError:
                    print(f"⏰ Timeout waiting for response to chunk {i+1}")
                
                await asyncio.sleep(0.05)  # Small delay between chunks
            
            print("🏁 Test completed")
            
    except Exception as e:
        print(f"❌ Error: {e}")

def test_jitter_calculation():
    """Test the jitter calculation function directly"""
    print("🧮 Testing jitter calculation...")
    
    # Test with known F0 values
    f0_values = [150.0, 151.0, 149.0, 150.5, 148.0, 152.0, 150.0]  # Some variation
    
    # Calculate jitter manually
    periods = [1.0 / f for f in f0_values if f > 0]
    if len(periods) >= 3:
        diffs = [abs(periods[i] - periods[i+1]) for i in range(len(periods)-1)]
        avg_diff = sum(diffs) / len(diffs)
        avg_period = sum(periods) / len(periods)
        jitter = (avg_diff / avg_period) * 100
        print(f"📈 Manual calculation: {jitter:.3f}% jitter")
        print(f"📊 F0 values: {f0_values}")
        print(f"⏱️ Periods: {[f'{p:.6f}' for p in periods]}")
    
    return jitter

if __name__ == "__main__":
    print("🎯 Audio Enigma API Test")
    print("=" * 40)
    
    # Test jitter calculation
    expected_jitter = test_jitter_calculation()
    print()
    
    # Test WebSocket connection
    print("🌐 Testing WebSocket connection...")
    asyncio.run(test_websocket())
