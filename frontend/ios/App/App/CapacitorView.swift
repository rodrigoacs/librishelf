import SwiftUI
import Capacitor

/// O iPhone não tem botão voltar: deslizar da borda esquerda volta uma tela.
/// https://developer.apple.com/documentation/webkit/wkwebview/allowsbackforwardnavigationgestures
final class MainViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        webView?.allowsBackForwardNavigationGestures = true
    }
}

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        MainViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}
