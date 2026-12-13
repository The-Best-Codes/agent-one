import AppKit
import CoreImage

let width: CGFloat = 660
let height: CGFloat = 400
let scale: CGFloat = 2
let appCenter = CGPoint(x: 180, y: 170)
let folderCenter = CGPoint(x: 480, y: 170)
let midX = (appCenter.x + folderCenter.x) / 2

let outputPath = CommandLine.arguments.count > 1
    ? CommandLine.arguments[1]
    : "src-tauri/dmg/background.png"

func rgb(_ hex: UInt32, _ alpha: CGFloat = 1) -> NSColor {
    NSColor(
        srgbRed: CGFloat((hex >> 16) & 0xff) / 255,
        green: CGFloat((hex >> 8) & 0xff) / 255,
        blue: CGFloat(hex & 0xff) / 255,
        alpha: alpha
    )
}

let ink = rgb(0x0F172A)
let soft = rgb(0x475569)
let faint = rgb(0x94A3B8)
let srgb = CGColorSpace(name: CGColorSpace.sRGB)!

let rep = NSBitmapImageRep(
    bitmapDataPlanes: nil,
    pixelsWide: Int(width * scale),
    pixelsHigh: Int(height * scale),
    bitsPerSample: 8,
    samplesPerPixel: 4,
    hasAlpha: true,
    isPlanar: false,
    colorSpaceName: .deviceRGB,
    bytesPerRow: 0,
    bitsPerPixel: 0
)!
rep.size = NSSize(width: width, height: height)

NSGraphicsContext.saveGraphicsState()
NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
let ctx = NSGraphicsContext.current!.cgContext
ctx.translateBy(x: 0, y: height)
ctx.scaleBy(x: 1, y: -1)

let base = CGGradient(
    colorsSpace: srgb,
    colors: [rgb(0xF8FAFC).cgColor, rgb(0xF1F5F9).cgColor] as CFArray,
    locations: [0, 1]
)!
ctx.drawLinearGradient(base, start: .zero, end: CGPoint(x: 0, y: height), options: [])

let glowCenter = CGPoint(x: midX, y: appCenter.y)
let glowStretch: CGFloat = 1.65
let glowRadius: CGFloat = 190

let glow = CGGradient(
    colorsSpace: srgb,
    colors: [
        rgb(0x1D4ED8, 1).cgColor,
        rgb(0x2563EB, 0.85).cgColor,
        rgb(0x3B82F6, 0.55).cgColor,
        rgb(0x93C5FD, 0.28).cgColor,
        rgb(0xDBEAFE, 0).cgColor,
    ] as CFArray,
    locations: [0, 0.25, 0.52, 0.78, 1]
)!
ctx.saveGState()
ctx.translateBy(x: glowCenter.x, y: glowCenter.y)
ctx.scaleBy(x: glowStretch, y: 1)
ctx.drawRadialGradient(glow, startCenter: .zero, startRadius: 0, endCenter: .zero, endRadius: glowRadius, options: [])
ctx.restoreGState()

let dotSpacing: CGFloat = 5
var dotY = dotSpacing / 2
while dotY < height {
    var dotX = dotSpacing / 2
    while dotX < width {
        let dx = (dotX - glowCenter.x) / glowStretch
        let dy = dotY - glowCenter.y
        let r = hypot(dx, dy) / glowRadius
        if r < 1 {
            let alpha = 0.55 * sin(r * .pi) * (1 - r * 0.4)
            ctx.setFillColor(NSColor.white.withAlphaComponent(alpha).cgColor)
            ctx.fillEllipse(in: CGRect(x: dotX - 0.55, y: dotY - 0.55, width: 1.1, height: 1.1))
        }
        dotX += dotSpacing
    }
    dotY += dotSpacing
}

let cursorURL = URL(fileURLWithPath: "/System/Library/Frameworks/ApplicationServices.framework/Versions/A/Frameworks/HIServices.framework/Versions/A/Resources/cursors/macos27/closedhand/cursor.pdf")
let cursor = NSImage(contentsOf: cursorURL)!
let cursorScale: CGFloat = 3.2
let cursorSide = cursor.size.width * cursorScale
let handSize = CGSize(width: 64, height: 64)

