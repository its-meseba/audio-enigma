# Audio Enigma Next.js Implementation Guide

## Overview

This guide explains how to implement the Audio Enigma web application for real-time voice jitter analysis and biofeedback therapy. The application provides a sleek, modern interface for voice quality assessment using WebSocket-based real-time audio processing.

## Purpose and Background

Based on the original desktop application (`rt_jitter.exe`), Audio Enigma provides:

- **Real-time jitter analysis** for voice biofeedback therapy
- **Visual feedback** through live charts showing voice quality
- **Configurable parameters** for different therapy needs
- **Quality indicators** to help users improve their voice stability

### What is Voice Jitter?

Voice jitter measures the variation in vocal fold vibration periods. Lower jitter values indicate:
- Better voice quality
- More stable vocal fold vibration
- Improved vocal control

Quality thresholds:
- **Excellent**: < 0.5%
- **Good**: 0.5% - 1.0%
- **Fair**: 1.0% - 2.0%
- **Poor**: > 2.0%

## Architecture Overview

```
┌─────────────────┐    WebSocket     ┌─────────────────┐
│   Next.js App   │ ◄──────────────► │  FastAPI Server │
│                 │                  │                 │
│ • Audio Capture │                  │ • aubio Library │
│ • Real-time UI  │                  │ • Jitter Calc   │
│ • Chart Display │                  │ • Pitch Detect  │
└─────────────────┘                  └─────────────────┘
```

## Implementation Details

### 1. Audio Capture Setup

The application uses the Web Audio API to capture microphone input:

```typescript
const startRecording = async () => {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      sampleRate: 11025,
      channelCount: 1,
      echoCancellation: false,
      noiseSuppression: false,
    }
  });

  const audioContext = new AudioContext({ sampleRate: 11025 });
  const source = audioContext.createMediaStreamSource(stream);
  const processor = audioContext.createScriptProcessor(128, 1, 1);
  
  // Process audio in real-time
  processor.onaudioprocess = (event) => {
    const audioData = event.inputBuffer.getChannelData(0);
    sendAudioToServer(audioData);
  };
};
```

### 2. WebSocket Communication

Real-time bidirectional communication with the FastAPI server:

```typescript
const connectWebSocket = () => {
  const ws = new WebSocket('ws://localhost:4001/ws/audio');
  
  ws.onopen = () => {
    // Send initial configuration
    ws.send(JSON.stringify({
      type: 'config',
      data: audioConfig
    }));
  };

  ws.onmessage = (event) => {
    const message = JSON.parse(event.data);
    if (message.type === 'jitter_data') {
      updateUI(message.data);
    }
  };
};
```

### 3. Real-time Data Visualization

The application displays jitter data using a custom SVG chart component:

```typescript
const JitterChart = () => {
  // Filter data for current time window
  const filteredData = chartData.filter(
    point => now - point.timestamp <= plotDuration
  );

  // Render SVG chart with real-time updates
  return (
    <svg>
      <polyline 
        points={dataPoints} 
        stroke="#f97316" 
        fill="none" 
      />
    </svg>
  );
};
```

## Key Features Implementation

### 1. Real-time Status Indicators

```typescript
// Connection status
<Badge variant={isConnected ? "default" : "destructive"}>
  {isConnected ? "Connected" : "Disconnected"}
</Badge>

// Voice detection
<Badge variant={isVoiceDetected ? "default" : "secondary"}>
  {isVoiceDetected ? "Voice Detected" : "No Voice"}
</Badge>
```

### 2. Dynamic Configuration Panel

Users can adjust analysis parameters in real-time:

- **F0 Min/Max**: Fundamental frequency range (80-400 Hz)
- **dB Threshold**: Microphone sensitivity (-60 dB default)
- **Duration**: Chart time window (5 seconds default)
- **Jitter Y Max**: Chart scaling (3% default)

### 3. Quality Assessment Display

```typescript
const getJitterColor = (jitter: number) => {
  if (jitter < 0.5) return 'text-green-400';    // Excellent
  if (jitter < 1.0) return 'text-yellow-400';   // Good
  if (jitter < 2.0) return 'text-orange-400';   // Fair
  return 'text-red-400';                        // Poor
};
```

## UI/UX Design Principles

### 1. Dark Theme Implementation

- **Primary Background**: Black (`bg-black`)
- **Card Backgrounds**: Dark gray (`bg-gray-900`)
- **Accent Color**: Orange gradient (`from-orange-400 to-orange-600`)
- **Text Colors**: White primary, gray secondary

