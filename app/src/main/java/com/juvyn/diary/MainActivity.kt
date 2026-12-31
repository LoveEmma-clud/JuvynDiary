package com.juvyn.diary

import android.Manifest
import android.annotation.SuppressLint
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Bundle
import android.webkit.PermissionRequest
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewClientCompat

class MainActivity : ComponentActivity() {
    private var activeWebView: WebView? = null
    private var fileChooserCallback: android.webkit.ValueCallback<Array<Uri>>? = null
    private var pendingCameraRequest: PermissionRequest? = null

    private val imagePicker = registerForActivityResult(ActivityResultContracts.OpenMultipleDocuments()) { uris ->
        fileChooserCallback?.onReceiveValue(uris.takeIf { it.isNotEmpty() }?.toTypedArray())
        fileChooserCallback = null
    }

    private val cameraPermission = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        val request = pendingCameraRequest
        pendingCameraRequest = null
        if (granted && request != null) {
            val allowed = request.resources.filter { it == PermissionRequest.RESOURCE_VIDEO_CAPTURE }.toTypedArray()
            if (allowed.isNotEmpty()) request.grant(allowed) else request.deny()
        } else request?.deny()
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        requestHighRefreshRateIfSupported()
        // Draw edge-to-edge, then inset the WebView content so web UI never sits
        // underneath Android's status bar, display cutout, or navigation area.
        WindowCompat.setDecorFitsSystemWindows(window, false)
        WindowInsetsControllerCompat(window, window.decorView).apply {
            isAppearanceLightStatusBars = true
            isAppearanceLightNavigationBars = true
        }
        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()
        // Apply system-bar and display-cutout insets to a native parent container,
        // not to WebView itself. WebView can paint its document into its own padded
        // area on some Android versions, which allowed the page header under the status bar.
        val contentRoot = android.widget.FrameLayout(this).apply {
            setBackgroundColor(android.graphics.Color.parseColor("#fff7fa"))
            clipToPadding = true
        }
        val webView = WebView(this).apply {
            setBackgroundColor(android.graphics.Color.parseColor("#fff7fa"))
        }
        contentRoot.addView(
            webView,
            android.widget.FrameLayout.LayoutParams(
                android.view.ViewGroup.LayoutParams.MATCH_PARENT,
                android.view.ViewGroup.LayoutParams.MATCH_PARENT
            )
        )
        activeWebView = webView
        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = true
            mediaPlaybackRequiresUserGesture = true
        }
        webView.webViewClient = object : WebViewClientCompat() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest) =
                assetLoader.shouldInterceptRequest(request.url)

            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                // Keep the app inside its packaged origin; do not let remote pages inherit
                // the app's camera/file-picker capabilities.
                return request.url.scheme != "https" ||
                    request.url.host != "appassets.androidplatform.net"
            }
        }
        webView.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(
                webView: WebView,
                callback: android.webkit.ValueCallback<Array<Uri>>,
                params: FileChooserParams
            ): Boolean {
                if (webView.url?.startsWith("https://appassets.androidplatform.net/") != true) {
                    callback.onReceiveValue(null)
                    return false
                }
                fileChooserCallback?.onReceiveValue(null)
                fileChooserCallback = callback
                imagePicker.launch(arrayOf("image/*"))
                return true
            }

            override fun onPermissionRequest(request: PermissionRequest) {
                runOnUiThread {
                    if (request.origin.scheme != "https" ||
                        request.origin.host != "appassets.androidplatform.net" ||
                        !request.resources.contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE)) {
                        request.deny()
                    } else if (ContextCompat.checkSelfPermission(this@MainActivity, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                        request.grant(arrayOf(PermissionRequest.RESOURCE_VIDEO_CAPTURE))
                    } else {
                        pendingCameraRequest = request
                        cameraPermission.launch(Manifest.permission.CAMERA)
                    }
                }
            }
        }
        ViewCompat.setOnApplyWindowInsetsListener(contentRoot) { view, windowInsets ->
            val safeInsets = windowInsets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
            )
            // The WebView's actual viewport now begins below the status bar/cutout
            // and ends above navigation/system gesture areas on every Android API.
            view.setPadding(safeInsets.left, safeInsets.top, safeInsets.right, safeInsets.bottom)
            windowInsets
        }
        setContentView(contentRoot)
        ViewCompat.requestApplyInsets(contentRoot)
        webView.loadUrl("https://appassets.androidplatform.net/assets/web/index.html")
    }


    /**
     * Ask Android for the highest refresh rate supported by this display up to 120 Hz.
     * This is a preference only: Android, the display mode, thermal state, and battery
     * policy retain final control. PWA browsers on iOS use the system-selected cadence.
     */
    @Suppress("DEPRECATION")
    private fun requestHighRefreshRateIfSupported() {
        val display = windowManager.defaultDisplay
        val preferredRate = if (android.os.Build.VERSION.SDK_INT >= 23) {
            display.supportedModes
                .map { it.refreshRate }
                .filter { it <= 120f }
                .maxOrNull()
                ?: display.refreshRate.coerceAtMost(120f)
        } else {
            display.refreshRate.coerceAtMost(120f)
        }
        window.attributes = window.attributes.apply {
            preferredRefreshRate = preferredRate
        }
    }

    @Deprecated("Deprecated in Android API; retained for WebView navigation compatibility")
    override fun onBackPressed() {
        val webView = activeWebView
        if (webView?.canGoBack() == true) webView.goBack() else super.onBackPressed()
    }

    override fun onDestroy() {
        fileChooserCallback?.onReceiveValue(null)
        fileChooserCallback = null
        pendingCameraRequest?.deny()
        pendingCameraRequest = null
        activeWebView?.apply {
            stopLoading()
            webChromeClient = null
            webViewClient = WebViewClient()
            removeAllViews()
            destroy()
        }
        activeWebView = null
        super.onDestroy()
    }
}
