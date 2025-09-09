# Audio Enigma FastAPI Backend Documentation

## Overview

The Audio Enigma FastAPI backend provides real-time voice jitter analysis through WebSocket connections. It processes audio streams from web clients and returns jitter analysis data for biofeedback applications.

## Architecture

### Core Components

1. **WebSocket Server**: Handles real-time audio streaming and bidirectional communication
2. **Audio Processing Engine**: Uses aubio library for pitch detection and jitter calculation
3. **Configuration Management**: Dynamic configuration updates via REST API
4. **Connection Management**: Manages multiple concurrent client connections

### Technology Stack

- **FastAPI**: Modern, fast web framework for building APIs
- **WebSockets**: Real-time bidirectional communication
- **aubio**: Audio analysis library for pitch detection
- **NumPy**: Numerical computing for audio signal processing
- **uvicorn**: ASGI server for production deployment

## API Endpoints

### REST Endpoints

#### `GET /`
- **Description**: Health check endpoint
- **Response**: Basic server status information

#### `GET /health`
- **Description**: Detailed health check with connection count
- **Response**: 
```json
{
  "status": "healthy",
  "active_connections": 2
}
```

#### `GET /config`
- **Description**: Retrieve current default configuration
- **Response**: AudioConfig object with all parameters

#### `POST /config`
- **Description**: Update default configuration
- **Request Body**: AudioConfig object
- **Response**: Confirmation message with updated config

### WebSocket Endpoint

#### `WS /ws/audio`
- **Description**: Main WebSocket endpoint for real-time audio processing
- **Protocol**: JSON message-based communication

## Message Protocol

### Client to Server Messages

#### Configuration Update
```json
{
  "type": "config",
  "data": {
    "f0_min": 80,
    "f0_max": 400,
    "update_interval": 100,
    "plot_duration": 5.0,
    "rms_threshold_db": -60.0,
    "jitter_ymax": 3.0,
    "jitter_window_size": 20,
    "sample_rate": 11025,
    "block_size": 128
  }
}
```

#### Audio Data
```json
{
  "type": "audio",
  "data": "base64_encoded_float32_pcm_data"
}
```

#### Reset Session
```json
{
  "type": "reset"
}
```

### Server to Client Messages

#### Jitter Analysis Result
```json
{
  "type": "jitter_data",
  "data": {
    "timestamp": 1234567890.123,
    "jitter_percentage": 0.85,
    "pitch_hz": 150.5,
    "rms_db": -45.2,
    "is_voice_detected": true
  }
}
```

#### Configuration Confirmation
```json
{
  "type": "config_updated",
  "status": "success"
}
```

#### Error Messages
```json
{
  "type": "error",
  "message": "Error description"
}
```

## Configuration Parameters

### AudioConfig Object

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `f0_min` | int | 80 | Minimum fundamental frequency (Hz) |
| `f0_max` | int | 400 | Maximum fundamental frequency (Hz) |
| `update_interval` | int | 100 | Update interval in milliseconds |
| `plot_duration` | float | 5.0 | Chart duration in seconds |
| `rms_threshold_db` | float | -60.0 | RMS threshold in dB |
| `jitter_ymax` | float | 3.0 | Maximum jitter percentage for scaling |
| `jitter_window_size` | int | 20 | Window size for jitter calculation |
| `sample_rate` | int | 11025 | Audio sample rate in Hz |
| `block_size` | int | 128 | Audio block size for processing |

## Audio Processing Pipeline

1. **Audio Reception**: Base64-encoded Float32 PCM data received via WebSocket
2. **Decoding**: Convert base64 to NumPy array
3. **Preprocessing**: Convert to mono, apply RMS threshold
4. **Pitch Detection**: Use aubio pitch detector with specified parameters
5. **Jitter Calculation**: Compute relative jitter from F0 history
6. **Response**: Send analysis results back to client

## Jitter Calculation Algorithm

The relative jitter is calculated using the following formula:

```python
def compute_relative_jitter(f0_list):
    periods = [1.0 / f for f in f0_list if f > 0]
    if len(periods) < 3:
        return 0.0
    
    diffs = [abs(periods[i] - periods[i+1]) for i in range(len(periods)-1)]
    avg_diff = sum(diffs) / len(diffs)
    avg_period = sum(periods) / len(periods)
    return (avg_diff / avg_period) * 100
```

## Installation and Setup

### Requirements

Install dependencies from `requirements_api.txt`:

```bash
pip install -r real_time/python/requirements_api.txt
```

### Running the Server

```bash
cd real_time/python
python api_server.py
```

The server will start on `http://127.0.0.1:4001`

### Production Deployment

For production, use uvicorn directly:

```bash
uvicorn api_server:app --host 0.0.0.0 --port 4001 --workers 1
```

## Error Handling

The server handles the following error scenarios:

1. **WebSocket Disconnection**: Automatic cleanup of client resources
2. **Invalid Audio Data**: Error messages sent back to client
3. **Configuration Errors**: Validation and error responses
4. **Audio Processing Failures**: Graceful degradation and error reporting

## Performance Considerations

- **Memory Management**: Automatic cleanup of old data points (max 1000 per client)
- **CPU Usage**: Optimized audio processing with aubio
- **Concurrent Connections**: Supports multiple simultaneous clients
- **Real-time Processing**: Sub-100ms latency for audio analysis

## Security Notes

- **CORS Configuration**: Currently allows localhost:3000 for development
- **Input Validation**: All audio data is validated before processing
- **Resource Limits**: Automatic cleanup prevents memory leaks
- **Error Isolation**: Client errors don't affect other connections

## Monitoring and Logging

The server provides comprehensive logging:

- Connection events (connect/disconnect)
- Error conditions with stack traces
- Performance metrics
- Configuration changes

Use the `/health` endpoint for monitoring active connections and server status.
