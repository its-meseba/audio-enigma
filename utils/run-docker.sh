#!/bin/bash

# Audio Enigma - Docker Development Environment Setup Script
# This script starts both services using Docker Compose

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
    echo -e "${BLUE}  Audio Enigma - Docker Modu${NC}"
    echo -e "${BLUE}================================${NC}"
}

# Function to check if command exists
command_exists() {
    command -v "$1" >/dev/null 2>&1
}

# Function to cleanup on script exit
cleanup() {
    print_status "Docker servisler durduruluyor..."
    docker-compose down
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

if ! command_exists docker; then
    print_error "Docker bulunamadı. Lütfen Docker yükleyin."
    exit 1
fi

if ! command_exists docker-compose; then
    print_error "Docker Compose bulunamadı. Lütfen Docker Compose yükleyin."
    exit 1
fi

# Check if Docker is running
if ! docker info >/dev/null 2>&1; then
    print_error "Docker servisi çalışmıyor. Lütfen Docker'ı başlatın."
    exit 1
fi

cd "$PROJECT_DIR"

# Stop any existing containers
print_status "Mevcut konteynerler durduruluyor..."
docker-compose down >/dev/null 2>&1 || true

# Build and start services
print_status "Docker imajları oluşturuluyor ve servisler başlatılıyor..."
docker-compose up --build -d

# Wait for services to be ready
print_status "Servisler başlatılıyor..."
sleep 10

# Check if services are running
if ! docker-compose ps | grep -q "Up"; then
    print_error "Servisler başlatılamadı!"
    docker-compose logs
    exit 1
fi

print_header
print_status "🚀 Audio Enigma Docker ortamında başarıyla başlatıldı!"
echo ""
print_status "📊 FastAPI Backend: http://localhost:4001"
print_status "🌐 Next.js Frontend: http://localhost:3000"
print_status "📖 API Dokümantasyonu: http://localhost:4001/docs"
echo ""
print_status "📋 Logları görmek için: docker-compose logs -f"
print_status "🔍 Servis durumu: docker-compose ps"
echo ""
print_warning "Uygulamayı durdurmak için Ctrl+C tuşlayın"
echo ""

# Follow logs
docker-compose logs -f
