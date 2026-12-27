import AVFoundation

/// Sonidos sintetizados en el propio dispositivo: no hay archivos de audio de terceros.
@MainActor
final class SoundEngine {
    enum Effect: String, CaseIterable {
        case tap, chirp, munch, gulp, splash, sparkle, levelUp, hatch, sleep, soft, coin, pop, bird, cricket, sad
    }

    var enabled = true
    var effectsVolume: Float = 0.8
    var voiceVolume: Float = 0.8
    var ambienceVolume: Float = 0.6

    private let engine = AVAudioEngine()
    private var players: [AVAudioPlayerNode] = []
    private var next = 0
    private var buffers: [Effect: AVAudioPCMBuffer] = [:]
    private let format = AVAudioFormat(standardFormatWithSampleRate: 44100, channels: 1)
    private var started = false

    init() {
        guard let format else { return }
        for _ in 0..<6 {
            let player = AVAudioPlayerNode()
            engine.attach(player)
            engine.connect(player, to: engine.mainMixerNode, format: format)
            players.append(player)
        }
        for effect in Effect.allCases {
            buffers[effect] = SoundEngine.render(effect, format: format)
        }
    }

    /// Arranca el motor de audio. La categoría «ambient» respeta el interruptor de silencio.
    func start() {
        guard !started, format != nil else { return }
        do {
            try AVAudioSession.sharedInstance().setCategory(.ambient, options: [.mixWithOthers])
            try AVAudioSession.sharedInstance().setActive(true)
            try engine.start()
            started = true
        } catch {
            started = false
        }
    }

    func stop() {
        guard started else { return }
        engine.pause()
        started = false
    }

    func play(_ effect: Effect) {
        guard enabled, let buffer = buffers[effect] else { return }
        if !started { start() }
        guard started, !players.isEmpty else { return }
        let player = players[next % players.count]
        next += 1
        let volume: Float
        switch effect {
        case .chirp, .sad: volume = voiceVolume
        case .bird, .cricket: volume = ambienceVolume * 0.35
        default: volume = effectsVolume
        }
        guard volume > 0.01 else { return }
        player.volume = volume
        player.stop()
        player.scheduleBuffer(buffer, at: nil, options: [], completionHandler: nil)
        player.play()
    }

    // MARK: Síntesis

    private struct Note {
        var start: Double
        var duration: Double
        var from: Double
        var to: Double
        var gain: Double
        var noise: Double = 0
        var vibrato: Double = 0
    }