func handImage() -> CIImage {
    let pixelsWide = Int(handSize.width * scale)
    let pixelsHigh = Int(handSize.height * scale)
    let bitmap = CGContext(
        data: nil, width: pixelsWide, height: pixelsHigh, bitsPerComponent: 8, bytesPerRow: 0,
        space: srgb, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
    )!
    bitmap.scaleBy(x: scale, y: scale)
    bitmap.setShadow(
        offset: CGSize(width: 0, height: -1 * cursorScale),
        blur: 2 * cursorScale,
        color: NSColor.black.withAlphaComponent(0.45).cgColor
    )
    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current = NSGraphicsContext(cgContext: bitmap, flipped: false)
    cursor.draw(in: NSRect(
        x: handSize.width / 2 - 0.475 * cursorSide,
        y: handSize.height / 2 - 0.435 * cursorSide,
        width: cursorSide,
        height: cursorSide
    ))
    NSGraphicsContext.restoreGraphicsState()
    return CIImage(cgImage: bitmap.makeImage()!)
}

let sharpHand = handImage()
let ciContext = CIContext(options: [.workingColorSpace: srgb])

func drawHand(center: CGPoint, wash: CGFloat, alpha: CGFloat, blur: CGFloat, angle: CGFloat) {
    var image = sharpHand
    if wash > 0 {
        image = image.applyingFilter("CIColorMatrix", parameters: [
            "inputRVector": CIVector(x: 1 - wash, y: 0, z: 0, w: 0),
            "inputGVector": CIVector(x: 0, y: 1 - wash, z: 0, w: 0),
            "inputBVector": CIVector(x: 0, y: 0, z: 1 - wash, w: 0),
            "inputBiasVector": CIVector(x: wash, y: wash, z: wash, w: 0),
        ])
    }
    if blur > 0 {
        image = image.clampedToExtent()
            .applyingGaussianBlur(sigma: Double(blur * scale))
            .cropped(to: sharpHand.extent)
    }
    let cgImage = ciContext.createCGImage(image, from: sharpHand.extent)!
    let rect = CGRect(
        x: center.x - handSize.width / 2,
        y: center.y - handSize.height / 2,
        width: handSize.width,
        height: handSize.height
    )
    ctx.saveGState()
    ctx.setAlpha(alpha)
    ctx.interpolationQuality = .high
    ctx.translateBy(x: center.x, y: center.y)
    ctx.rotate(by: angle * .pi / 180)
    ctx.translateBy(x: -rect.width / 2, y: rect.height / 2)
    ctx.scaleBy(x: 1, y: -1)
    ctx.draw(cgImage, in: CGRect(origin: .zero, size: rect.size))
    ctx.restoreGState()
}

let trailStart = CGPoint(x: midX - 70, y: appCenter.y + 20)
let trailEnd = CGPoint(x: midX + 70, y: appCenter.y + 20)
let trailControl = CGPoint(x: midX, y: appCenter.y - 66)
func trailPoint(_ t: CGFloat) -> CGPoint {
    let u = 1 - t
    return CGPoint(
        x: u * u * trailStart.x + 2 * u * t * trailControl.x + t * t * trailEnd.x,
        y: u * u * trailStart.y + 2 * u * t * trailControl.y + t * t * trailEnd.y
    )
}

let trail: [(t: CGFloat, wash: CGFloat, alpha: CGFloat, blur: CGFloat, angle: CGFloat)] = [
    (1, 0.78, 0.45, 2.4, 10),
    (0.67, 0.62, 0.62, 1.6, 2),
    (0.34, 0.4, 0.82, 0.8, -6),
    (0, 0, 1, 0, -14),
]
for step in trail {
    drawHand(center: trailPoint(step.t), wash: step.wash, alpha: step.alpha, blur: step.blur, angle: step.angle)
}

let interURL = URL(fileURLWithPath: "node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2")
let interDescriptor = (CTFontManagerCreateFontDescriptorsFromData(try! Data(contentsOf: interURL) as CFData) as! [CTFontDescriptor])[0]
let weightAxis = 0x77676874

