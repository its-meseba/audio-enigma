'use client';

import { useState, useEffect, useRef } from 'react';

import { Settings, Play, Square, RotateCcw, Wifi, WifiOff, Mic, MicOff } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/registry/new-york-v4/ui/card';
import { Button } from '@/registry/new-york-v4/ui/button';
import { Label } from '@/registry/new-york-v4/ui/label';
import { Input } from '@/registry/new-york-v4/ui/input';
import { Separator } from '@/registry/new-york-v4/ui/separator';
import { Alert, AlertDescription } from '@/registry/new-york-v4/ui/alert';

interface JitterData {
  timestamp: number;
  jitter_percentage: number;
  pitch_hz: number;
  rms_db: number;
  is_voice_detected: boolean;
}

interface AudioConfig {
  f0_min: number;
  f0_max: number;
  update_interval: number;
  plot_duration: number;
  rms_threshold_db: number;
  jitter_ymax: number;
  jitter_window_size: number;
  sample_rate: number;
  block_size: number;
  aubio_buffer: number;
  aubio_hop: number;
}

const defaultConfig: AudioConfig = {
  f0_min: 80,
  f0_max: 400,
  update_interval: 100,
  plot_duration: 5.0,
  rms_threshold_db: -60.0,
  jitter_ymax: 3.0,
  jitter_window_size: 20,
  sample_rate: 11025, // Match original rt_jitter.py
  block_size: 128,    // Match original rt_jitter.py
  aubio_buffer: 256,  // Aubio buffer size
  aubio_hop: 128,     // Aubio hop size
};

