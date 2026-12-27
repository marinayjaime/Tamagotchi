#if os(WASI)
// Integración web: equivalentes mínimos de lo que este paquete usa de Foundation completa,
// que en WebAssembly no se enlaza (arrastra 37 MB de datos de ICU). No cambia nada en iOS ni macOS.
enum CharacterSet {
    case controlCharacters, whitespacesAndNewlines

    func contains(_ scalar: Unicode.Scalar) -> Bool {
        switch self {
        case .controlCharacters: return scalar.properties.generalCategory == .control
        case .whitespacesAndNewlines: return scalar.properties.isWhitespace
        }
    }
}

extension String {
    func trimmingCharacters(in set: CharacterSet) -> String {
        var scalars = Substring(self).unicodeScalars
        while let first = scalars.first, set.contains(first) { scalars.removeFirst() }
        while let last = scalars.last, set.contains(last) { scalars.removeLast() }
        return String(String.UnicodeScalarView(scalars))
    }

    func components(separatedBy set: CharacterSet) -> [String] {
        var parts: [String] = []
        var current = String.UnicodeScalarView()
        for scalar in unicodeScalars {
            if set.contains(scalar) {
                parts.append(String(current))
                current = String.UnicodeScalarView()
            } else {
                current.append(scalar)
            }
        }
        parts.append(String(current))
        return parts
    }

    func replacingOccurrences(of target: String, with replacement: String) -> String {
        guard !target.isEmpty else { return self }
        var result = ""
        var rest = Substring(self)
        while let range = rest.firstRange(of: target) {
            result += rest[rest.startIndex..<range.lowerBound]
            result += replacement
            rest = rest[range.upperBound...]
        }
        return result + rest
    }
}
#endif
