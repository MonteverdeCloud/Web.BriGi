class TimerWithSound {
    constructor() {
        this.minutesInput = document.getElementById('minutes');
        this.secondsInput = document.getElementById('seconds');
        this.timerDisplay = document.getElementById('timerDisplay');
        this.startBtn = document.getElementById('startBtn');
        this.pauseBtn = document.getElementById('pauseBtn');
        this.resetBtn = document.getElementById('resetBtn');
        
        this.audioContext = null;
        this.isPlaying = false;
        this.isPaused = false;
        this.remainingSeconds = 0;
        this.totalSeconds = 0;
        this.interval = null;
        
        this.initAudio();
        this.setupEventListeners();
    }
    
    initAudio() {
        try {
            // Crear el contexto de audio
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            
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
    
    updateDisplay() {
        const minutes = Math.floor(this.remainingSeconds / 60);
        const seconds = this.remainingSeconds % 60;
        this.timerDisplay.textContent = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
        
        // Actualizar título de la pestaña
        document.title = `(${this.timerDisplay.textContent}) Temporizador`;
    }
    
    startTimer() {
        if (this.isPlaying && !this.isPaused) return;
        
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
        // Reproducir sonido inicial
        this.playTickSound();
        
        this.interval = setInterval(() => {
            if (!this.isPaused && this.isPlaying) {
                this.remainingSeconds--;
                this.updateDisplay();
                
                if (this.remainingSeconds > 0) {
                    this.playTickSound();
                } else {
                    this.stopTimer();
                }
            }
        }, 1000);
    }
    
    pauseTimer() {
        this.isPaused = true;
        this.startBtn.disabled = false;
        this.pauseBtn.disabled = true;
        
        // Actualizar título
        document.title = '(Pausado) Temporizador';
    }
    
    resetTimer() {
        // Detener el intervalo
        if (this.interval) {
            clearInterval(this.interval);
            this.interval = null;
        }
        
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
        // Limpiar intervalo
        if (this.interval) {
            clearInterval(this.interval);
            this.interval = null;
        }
        
        // Actualizar display a 00:00
        this.remainingSeconds = 0;
        this.updateDisplay();
        
        // Silencio absoluto - cerrar contexto de audio
        if (this.audioContext && this.audioContext.state !== 'closed') {
            this.audioContext.close();
            this.audioContext = null;
        }
        
        // Reiniciar estados
        this.isPlaying = false;
        this.isPaused = false;
        
        // Habilitar entradas
        this.minutesInput.disabled = false;
        this.secondsInput.disabled = false;
        
        // Resetear botones
        this.startBtn.disabled = false;
        this.pauseBtn.disabled = true;
        
        // Mostrar mensaje de tiempo cumplido
        alert('¡Tiempo cumplido!');
        
        // Resetear título
        document.title = '¡Tiempo cumplido!';
        
        // Reiniciar valores después de 3 segundos
        setTimeout(() => {
            this.resetTimer();
        }, 3000);
    }
}

// Inicializar el temporizador cuando la página cargue
document.addEventListener('DOMContentLoaded', () => {
    new TimerWithSound();
});