func font(_ size: CGFloat, _ weight: CGFloat) -> NSFont {
    let descriptor = CTFontDescriptorCreateCopyWithVariation(interDescriptor, weightAxis as CFNumber, weight)
    return CTFontCreateWithFontDescriptor(descriptor, size, nil) as NSFont
}

func text(_ string: String, _ font: NSFont, _ color: NSColor, tracking: CGFloat = 0) -> NSAttributedString {
    NSAttributedString(string: string, attributes: [.font: font, .foregroundColor: color, .kern: tracking])
}

func drawText(_ string: NSAttributedString, at origin: CGPoint) {
    let textHeight = string.size().height
    NSGraphicsContext.saveGraphicsState()
    let flip = NSAffineTransform()
    flip.translateX(by: origin.x, yBy: origin.y + textHeight)
    flip.scaleX(by: 1, yBy: -1)
    flip.concat()
    string.draw(at: .zero)
    NSGraphicsContext.restoreGraphicsState()
}

enum Piece {
    case words(NSAttributedString)
    case key(NSAttributedString)
    case gap(CGFloat)
}

let keyPadding: CGFloat = 7
let keyHeight: CGFloat = 22

func pieceWidth(_ piece: Piece) -> CGFloat {
    switch piece {
    case .words(let s): return s.size().width
    case .key(let s): return max(keyHeight, s.size().width + keyPadding * 2)
    case .gap(let width): return width
    }
}

func drawLine(_ pieces: [Piece], centerY: CGFloat) {
    let total = pieces.map(pieceWidth).reduce(0, +)
    var x = midX - total / 2
    for piece in pieces {
        let w = pieceWidth(piece)
        switch piece {
        case .words(let s):
            drawText(s, at: CGPoint(x: x, y: centerY - s.size().height / 2))
        case .key(let s):
            let rect = CGRect(x: x, y: centerY - keyHeight / 2, width: w, height: keyHeight)
            let path = CGPath(roundedRect: rect, cornerWidth: 6, cornerHeight: 6, transform: nil)
            ctx.saveGState()
            ctx.setFillColor(rgb(0xCBD5E1).cgColor)
            ctx.addPath(CGPath(roundedRect: rect.offsetBy(dx: 0, dy: 2), cornerWidth: 6, cornerHeight: 6, transform: nil))
            ctx.fillPath()
            ctx.setFillColor(NSColor.white.cgColor)
            ctx.addPath(path)
            ctx.fillPath()
            ctx.setStrokeColor(rgb(0xCBD5E1).cgColor)
            ctx.setLineWidth(1)
            ctx.addPath(CGPath(roundedRect: rect.insetBy(dx: 0.5, dy: 0.5), cornerWidth: 5.5, cornerHeight: 5.5, transform: nil))
            ctx.strokePath()
            ctx.restoreGState()
            let size = s.size()
            drawText(s, at: CGPoint(x: rect.midX - size.width / 2, y: rect.midY - size.height / 2))
        case .gap:
            break
        }
        x += w
    }
}

let heading = font(17, 600)
let body = font(13, 400)
let bodyBold = font(13, 600)
let keyFont = font(12, 500)

drawLine([
    .words(text("Drag AgentOne into the Applications folder", heading, ink, tracking: -0.2)),
], centerY: 44)

let typeAgentOne = NSMutableAttributedString(attributedString: text("and type ", body, soft))
typeAgentOne.append(text("AgentOne", bodyBold, ink))

drawLine([
    .words(text("Then press", body, soft)),
    .gap(8),
    .key(text("⌘", keyFont, ink)),
    .gap(4),
    .key(text("space", keyFont, ink)),
    .gap(8),
    .words(typeAgentOne),
], centerY: 300)

drawLine([
    .words(text("GET READY TO NEVER DO BORING WORK AGAIN", font(9.5, 500), faint, tracking: 1.6)),
], centerY: 342)

NSGraphicsContext.restoreGraphicsState()

let data = rep.representation(using: .png, properties: [:])!
try! data.write(to: URL(fileURLWithPath: outputPath))
