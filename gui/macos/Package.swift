// swift-tools-version: 5.10
import PackageDescription

let package = Package(
    name: "JarvisCodeDesktop",
    platforms: [.macOS(.v13)],
    products: [
        .executable(name: "JarvisCodeDesktop", targets: ["JarvisCodeApp"]),
    ],
    targets: [
        .executableTarget(
            name: "JarvisCodeApp",
            resources: [.copy("Resources/renderer")]
        ),
    ]
)
