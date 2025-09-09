FROM python:3.9-slim

# Set working directory
WORKDIR /app

# Install system dependencies for aubio
RUN apt-get update && apt-get install -y \
    build-essential \
    libaubio-dev \
    libaubio5 \
    pkg-config \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Copy requirements and install Python dependencies
COPY requirements_api.txt .
RUN pip install --no-cache-dir -r requirements_api.txt

# Copy application code
COPY . .

# Expose port
EXPOSE 4001

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD curl -f http://localhost:4001/health || exit 1

# Run the application
CMD ["python", "api_server.py"]
