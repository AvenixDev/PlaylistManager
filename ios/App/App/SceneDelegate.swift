import UIKit
import MediaPlayer
import Capacitor

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = PlaylistViewController()
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}
@objc(AppleLibraryPlugin)
public class AppleLibraryPlugin: CAPPlugin, CAPBridgedPlugin {

    public let identifier = "AppleLibraryPlugin"
    public let jsName = "AppleLibrary"

    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(
            name: "inspectLibrary",
            returnType: CAPPluginReturnPromise
        )
    ]

    @objc func inspectLibrary(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            MPMediaLibrary.requestAuthorization { status in
                DispatchQueue.main.async {
                    guard status == .authorized else {
                        call.reject("Music library access not granted.")
                        return
                    }

                    let songs = MPMediaQuery.songs().items ?? []

                    call.resolve([
                        "authorized": true,
                        "count": songs.count
                    ])
                }
            }
        }
    }
}
class PlaylistViewController: CAPBridgeViewController {

    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        bridge?.registerPluginInstance(AppleLibraryPlugin())
    }
}