    private static func notes(for effect: Effect) -> [Note] {
        switch effect {
        case .tap: return [Note(start: 0, duration: 0.06, from: 720, to: 540, gain: 0.35)]
        case .pop: return [Note(start: 0, duration: 0.09, from: 420, to: 900, gain: 0.4)]
        case .soft: return [Note(start: 0, duration: 0.16, from: 300, to: 240, gain: 0.3)]
        case .chirp:
            return [Note(start: 0, duration: 0.11, from: 880, to: 1320, gain: 0.34, vibrato: 18),
                    Note(start: 0.12, duration: 0.14, from: 1180, to: 1560, gain: 0.3, vibrato: 22)]
        case .sad:
            return [Note(start: 0, duration: 0.22, from: 620, to: 470, gain: 0.3, vibrato: 10),
                    Note(start: 0.24, duration: 0.3, from: 480, to: 360, gain: 0.26, vibrato: 10)]
        case .munch:
            return [Note(start: 0, duration: 0.07, from: 240, to: 170, gain: 0.34, noise: 0.5),
                    Note(start: 0.13, duration: 0.07, from: 260, to: 180, gain: 0.34, noise: 0.5),
                    Note(start: 0.26, duration: 0.08, from: 230, to: 160, gain: 0.3, noise: 0.5)]
        case .gulp:
            return [Note(start: 0, duration: 0.1, from: 300, to: 520, gain: 0.34),
                    Note(start: 0.15, duration: 0.1, from: 320, to: 560, gain: 0.3)]
        case .splash:
            return [Note(start: 0, duration: 0.3, from: 900, to: 300, gain: 0.2, noise: 0.9),
                    Note(start: 0.05, duration: 0.12, from: 700, to: 1100, gain: 0.2)]
        case .sparkle:
            return [Note(start: 0, duration: 0.14, from: 1568, to: 1568, gain: 0.22),
                    Note(start: 0.08, duration: 0.16, from: 2093, to: 2093, gain: 0.2),
                    Note(start: 0.16, duration: 0.24, from: 2637, to: 2637, gain: 0.18)]
        case .coin:
            return [Note(start: 0, duration: 0.08, from: 1319, to: 1319, gain: 0.26),
                    Note(start: 0.07, duration: 0.2, from: 1760, to: 1760, gain: 0.24)]
        case .levelUp:
            return [Note(start: 0, duration: 0.16, from: 523, to: 523, gain: 0.28),
                    Note(start: 0.13, duration: 0.16, from: 659, to: 659, gain: 0.28),
                    Note(start: 0.26, duration: 0.16, from: 784, to: 784, gain: 0.28),
                    Note(start: 0.39, duration: 0.5, from: 1047, to: 1047, gain: 0.3, vibrato: 6)]
        case .hatch:
            return [Note(start: 0, duration: 0.07, from: 300, to: 200, gain: 0.4, noise: 0.8),
                    Note(start: 0.16, duration: 0.07, from: 340, to: 220, gain: 0.4, noise: 0.8),
                    Note(start: 0.42, duration: 0.2, from: 660, to: 990, gain: 0.3),
                    Note(start: 0.6, duration: 0.2, from: 880, to: 1320, gain: 0.3),
                    Note(start: 0.8, duration: 0.6, from: 1320, to: 1320, gain: 0.28, vibrato: 8)]
        case .sleep:
            return [Note(start: 0, duration: 0.4, from: 523, to: 494, gain: 0.2),
                    Note(start: 0.36, duration: 0.6, from: 392, to: 370, gain: 0.2)]
        case .bird:
            return [Note(start: 0, duration: 0.07, from: 2400, to: 3000, gain: 0.2),
                    Note(start: 0.1, duration: 0.07, from: 2600, to: 3200, gain: 0.2),
                    Note(start: 0.22, duration: 0.12, from: 3000, to: 2500, gain: 0.18)]
        case .cricket:
            return (0..<5).map { Note(start: Double($0) * 0.07, duration: 0.04, from: 4200, to: 4200, gain: 0.12) }
        }
    }

    private static func render(_ effect: Effect, format: AVAudioFormat) -> AVAudioPCMBuffer? {
        let list = notes(for: effect)
        let total = (list.map { $0.start + $0.duration }.max() ?? 0.1) + 0.05
        let rate = format.sampleRate
        let frames = AVAudioFrameCount(total * rate)
        guard let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: frames),
              let channel = buffer.floatChannelData?[0] else { return nil }
        buffer.frameLength = frames
        for i in 0..<Int(frames) { channel[i] = 0 }
        var seed: UInt32 = 12345
        for note in list {
            let first = Int(note.start * rate)
            let count = Int(note.duration * rate)
            var phase = 0.0
            for n in 0..<count where first + n < Int(frames) {
                let t = Double(n) / Double(max(1, count))
                let time = Double(n) / rate
                var frequency = note.from + (note.to - note.from) * t
                if note.vibrato > 0 { frequency += sin(time * 2 * Double.pi * 9) * note.vibrato }
                phase += 2 * Double.pi * frequency / rate
                // Envolvente suave: ataque corto y caída exponencial.
                let attack = min(1, t / 0.08)
                let release = pow(1 - t, 1.6)
                seed = seed &* 1_664_525 &+ 1_013_904_223
                let white = Double(seed >> 8) / Double(1 << 24) * 2 - 1
                let tone = sin(phase) * 0.8 + sin(phase * 2) * 0.15 + sin(phase * 3) * 0.05
                let sample = (tone * (1 - note.noise) + white * note.noise) * note.gain * attack * release
                channel[first + n] += Float(sample)
            }
        }
        return buffer
    }
}
