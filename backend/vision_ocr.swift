import Foundation
import Vision

let args = CommandLine.arguments
guard args.count > 1 else {
    fputs("Usage: vision_ocr <image_path>\n", stderr)
    exit(1)
}

let fileURL = URL(fileURLWithPath: args[1])
let requestHandler = VNImageRequestHandler(url: fileURL, options: [:])
let request = VNRecognizeTextRequest { request, error in
    if let error = error {
        fputs("OCR error: \(error.localizedDescription)\n", stderr)
        exit(1)
    }
    guard let observations = request.results as? [VNRecognizedTextObservation] else {
        return
    }
    for observation in observations {
        if let topCandidate = observation.topCandidates(1).first {
            print(topCandidate.string)
        }
    }
}
request.recognitionLevel = .fast
request.usesLanguageCorrection = false

do {
    try requestHandler.perform([request])
} catch {
    fputs("Failed to perform OCR: \(error.localizedDescription)\n", stderr)
    exit(1)
}