export default function AudioEnigmaPage() {
  const [isRecording, setIsRecording] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<string>('Bağlantı bekleniyor...');
  const [currentJitter, setCurrentJitter] = useState(0);
  const [currentPitch, setCurrentPitch] = useState(0);
  const [isVoiceDetected, setIsVoiceDetected] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showDebug, setShowDebug] = useState(false);
  const [config, setConfig] = useState<AudioConfig>(defaultConfig);
  const [chartData, setChartData] = useState<JitterData[]>([]);
  const [debugLog, setDebugLog] = useState<string[]>([]);
  const [reconnectAttempts, setReconnectAttempts] = useState(0);
  const [lastDataTime, setLastDataTime] = useState<number>(0);
  
  const wsRef = useRef<WebSocket | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);

  const addDebugLog = (message: string) => {
    const timestamp = new Date().toLocaleTimeString('tr-TR');
    setDebugLog(prev => [`[${timestamp}] ${message}`, ...prev.slice(0, 49)]);
    console.log(`[Audio Enigma] ${message}`);
  };

  const connectWebSocket = () => {
    if (wsRef.current?.readyState === WebSocket.CONNECTING || 
        wsRef.current?.readyState === WebSocket.OPEN) {
      addDebugLog('WebSocket zaten bağlı veya bağlanıyor');
      return;
    }

    setConnectionStatus('Bağlanıyor...');
    addDebugLog('WebSocket bağlantısı başlatılıyor');
    
    const ws = new WebSocket('ws://localhost:4001/ws/audio');
    
    ws.onopen = () => {
      setIsConnected(true);
      setConnectionStatus('Bağlandı');
      setReconnectAttempts(0);
      addDebugLog('WebSocket bağlantısı başarılı');
      
      // Konfigürasyonu gönder
      ws.send(JSON.stringify({
        type: 'config',
        data: config
      }));
      addDebugLog('Konfigürasyon sunucuya gönderildi');
    };

    ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        
        if (message.type === 'jitter_data') {
          const data: JitterData = message.data;
          const now = Date.now();
          
          setCurrentJitter(data.jitter_percentage);
          setCurrentPitch(data.pitch_hz);
          setIsVoiceDetected(data.is_voice_detected);
          setLastDataTime(now);
          
          // Real-time chart data with proper timestamp
          const chartPoint = {
            ...data,
            timestamp: now / 1000 // Convert to seconds
          };
          
          setChartData(prev => {
            const newData = [...prev, chartPoint];
            // Keep only last 5 minutes of data
            const fiveMinutesAgo = (now / 1000) - 300;
            return newData.filter(point => point.timestamp > fiveMinutesAgo);
          });
          
          if (showDebug) {
            addDebugLog(`Jitter: ${data.jitter_percentage.toFixed(2)}%, Perde: ${data.pitch_hz.toFixed(0)}Hz`);
          }
        } else if (message.type === 'config_updated') {
          addDebugLog('Konfigürasyon güncellendi');
        } else if (message.type === 'error') {
          addDebugLog(`Sunucu hatası: ${message.message}`);
        }
      } catch (error) {
        addDebugLog(`Mesaj ayrıştırma hatası: ${error}`);
      }
    };

    ws.onclose = (event) => {
      setIsConnected(false);
      setConnectionStatus('Bağlantı kesildi');
      addDebugLog(`WebSocket bağlantısı kesildi (kod: ${event.code})`);
      
      // Auto-reconnect after 3 seconds
      if (reconnectAttempts < 5) {
        reconnectTimeoutRef.current = setTimeout(() => {
          setReconnectAttempts(prev => prev + 1);
          addDebugLog(`Yeniden bağlanma denemesi ${reconnectAttempts + 1}/5`);
          connectWebSocket();
        }, 3000);
      } else {
        addDebugLog('Maksimum yeniden bağlanma denemesi aşıldı');
        setConnectionStatus('Bağlantı başarısız');
      }
    };

    ws.onerror = (error) => {
      addDebugLog('WebSocket hatası oluştu');
      setIsConnected(false);
      setConnectionStatus('Bağlantı hatası');
    };

    wsRef.current = ws;
  };

  const startRecording = async () => {
    if (!isConnected) {
      addDebugLog('WebSocket bağlantısı yok - önce bağlantı kurulacak');
      connectWebSocket();
      return;
    }

    try {
      addDebugLog('Mikrofon erişimi isteniyor...');
      
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
          // Note: We'll handle resampling in the audio processing
        }
      });

      streamRef.current = stream;
      addDebugLog('Mikrofon erişimi başarılı');
      
      // AudioContext oluştur - use default sample rate then downsample
      audioContextRef.current = new AudioContext();

      if (audioContextRef.current.state === 'suspended') {
        await audioContextRef.current.resume();
        addDebugLog('AudioContext aktifleştirildi');
      }

      const source = audioContextRef.current.createMediaStreamSource(stream);
      // Use minimum allowed buffer size (256) for Web Audio API
      const processor = audioContextRef.current.createScriptProcessor(256, 1, 1);
      processorRef.current = processor;

      let sampleCount = 0;
      const targetSampleRate = config.sample_rate; // 11025
      const sourceSampleRate = audioContextRef.current.sampleRate; // Usually 44100 or 48000
      const decimationFactor = Math.round(sourceSampleRate / targetSampleRate);
      
      addDebugLog(`Örnekleme oranı: ${sourceSampleRate}Hz -> ${targetSampleRate}Hz (faktör: ${decimationFactor})`);

      let audioBuffer = new Float32Array(0);
      
      processor.onaudioprocess = (event) => {
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          const inputData = event.inputBuffer.getChannelData(0);
          
          // Downsample to match expected sample rate (simple decimation)
          const downsampledLength = Math.floor(inputData.length / decimationFactor);
          const downsampledData = new Float32Array(downsampledLength);
          
          for (let i = 0; i < downsampledLength; i++) {
            downsampledData[i] = inputData[i * decimationFactor];
          }
          
          // Accumulate downsampled data
          const newBuffer = new Float32Array(audioBuffer.length + downsampledData.length);
          newBuffer.set(audioBuffer);
          newBuffer.set(downsampledData, audioBuffer.length);
          audioBuffer = newBuffer;
          
          // Send data in chunks that match the expected block size (128 samples)
          const blockSize = config.aubio_hop; // 128 samples
          
          while (audioBuffer.length >= blockSize) {
            const chunk = audioBuffer.slice(0, blockSize);
            audioBuffer = audioBuffer.slice(blockSize);
            
            // Convert to base64
            const buffer = new ArrayBuffer(chunk.length * 4);
            const view = new Float32Array(buffer);
            view.set(chunk);
            const base64 = btoa(String.fromCharCode(...new Uint8Array(buffer)));
            
            wsRef.current.send(JSON.stringify({
              type: 'audio',
              data: base64
            }));

            sampleCount++;
            if (sampleCount % 20 === 0 && showDebug) {
              addDebugLog(`Ses verisi gönderildi (${sampleCount} blok, ${chunk.length} örnek)`);
            }
          }
        }
      };

      source.connect(processor);
      processor.connect(audioContextRef.current.destination);

      setIsRecording(true);
      addDebugLog('Ses kaydı başlatıldı');
      
    } catch (error: any) {
      const errorMessage = error?.message || 'Bilinmeyen hata';
      addDebugLog(`Mikrofon erişim hatası: ${errorMessage}`);
      
      if (error?.name === 'NotAllowedError') {
        alert('Mikrofon erişimi reddedildi. Lütfen tarayıcı ayarlarından mikrofon iznini etkinleştirin.');
      } else if (error?.name === 'NotFoundError') {
        alert('Mikrofon bulunamadı. Lütfen bir mikrofon bağlı olduğundan emin olun.');
      } else {
        alert(`Mikrofon erişiminde hata: ${errorMessage}`);
      }
    }
  };

  const stopRecording = () => {
    addDebugLog('Ses kaydı durduruluyor...');
    
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }
    
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => {
        track.stop();
        addDebugLog(`Ses track'i durduruldu: ${track.kind}`);
      });
      streamRef.current = null;
    }
    
    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
      addDebugLog('AudioContext kapatıldı');
    }
    
    setIsRecording(false);
    addDebugLog('Ses kaydı durduruldu');
  };

  const resetData = () => {
    addDebugLog('Veriler sıfırlanıyor...');
    setChartData([]);
    setCurrentJitter(0);
    setCurrentPitch(0);
    setIsVoiceDetected(false);
    setLastDataTime(0);
    
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'reset' }));
      addDebugLog('Sunucuya reset komutu gönderildi');
    }
  };

  const updateConfig = (newConfig: Partial<AudioConfig>) => {
    const updatedConfig = { ...config, ...newConfig };
    setConfig(updatedConfig);
    addDebugLog(`Konfigürasyon güncellendi: ${Object.keys(newConfig).join(', ')}`);
    
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type: 'config',
        data: updatedConfig
      }));
    }
  };

  useEffect(() => {
    addDebugLog('Audio Enigma başlatılıyor...');
    connectWebSocket();
    
    return () => {
      addDebugLog('Uygulama kapatılıyor...');
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      if (wsRef.current) {
        wsRef.current.close();
      }
      stopRecording();
    };
  }, []);

  // Connection health check
  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      if (isConnected && isRecording && lastDataTime > 0 && now - lastDataTime > 5000) {
        addDebugLog('Veri akışı durdu - bağlantı kontrol ediliyor');
        setConnectionStatus('Veri akışı yok');
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [isConnected, isRecording, lastDataTime]);

  const getJitterColor = (jitter: number) => {
    if (jitter < 0.5) return 'text-green-600 dark:text-green-400';
    if (jitter < 1.0) return 'text-yellow-600 dark:text-yellow-400';
    if (jitter < 2.0) return 'text-orange-600 dark:text-orange-400';
    return 'text-red-600 dark:text-red-400';
  };

  const getJitterQuality = (jitter: number) => {
    if (jitter < 0.5) return 'Mükemmel';
    if (jitter < 1.0) return 'İyi';
    if (jitter < 2.0) return 'Orta';
    return 'Zayıf';
  };

  // Real-time SVG chart component
  const JitterChart = () => {
    const width = 600;
    const height = 200;
    const margin = { top: 20, right: 20, bottom: 40, left: 60 };
    const chartWidth = width - margin.left - margin.right;
    const chartHeight = height - margin.top - margin.bottom;

    const now = Date.now() / 1000;
    const windowStart = now - config.plot_duration;
    const filteredData = chartData.filter(
      (point) => point.timestamp >= windowStart
    );

    if (filteredData.length === 0) {
      return (
        <div className="flex items-center justify-center h-48 bg-muted rounded-lg border">
          <div className="text-center">
            <Mic className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
            <p className="text-muted-foreground">
              {isRecording ? 'Ses verisi bekleniyor...' : 'Kayıt başlatın'}
            </p>
          </div>
        </div>
      );
    }

    const minTime = windowStart;
    const maxTime = now;
    const maxJitter = config.jitter_ymax;

    // Create points for the line chart
    const points = filteredData.map((point) => {
      const x = ((point.timestamp - minTime) / (maxTime - minTime)) * chartWidth;
      const y = chartHeight - Math.min(point.jitter_percentage / maxJitter, 1) * chartHeight;
      return `${x + margin.left},${y + margin.top}`;
    }).join(' ');

    // Create gradient for the line color
    const avgJitter = filteredData.length > 0 
      ? filteredData.reduce((sum, p) => sum + p.jitter_percentage, 0) / filteredData.length 
      : 0;

    // Determine line color based on average jitter
    const getLineColor = () => {
      if (avgJitter < 0.5) return '#16a34a'; // green-600
      if (avgJitter < 1.0) return '#ca8a04'; // yellow-600
      if (avgJitter < 2.0) return '#ea580c'; // orange-600
      return '#dc2626'; // red-600
    };

    return (
      <div className="bg-muted/50 rounded-lg p-4 border">
        <div className="flex justify-between items-center mb-2">
          <span className="text-sm font-medium text-foreground">Gerçek Zamanlı Jitter Grafiği</span>
          <span className="text-xs text-muted-foreground">
            {filteredData.length} veri noktası
          </span>
        </div>
        
        <svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
          {/* Background grid */}
          <defs>
            <pattern id="grid" width="50" height="25" patternUnits="userSpaceOnUse">
              <path d="M 50 0 L 0 0 0 25" fill="none" stroke="hsl(var(--border))" strokeWidth="0.5" opacity="0.3"/>
            </pattern>
          </defs>
          <rect x={margin.left} y={margin.top} width={chartWidth} height={chartHeight} fill="url(#grid)" />
          
          {/* Y-axis grid lines and labels */}
          {Array.from({length: Math.ceil(maxJitter) + 1}, (_, i) => i).map((value) => {
            const y = margin.top + chartHeight - (value / maxJitter) * chartHeight;
            return (
              <g key={value}>
                <line
                  x1={margin.left}
                  y1={y}
                  x2={width - margin.right}
                  y2={y}
                  stroke="hsl(var(--border))"
                  strokeWidth={value === 0 ? 1.5 : 0.5}
                />
                <text
                  x={margin.left - 10}
                  y={y + 4}
                  fill="hsl(var(--muted-foreground))"
                  fontSize="11"
                  textAnchor="end"
                >
                  {value}%
                </text>
              </g>
            );
          })}
          
          {/* Data line with dynamic color */}
          {points && (
            <polyline
              points={points}
              fill="none"
              stroke={getLineColor()}
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.9"
            />
          )}
          
          {/* Data points */}
          {filteredData.slice(-20).map((point, index) => {
            const x = ((point.timestamp - minTime) / (maxTime - minTime)) * chartWidth + margin.left;
            const y = margin.top + chartHeight - Math.min(point.jitter_percentage / maxJitter, 1) * chartHeight;
            return (
              <circle
                key={index}
                cx={x}
                cy={y}
                r="2"
                fill={getLineColor()}
                opacity="0.7"
              />
            );
          })}
          
          {/* Axes */}
          <line
            x1={margin.left}
            y1={margin.top}
            x2={margin.left}
            y2={height - margin.bottom}
            stroke="hsl(var(--foreground))"
            strokeWidth={1}
          />
          <line
            x1={margin.left}
            y1={height - margin.bottom}
            x2={width - margin.right}
            y2={height - margin.bottom}
            stroke="hsl(var(--foreground))"
            strokeWidth={1}
          />
          
          {/* Axis labels */}
          <text
            x={width / 2}
            y={height - 10}
            fill="hsl(var(--foreground))"
            fontSize="12"
            textAnchor="middle"
            fontWeight="500"
          >
            Zaman (saniye)
          </text>
          <text
            x={15}
            y={height / 2}
            fill="hsl(var(--foreground))"
            fontSize="12"
            textAnchor="middle"
            fontWeight="500"
            transform={`rotate(-90, 15, ${height / 2})`}
          >
            Jitter (%)
          </text>
          
          {/* Real-time indicator */}
          {isRecording && (
            <circle
              cx={width - margin.right}
              cy={margin.top + 10}
              r="4"
              fill="#ef4444"
              opacity="0.8"
            >
              <animate attributeName="opacity" values="0.3;1;0.3" dur="1s" repeatCount="indefinite" />
            </circle>
          )}
        </svg>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-background p-4 pt-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold mb-2 text-foreground">
            Gerçek Zamanlı Ses Jitter Analizi
          </h1>
          <p className="text-muted-foreground text-lg">
            Ses biofeedback terapisi ve ses kalitesi değerlendirmesi
          </p>
          <div className="flex flex-col items-center gap-4 mt-4">
            <div className="flex items-center gap-4">
              <div className={`flex items-center gap-2 px-3 py-1 rounded-full text-sm font-medium ${
                isConnected 
                  ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200' 
                  : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
              }`}>
                {isConnected ? <Wifi className="h-4 w-4" /> : <WifiOff className="h-4 w-4" />}
                <span>{connectionStatus}</span>
              </div>
              
              <div className={`flex items-center gap-2 px-3 py-1 rounded-full text-sm font-medium ${
                isVoiceDetected 
                  ? 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200' 
                  : 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200'
              }`}>
                {isVoiceDetected ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
                <span>{isVoiceDetected ? "Ses Algılandı" : "Sessizlik"}</span>
              </div>
              
              {isRecording && (
                <div className="flex items-center gap-2 px-3 py-1 rounded-full text-sm font-medium bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200">
                  <div className="w-2 h-2 bg-red-600 rounded-full animate-pulse"></div>
                  <span>Kayıt Devam Ediyor</span>
                </div>
              )}
            </div>
            
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowDebug(!showDebug)}
              className="text-xs text-muted-foreground hover:text-foreground"
            >
              {showDebug ? 'Debug Panelini Gizle' : 'Debug Panelini Göster'}
            </Button>
          </div>
        </div>

        {/* Debug Panel */}
        {showDebug && (
          <div className="mb-6">
            <Card className="border-border bg-card">
              <CardHeader>
                <CardTitle className="text-foreground flex items-center gap-2">
                  <Settings className="h-4 w-4" />
                  Debug Paneli
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                  <div className="text-center p-3 bg-muted rounded-lg">
                    <div className="text-lg font-bold text-foreground">
                      {reconnectAttempts}
                    </div>
                    <div className="text-xs text-muted-foreground">Yeniden Bağlanma</div>
                  </div>
                  <div className="text-center p-3 bg-muted rounded-lg">
                    <div className="text-lg font-bold text-foreground">
                      {chartData.length}
                    </div>
                    <div className="text-xs text-muted-foreground">Veri Noktası</div>
                  </div>
                  <div className="text-center p-3 bg-muted rounded-lg">
                    <div className="text-lg font-bold text-foreground">
                      {lastDataTime > 0 ? `${Math.round((Date.now() - lastDataTime) / 1000)}s` : 'N/A'}
                    </div>
                    <div className="text-xs text-muted-foreground">Son Veri</div>
                  </div>
                </div>
                
                <div className="max-h-32 overflow-y-auto bg-muted rounded-lg p-3">
                  <div className="text-xs font-mono space-y-1">
                    {debugLog.length === 0 ? (
                      <div className="text-muted-foreground">Debug logları burada görünecek...</div>
                    ) : (
                      debugLog.slice(0, 10).map((log, index) => (
                        <div key={index} className="text-foreground">
                          {log}
                        </div>
                      ))
                    )}
                  </div>
                </div>
                
                <div className="mt-4 flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setDebugLog([])}
                    className="text-xs"
                  >
                    Logları Temizle
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      if (wsRef.current?.readyState === WebSocket.OPEN) {
                        addDebugLog('Manuel bağlantı testi gönderildi');
                        wsRef.current.send(JSON.stringify({ type: 'ping' }));
                      }
                    }}
                    disabled={!isConnected}
                    className="text-xs"
                  >
                    Bağlantı Testi
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Connection Status Alert */}
        {!isConnected && (
          <div className="mb-6">
            <Alert className="border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950">
              <WifiOff className="h-4 w-4 text-red-600 dark:text-red-400" />
              <AlertDescription className="text-red-800 dark:text-red-200">
                <strong>Bağlantı Sorunu:</strong> FastAPI sunucusuna bağlanılamıyor. 
                Lütfen sunucunun localhost:4001 adresinde çalıştığından emin olun.
                {reconnectAttempts > 0 && (
                  <span className="block mt-1 text-sm">
                    Otomatik yeniden bağlanma denemesi: {reconnectAttempts}/5
                  </span>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setReconnectAttempts(0);
                    connectWebSocket();
                  }}
                  className="mt-2 border-red-300 text-red-700 hover:bg-red-100 dark:border-red-700 dark:text-red-300 dark:hover:bg-red-950"
                >
                  Manuel Yeniden Bağlan
                </Button>
              </AlertDescription>
            </Alert>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Chart */}
          <div className="lg:col-span-2">
            <Card className="border-border bg-card">
              <CardHeader>
                <CardTitle className="text-foreground">Gerçek Zamanlı Jitter Analizi</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="mb-4">
                  <JitterChart />
                </div>
                
                {/* Current Values Display */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="text-center p-4 bg-muted rounded-lg">
                    <div className={`text-3xl font-bold ${getJitterColor(currentJitter)}`}>
                      {currentJitter.toFixed(2)}%
                    </div>
                    <div className="text-sm text-muted-foreground">Jitter</div>
                    <div className={`text-sm font-medium ${getJitterColor(currentJitter)}`}>
                      {getJitterQuality(currentJitter)}
                    </div>
                  </div>
                  <div className="text-center p-4 bg-muted rounded-lg">
                    <div className="text-3xl font-bold text-blue-600 dark:text-blue-400">
                      {currentPitch.toFixed(0)} Hz
                    </div>
                    <div className="text-sm text-muted-foreground">Perde (F0)</div>
                    <div className="text-sm text-muted-foreground">
                      {currentPitch > 0 ? 'Aktif' : 'Sessiz'}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Controls Panel */}
          <div className="space-y-6">
            {/* Recording Controls */}
            <Card className="border-border bg-card">
              <CardHeader>
                <CardTitle className="text-foreground">Kontroller</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Button
                  onClick={isRecording ? stopRecording : startRecording}
                  disabled={!isConnected}
                  size="lg"
                  className={`w-full font-medium ${
                    isRecording 
                      ? 'bg-red-600 hover:bg-red-700 text-white border-red-600' 
                      : 'bg-green-600 hover:bg-green-700 text-white border-green-600'
                  } disabled:opacity-50 disabled:cursor-not-allowed`}
                >
                  {isRecording ? (
                    <>
                      <Square className="w-4 h-4 mr-2" />
                      Kaydı Durdur
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4 mr-2" />
                      Kaydı Başlat
                    </>
                  )}
                </Button>

                <Button
                  onClick={resetData}
                  variant="outline"
                  className="w-full border-border hover:bg-muted"
                >
                  <RotateCcw className="w-4 h-4 mr-2" />
                  Verileri Sıfırla
                </Button>

                <Button
                  onClick={() => setShowSettings(!showSettings)}
                  variant="outline"
                  className="w-full border-border hover:bg-muted"
                >
                  <Settings className="w-4 h-4 mr-2" />
                  {showSettings ? 'Ayarları Gizle' : 'Ayarları Göster'}
                </Button>
              </CardContent>
            </Card>

            {/* Settings Panel */}
            {showSettings && (
              <Card className="border-border bg-card">
                <CardHeader>
                  <CardTitle className="text-foreground">Ayarlar</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="f0_min" className="text-foreground">F0 Min (Hz)</Label>
                      <Input
                        id="f0_min"
                        type="number"
                        value={config.f0_min}
                        onChange={(e) => updateConfig({ f0_min: parseInt(e.target.value) })}
                        className="bg-background border-border text-foreground"
                      />
                    </div>
                    <div>
                      <Label htmlFor="f0_max" className="text-foreground">F0 Max (Hz)</Label>
                      <Input
                        id="f0_max"
                        type="number"
                        value={config.f0_max}
                        onChange={(e) => updateConfig({ f0_max: parseInt(e.target.value) })}
                        className="bg-background border-border text-foreground"
                      />
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="rms_threshold" className="text-foreground">dB Eşiği</Label>
                    <Input
                      id="rms_threshold"
                      type="number"
                      step="0.1"
                      value={config.rms_threshold_db}
                      onChange={(e) => updateConfig({ rms_threshold_db: parseFloat(e.target.value) })}
                      className="bg-background border-border text-foreground"
                    />
                  </div>

                  <div>
                    <Label htmlFor="plot_duration" className="text-foreground">Süre (saniye)</Label>
                    <Input
                      id="plot_duration"
                      type="number"
                      step="0.1"
                      value={config.plot_duration}
                      onChange={(e) => updateConfig({ plot_duration: parseFloat(e.target.value) })}
                      className="bg-background border-border text-foreground"
                    />
                  </div>

                  <div>
                    <Label htmlFor="jitter_ymax" className="text-foreground">Jitter Y Max (%)</Label>
                    <Input
                      id="jitter_ymax"
                      type="number"
                      step="0.1"
                      value={config.jitter_ymax}
                      onChange={(e) => updateConfig({ jitter_ymax: parseFloat(e.target.value) })}
                      className="bg-background border-border text-foreground"
                    />
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Info Panel */}
            <Card className="border-border bg-card">
              <CardHeader>
                <CardTitle className="text-foreground">Hakkında</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground text-sm mb-3">
                  Ses jitter analizi, ses terapisi için gerçek zamanlı biofeedback sağlar. 
                  Düşük jitter değerleri daha iyi ses kalitesi ve kararlılığı gösterir.
                </p>
                <Separator className="bg-border my-3" />
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Mükemmel:</span>
                    <span className="text-green-600 dark:text-green-400">&lt; 0.5%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">İyi:</span>
                    <span className="text-yellow-600 dark:text-yellow-400">0.5% - 1.0%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Orta:</span>
                    <span className="text-orange-600 dark:text-orange-400">1.0% - 2.0%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Zayıf:</span>
                    <span className="text-red-600 dark:text-red-400">&gt; 2.0%</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
