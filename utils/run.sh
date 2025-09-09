#!/bin/bash

# Audio Enigma - Development Environment Setup Script
# This script starts both the FastAPI backend and Next.js frontend

set -e  # Exit on any error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

print_header() {
    echo -e "${BLUE}================================${NC}"
    echo -e "${BLUE}    Audio Enigma - Başlatılıyor${NC}"
    echo -e "${BLUE}================================${NC}"
}

# Function to check if command exists
command_exists() {
    command -v "$1" >/dev/null 2>&1
}

# Function to check if port is in use
port_in_use() {
    lsof -i :$1 >/dev/null 2>&1
}

# Function to kill process on port
kill_port() {
    if port_in_use $1; then
        print_warning "Port $1 kullanımda, işlem sonlandırılıyor..."
        lsof -ti :$1 | xargs kill -9 2>/dev/null || true
        sleep 2
    fi
}

# Function to cleanup on script exit
cleanup() {
    print_status "Temizlik yapılıyor..."
    kill_port 4001  # FastAPI
    kill_port 3000  # Next.js
    exit 0
}

# Set trap for cleanup on script exit
trap cleanup EXIT INT TERM

print_header

# Get script directory
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"

print_status "Proje dizini: $PROJECT_DIR"

# Check dependencies
print_status "Bağımlılıklar kontrol ediliyor..."

if ! command_exists python3; then
    print_error "Python3 bulunamadı. Lütfen Python 3.8+ yükleyin."
    exit 1
fi

if ! command_exists node; then
    print_error "Node.js bulunamadı. Lütfen Node.js 18+ yükleyin."
    exit 1
fi

if ! command_exists npm; then
    print_error "npm bulunamadı. Lütfen npm yükleyin."
    exit 1
fi

# Check Python version
PYTHON_VERSION=$(python3 -c 'import sys; print(".".join(map(str, sys.version_info[:2])))')
print_status "Python sürümü: $PYTHON_VERSION"

# Check Node version
NODE_VERSION=$(node --version)
print_status "Node.js sürümü: $NODE_VERSION"

# Clean up existing processes on required ports
kill_port 4001
kill_port 3000

# Setup Python virtual environment
print_status "Python sanal ortamı hazırlanıyor..."
cd "$PROJECT_DIR"

if [ ! -d "venv" ]; then
    python3 -m venv venv
    print_status "Sanal ortam oluşturuldu"
fi

source venv/bin/activate
print_status "Sanal ortam aktifleştirildi"

# Install Python dependencies
print_status "Python bağımlılıkları yükleniyor..."
cd "$PROJECT_DIR/real_time/python"
pip install -q -r requirements_api.txt
print_status "Python bağımlılıkları yüklendi"

# Install Node.js dependencies
print_status "Node.js bağımlılıkları kontrol ediliyor..."
cd "$PROJECT_DIR"
if [ ! -d "node_modules" ]; then
    print_status "Node.js bağımlılıkları yükleniyor..."
    npm install
else
    print_status "Node.js bağımlılıkları mevcut"
fi

# Start FastAPI backend in background
print_status "FastAPI sunucusu başlatılıyor (port 4001)..."
cd "$PROJECT_DIR/real_time/python"
python api_server.py &
BACKEND_PID=$!
print_status "FastAPI sunucusu başlatıldı (PID: $BACKEND_PID)"

# Wait a moment for backend to start
sleep 3

# Check if backend is running
if ! port_in_use 4001; then
    print_error "FastAPI sunucusu başlatılamadı!"
    exit 1
fi

# Start Next.js frontend
print_status "Next.js frontend başlatılıyor (port 3000)..."
cd "$PROJECT_DIR"
npm run dev &
FRONTEND_PID=$!
print_status "Next.js frontend başlatıldı (PID: $FRONTEND_PID)"

# Wait for frontend to start
sleep 5

# Check if frontend is running
if ! port_in_use 3000; then
    print_error "Next.js frontend başlatılamadı!"
    exit 1
fi

print_header
print_status "🚀 Audio Enigma başarıyla başlatıldı!"
echo ""
print_status "📊 FastAPI Backend: http://localhost:4001"
print_status "🌐 Next.js Frontend: http://localhost:3000"
print_status "📖 API Dokümantasyonu: http://localhost:4001/docs"
echo ""
print_warning "Uygulamayı durdurmak için Ctrl+C tuşlayın"
echo ""

# Keep script running and monitor processes
while true; do
    if ! kill -0 $BACKEND_PID 2>/dev/null; then
        print_error "FastAPI sunucusu durdu!"
        break
    fi
    
    if ! kill -0 $FRONTEND_PID 2>/dev/null; then
        print_error "Next.js frontend durdu!"
        break
    fi
    
    sleep 5
done

print_status "Uygulama sonlandırıldı"
