// Removes the background from an image with Apple Vision and writes a transparent PNG.
// Build: swiftc -O tools/vision/remove-bg.swift -o bin/remove-bg
import CoreImage
import Foundation
import ImageIO
import Vision

func fail(_ message: String) -> Never {
  FileHandle.standardError.write(Data((message + "\n").utf8))
  exit(1)
}

let arguments = CommandLine.arguments
guard arguments.count == 3 else { fail("usage: remove-bg <input> <output.png>") }

guard let source = CGImageSourceCreateWithURL(URL(fileURLWithPath: arguments[1]) as CFURL, nil),
  let image = CGImageSourceCreateImageAtIndex(source, 0, nil)
else { fail("cannot read image") }

let properties = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [CFString: Any]
let orientationValue = properties?[kCGImagePropertyOrientation] as? UInt32 ?? 1
let handler = VNImageRequestHandler(
  cgImage: image, orientation: CGImagePropertyOrientation(rawValue: orientationValue) ?? .up)
let request = VNGenerateForegroundInstanceMaskRequest()

do { try handler.perform([request]) } catch { fail("vision: \(error)") }
guard let observation = request.results?.first, !observation.allInstances.isEmpty else {
  fail("no foreground found")
}

let maskedBuffer: CVPixelBuffer
do {
  maskedBuffer = try observation.generateMaskedImage(
    ofInstances: observation.allInstances, from: handler, croppedToInstancesExtent: false)
} catch { fail("mask: \(error)") }

guard let colorSpace = CGColorSpace(name: CGColorSpace.sRGB) else { fail("no sRGB colour space") }
do {
  try CIContext().writePNGRepresentation(
    of: CIImage(cvPixelBuffer: maskedBuffer), to: URL(fileURLWithPath: arguments[2]), format: .RGBA8,
    colorSpace: colorSpace)
} catch { fail("write: \(error)") }
