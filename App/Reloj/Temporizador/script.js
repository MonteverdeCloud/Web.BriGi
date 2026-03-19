class TimerWithSound {
    constructor() {
        this.minutesInput = document.getElementById('minutes');
        this.secondsInput = document.getElementById('seconds');
        this.timerDisplay = document.getElementById('timerDisplay');
        this.startBtn = document.getElementById('startBtn');
        this.pauseBtn = document.getElementById('pauseBtn');
        this.resetBtn = document.getElementById('resetBtn');
        
        this.audioContext = null;
        this.silentNode = null;
        this.isPlaying = false;
        this.isPaused = false;
        this.remainingSeconds = 0;
        this.totalSeconds = 0;
        
        this.targetTime = 0;
        this.lastSecond = 0;
        
        this.worker = null;
        this.interval = null;
        
        this.initWorker();
        this.initAudio();
        this.setupEventListeners();
    }
    
    initWorker() {
        try {
            const workerCode = `
                let timerID = null;
                self.onmessage = function(e) {
                    if (e.data === 'start') {
                        if (timerID) clearInterval(timerID);
                        timerID = setInterval(() => {
                            self.postMessage('tick');
                        }, 100);
                    } else if (e.data === 'stop') {
                        if (timerID) {
                            clearInterval(timerID);
                            timerID = null;
                        }
                    }
                };
            `;
            const blob = new Blob([workerCode], {type: 'application/javascript'});
            this.worker = new Worker(URL.createObjectURL(blob));
            this.worker.onmessage = (e) => {
                if (e.data === 'tick') {
                    this.handleTick();
                }
            };
        } catch (error) {
            console.error('Error al inicializar worker:', error);
        }
    }

    initAudio() {
        try {
            // Crear el contexto de audio
            if (!this.audioContext || this.audioContext.state === 'closed') {
                this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            }
            
            // Configurar para que funcione en segundo plano
            if ('mediaSession' in navigator) {
                navigator.mediaSession.metadata = new MediaMetadata({
                    title: 'Temporizador',
                    artist: 'Cuenta Regresiva',
                    album: 'Sonido de Temporizador'
                });
            }
        } catch (error) {
            console.error('Error al inicializar audio:', error);
        }
    }
    
    setupEventListeners() {
        this.startBtn.addEventListener('click', () => this.startTimer());
        this.pauseBtn.addEventListener('click', () => this.pauseTimer());
        this.resetBtn.addEventListener('click', () => this.resetTimer());
        
        // Validar entrada de segundos (máx 59)
        this.secondsInput.addEventListener('change', () => {
            let value = parseInt(this.secondsInput.value) || 0;
            if (value > 59) this.secondsInput.value = 59;
            if (value < 0) this.secondsInput.value = 0;
        });
        
        this.minutesInput.addEventListener('change', () => {
            let value = parseInt(this.minutesInput.value) || 0;
            if (value < 0) this.minutesInput.value = 0;
        });
    }
    
    startSilentAudio() {
        if (!this.audioContext || this.audioContext.state === 'closed') {
            this.initAudio();
        }
        
        if (this.audioContext.state === 'suspended') {
            this.audioContext.resume();
        }
        
        // Crear un nodo silencioso para mantener activo el audio en móviles
        if (!this.silentNode && this.audioContext) {
            this.silentNode = this.audioContext.createOscillator();
            const gainNode = this.audioContext.createGain();
            gainNode.gain.value = 0; // Silencio absoluto
            this.silentNode.connect(gainNode);
            gainNode.connect(this.audioContext.destination);
            this.silentNode.start();
        }
    }
    
    stopSilentAudio() {
        if (this.silentNode) {
            try {
                this.silentNode.stop();
                this.silentNode.disconnect();
            } catch (e) {}
            this.silentNode = null;
        }
    }

    playTickSound() {
        if (!this.audioContext || this.audioContext.state === 'closed') {
            this.initAudio();
        }
        
        // Reanudar el contexto de audio si está suspendido
        if (this.audioContext.state === 'suspended') {
            this.audioContext.resume();
        }
        
        // Crear un oscilador para el sonido de "tick"
        const oscillator = this.audioContext.createOscillator();
        const gainNode = this.audioContext.createGain();
        
        oscillator.type = 'sine';
        oscillator.frequency.value = 800; // Frecuencia del tick
        
        gainNode.gain.setValueAtTime(0.1, this.audioContext.currentTime); // Volumen bajo
        gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + 0.1);
        
        oscillator.connect(gainNode);
        gainNode.connect(this.audioContext.destination);
        
        oscillator.start();
        oscillator.stop(this.audioContext.currentTime + 0.1);
    }
    
    playEndSound() {
        if (!this.audioContext || this.audioContext.state === 'closed') {
            this.initAudio();
        }
        
        if (this.audioContext.state === 'suspended') {
            this.audioContext.resume();
        }
        
        // Reproducir patrón de 3 beeps fuertes para la alarma
        for(let i=0; i<3; i++) {
            const oscillator = this.audioContext.createOscillator();
            const gainNode = this.audioContext.createGain();
            
            oscillator.type = 'square';
            oscillator.frequency.value = 600 + (i * 100); 
            
            const startTime = this.audioContext.currentTime + (i * 0.3);
            gainNode.gain.setValueAtTime(0, startTime);
            gainNode.gain.linearRampToValueAtTime(0.3, startTime + 0.05); // Volumen alto
            gainNode.gain.linearRampToValueAtTime(0, startTime + 0.25);
            
            oscillator.connect(gainNode);
            gainNode.connect(this.audioContext.destination);
            
            oscillator.start(startTime);
            oscillator.stop(startTime + 0.25);
        }
    }
    
    updateDisplay() {
        const minutes = Math.floor(this.remainingSeconds / 60);
        const seconds = this.remainingSeconds % 60;
        this.timerDisplay.textContent = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
        
        // Actualizar título de la pestaña
        document.title = `(${this.timerDisplay.textContent}) Temporizador`;
    }
    
    startTimer() {
        if (this.isPlaying && !this.isPaused) return;
        
        // Iniciar audio silencioso al interactuar con la UI para desbloquear AudioContext
        this.startSilentAudio();
        
        // Si está pausado, continuar
        if (this.isPaused) {
            this.isPaused = false;
            this.startBtn.disabled = true;
            this.pauseBtn.disabled = false;
            this.startCountdown();
            return;
        }
        
        // Obtener valores de entrada
        const minutes = parseInt(this.minutesInput.value) || 0;
        const seconds = parseInt(this.secondsInput.value) || 0;
        
        this.totalSeconds = minutes * 60 + seconds;
        this.remainingSeconds = this.totalSeconds;
        
        if (this.totalSeconds <= 0) {
            alert('Por favor, ingresa un tiempo válido mayor a 0');
            return;
        }
        
        this.updateDisplay();
        
        // Deshabilitar entradas durante la ejecución
        this.minutesInput.disabled = true;
        this.secondsInput.disabled = true;
        
        this.isPlaying = true;
        this.isPaused = false;
        this.startBtn.disabled = true;
        this.pauseBtn.disabled = false;
        
        this.startCountdown();
    }
    
    startCountdown() {
        this.targetTime = Date.now() + (this.remainingSeconds * 1000);
        this.lastSecond = this.remainingSeconds;
        
        // Reproducir sonido inicial
        this.playTickSound();
        
        if (this.worker) {
            this.worker.postMessage('start');
        } else {
            this.interval = setInterval(() => this.handleTick(), 100);
        }
    }
    
    handleTick() {
        if (!this.isPlaying || this.isPaused) return;
        
        // Mantener activo el nodo de audio en móviles
        if (!this.silentNode && this.audioContext && this.audioContext.state === 'running') {
            this.startSilentAudio();
        }
        
        const now = Date.now();
        const remaining = Math.max(0, Math.ceil((this.targetTime - now) / 1000));
        
        if (remaining !== this.lastSecond) {
            this.lastSecond = remaining;
            this.remainingSeconds = remaining;
            this.updateDisplay();
            
            if (remaining > 0) {
                this.playTickSound();
            } else {
                this.stopTimer();
            }
        }
    }
    
    pauseTimer() {
        this.isPaused = true;
        this.startBtn.disabled = false;
        this.pauseBtn.disabled = true;
        
        if (this.worker) this.worker.postMessage('stop');
        if (this.interval) clearInterval(this.interval);
        
        this.stopSilentAudio();
        
        // Actualizar título
        document.title = '(Pausado) Temporizador';
    }
    
    resetTimer() {
        if (this.worker) this.worker.postMessage('stop');
        if (this.interval) clearInterval(this.interval);
        
        this.stopSilentAudio();
        
        // Reiniciar estados
        this.isPlaying = false;
        this.isPaused = false;
        this.remainingSeconds = 0;
        
        // Habilitar entradas
        this.minutesInput.disabled = false;
        this.secondsInput.disabled = false;
        
        // Resetear botones
        this.startBtn.disabled = false;
        this.pauseBtn.disabled = true;
        
        // Resetear display
        this.updateDisplay();
        this.minutesInput.value = 0;
        this.secondsInput.value = 0;
        
        // Resetear título
        document.title = 'Temporizador con Sonido';
    }
    
    stopTimer() {
        if (this.worker) this.worker.postMessage('stop');
        if (this.interval) clearInterval(this.interval);
        
        this.stopSilentAudio();
        
        // Actualizar display a 00:00
        this.remainingSeconds = 0;
        this.updateDisplay();
        
        // Reproducir patrón de 3 beeps de fin (como alarma de celular)
        this.playEndSound();
        
        // Cerrar audio después de que terminen los beeps (~1 segundo)
        setTimeout(() => {
            if (this.audioContext && this.audioContext.state !== 'closed') {
                this.audioContext.close();
                this.audioContext = null;
            }
        }, 1500);
        
        // Reiniciar estados
        this.isPlaying = false;
        this.isPaused = false;
        
        // Habilitar entradas
        this.minutesInput.disabled = false;
        this.secondsInput.disabled = false;
        
        // Resetear botones
        this.startBtn.disabled = false;
        this.pauseBtn.disabled = true;
        
        // Mostrar alerta luego de un delay para que primero se escuche la alarma inicial
        setTimeout(() => {
            alert('¡Tiempo cumplido!');
            document.title = '¡Tiempo cumplido!';
            
            // Reiniciar valores después de 3 segundos
            setTimeout(() => {
                this.resetTimer();
            }, 3000);
        }, 100);
    }
}

// Inicializar el temporizador cuando la página cargue
document.addEventListener('DOMContentLoaded', () => {
    new TimerWithSound();
});