### 2. Responsive Layout

```typescript
<div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
  {/* Main chart takes 2/3 width on large screens */}
  <div className="lg:col-span-2">
    <JitterChart />
  </div>
  
  {/* Controls panel takes 1/3 width */}
  <div className="space-y-6">
    <ControlPanel />
  </div>
</div>
```

### 3. Interactive Controls

- **Start/Stop Recording**: Large, prominent buttons
- **Settings Panel**: Collapsible configuration options
- **Reset Function**: Clear data and restart analysis

## Setup Instructions

### 1. Prerequisites

- Node.js 18+ and npm/yarn
- Python 3.8+ with pip
- Microphone access permissions

### 2. Backend Setup

```bash
# Navigate to Python API directory
cd real_time/python

# Install Python dependencies
pip install -r requirements_api.txt

# Start the FastAPI server
python api_server.py
```

The server will be available at `http://localhost:4001`

### 3. Frontend Setup

```bash
# Install Next.js dependencies
npm install

# Start development server
npm run dev
```

The application will be available at `http://localhost:3000`

### 4. Required Dependencies

The Next.js application requires these additional packages:

```json
{
  "dependencies": {
    "@radix-ui/react-badge": "^1.0.4",
    "@radix-ui/react-card": "^1.0.4",
    "@radix-ui/react-input": "^1.0.4",
    "@radix-ui/react-label": "^1.0.3",
    "@radix-ui/react-separator": "^1.0.3",
    "lucide-react": "^0.263.1"
  }
}
```

## Usage Instructions

### 1. Initial Setup

1. Start the FastAPI backend server
2. Start the Next.js development server
3. Open the application in a web browser
4. Allow microphone permissions when prompted

### 2. Basic Operation

1. **Connect**: Verify "Connected" status appears
2. **Configure**: Adjust settings if needed (optional)
3. **Start Recording**: Click the green "Start Recording" button
4. **Speak**: Talk into the microphone to see real-time analysis
5. **Monitor**: Watch the jitter percentage and quality indicators
6. **Stop**: Click "Stop Recording" when finished

### 3. Interpreting Results

- **Jitter Percentage**: Lower values indicate better voice quality
- **Pitch (F0)**: Shows fundamental frequency in Hz
- **Quality Rating**: Color-coded assessment (green=excellent, red=poor)
- **Chart**: Real-time visualization of jitter over time

### 4. Therapy Applications

The application is designed for voice therapy and biofeedback:

- **Practice Sessions**: Regular use helps develop consistent voice quality
- **Progress Tracking**: Monitor improvement over time
- **Real-time Feedback**: Immediate visual feedback for voice adjustments
- **Parameter Tuning**: Adjust sensitivity for different voice types

## Troubleshooting

### Common Issues

1. **Microphone Access Denied**
   - Check browser permissions
   - Ensure HTTPS or localhost usage
   - Try different browsers

2. **WebSocket Connection Failed**
   - Verify FastAPI server is running on port 4001
   - Check firewall settings
   - Ensure no port conflicts

3. **No Voice Detection**
   - Adjust dB threshold in settings
   - Check microphone levels
   - Verify F0 min/max range matches your voice

4. **Performance Issues**
   - Close other audio applications
   - Reduce plot duration for better performance
   - Check CPU usage

### Browser Compatibility

- **Chrome**: Full support (recommended)
- **Firefox**: Full support
- **Safari**: Limited WebRTC support
- **Edge**: Full support

## Future Enhancements

Potential improvements for the application:

1. **Data Export**: Save session data for analysis
2. **User Profiles**: Multiple user configurations
3. **Progress Tracking**: Long-term improvement charts
4. **Mobile Support**: Responsive design for tablets/phones
5. **Advanced Analytics**: Additional voice quality metrics
6. **Therapy Programs**: Guided exercise routines

## Technical Notes

### Performance Optimization

- Audio processing runs at 11025 Hz sample rate for efficiency
- Chart updates limited to prevent UI blocking
- Memory management with automatic data cleanup
- WebSocket connection pooling for multiple users

### Security Considerations

- HTTPS required for microphone access in production
- CORS configuration for cross-origin requests
- Input validation for all configuration parameters
- No audio data storage (privacy-focused)

This implementation provides a modern, web-based alternative to the original desktop application while maintaining all core functionality and adding improved user experience through responsive design and real-time feedback.
