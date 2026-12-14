package com.nuvio.tv.ui.screens.player

import androidx.media3.common.util.UnstableApi
import androidx.media3.datasource.DataSource
import androidx.media3.datasource.DefaultDataSource
import androidx.media3.datasource.okhttp.OkHttpDataSource
import com.nuvio.tv.core.network.IPv4FirstDns
import com.nuvio.tv.core.network.PlaybackSocketFactory
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.Interceptor
import okhttp3.OkHttpClient
import okhttp3.Protocol
import okhttp3.Request
import okhttp3.Response
import java.net.HttpURLConnection
import java.net.URL
import java.security.SecureRandom
import java.security.cert.X509Certificate
import java.util.Collections
import java.util.Locale
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.TimeUnit
import javax.net.ssl.HostnameVerifier
import javax.net.ssl.HttpsURLConnection
import javax.net.ssl.SSLContext
import javax.net.ssl.SSLException
import javax.net.ssl.TrustManager
import javax.net.ssl.X509TrustManager

internal object PlayerPlaybackNetworking {
    private const val LOOPBACK_READ_TIMEOUT_SECONDS = 65L

    private val trustAllManager = object : X509TrustManager {
        override fun checkClientTrusted(chain: Array<out X509Certificate>?, authType: String?) = Unit

        override fun checkServerTrusted(chain: Array<out X509Certificate>?, authType: String?) = Unit

        override fun getAcceptedIssuers(): Array<X509Certificate> = emptyArray()
    }

    private val playbackHostnameVerifier = HostnameVerifier { _, _ -> true }

    internal const val FALLBACK_USER_AGENT = "NuvioPlayer/1.0"
    internal val UA_REJECTION_CODES = setOf(428, 403)
    private const val FALLBACK_UA_HOSTS_MAX = 64

    /**
     * Hosts that rejected a browser (Mozilla) User-Agent with 428/403 and accepted
     * [FALLBACK_USER_AGENT]. Kept in memory only (never persisted) so later range/segment
     * requests and MPV loads skip the failing browser-UA attempt. Bounded in size.
     */
    private val fallbackUaHosts: MutableSet<String> =
        Collections.newSetFromMap(ConcurrentHashMap<String, Boolean>())

    private object FallbackUserAgentTag

    internal val userAgentFallbackInterceptor: Interceptor = UserAgentFallbackInterceptor()

    private val sslContext: SSLContext by lazy {
        SSLContext.getInstance("TLS").apply {
            init(null, arrayOf<TrustManager>(trustAllManager), SecureRandom())
        }
    }

    /**
     * Fallback OkHttpClient equipped with trust-all SSL configuration for self-signed
     * or untrusted local media servers (e.g. self-signed WebDAV / Plex / Jellyfin).
     */
    internal val trustAllPlaybackHttpClient: OkHttpClient by lazy {
        val dispatcher = okhttp3.Dispatcher().apply {
            maxRequests = 64
            maxRequestsPerHost = 32
        }
        OkHttpClient.Builder()
            .dispatcher(dispatcher)
            .dns(IPv4FirstDns())
            .socketFactory(PlaybackSocketFactory)
            .eventListenerFactory(PlaybackConnectionEvents)
            .sslSocketFactory(sslContext.socketFactory, trustAllManager)
            .hostnameVerifier(playbackHostnameVerifier)
            .protocols(listOf(okhttp3.Protocol.HTTP_1_1))
            .connectTimeout(15, TimeUnit.SECONDS)
            .readTimeout(15, TimeUnit.SECONDS)
            .writeTimeout(15, TimeUnit.SECONDS)
            .followRedirects(true)
            .followSslRedirects(true)
            .retryOnConnectionFailure(true)
            .build()
    }

    /**
     * Primary OkHttpClient using standard system SSL certificates and full SNI support.
     * Includes an automatic fallback to [trustAllPlaybackHttpClient] if an [SSLException]
     * occurs on self-signed local media servers.
     */
    internal val playbackHttpClient: OkHttpClient by lazy {
        val dispatcher = okhttp3.Dispatcher().apply {
            maxRequests = 64
            maxRequestsPerHost = 32
        }
        OkHttpClient.Builder()
            .dispatcher(dispatcher)
            .dns(IPv4FirstDns())
            .socketFactory(PlaybackSocketFactory)
            .eventListenerFactory(PlaybackConnectionEvents)
            .protocols(listOf(okhttp3.Protocol.HTTP_1_1))
            .connectTimeout(15, TimeUnit.SECONDS)
            .readTimeout(15, TimeUnit.SECONDS)
            .writeTimeout(15, TimeUnit.SECONDS)
            .followRedirects(true)
            .followSslRedirects(true)
            .retryOnConnectionFailure(true)
            .addInterceptor(userAgentFallbackInterceptor)
            .addInterceptor { chain ->
                val request = chain.request()
                try {
                    chain.proceed(request)
                } catch (e: SSLException) {
                    // Fallback to trust-all client if standard system SSL fails (e.g. self-signed local server)
                    trustAllPlaybackHttpClient.newCall(request).execute()
                }
            }
            .build()
    }

    internal fun isBrowserUserAgent(userAgent: String?): Boolean =
        userAgent?.trim()?.startsWith("Mozilla/", ignoreCase = true) == true

    internal fun effectiveUserAgent(headers: Map<String, String>): String =
        headers.entries
            .firstOrNull { it.key.equals("User-Agent", ignoreCase = true) && it.value.isNotBlank() }
            ?.value
            ?.trim()
            ?: PlayerMediaSourceFactory.DEFAULT_USER_AGENT

    internal fun withFallbackUserAgent(headers: Map<String, String>): Map<String, String> {
        val updated = LinkedHashMap<String, String>(headers.size + 1)
        headers.forEach { (key, value) ->
            if (!key.equals("User-Agent", ignoreCase = true)) {
                updated[key] = value
            }
        }
        updated["User-Agent"] = FALLBACK_USER_AGENT
        return updated
    }

    internal fun shouldRetryWithFallbackUserAgent(
        httpStatus: Int?,
        headers: Map<String, String>,
        alreadyRetried: Boolean
    ): Boolean = !alreadyRetried &&
        httpStatus in UA_REJECTION_CODES &&
        isBrowserUserAgent(effectiveUserAgent(headers))

    internal fun resolvePlaybackHeadersForUrl(
        url: String,
        headers: Map<String, String>
    ): Map<String, String> {
        if (!isFallbackUserAgentHost(url)) return headers
        if (!isBrowserUserAgent(effectiveUserAgent(headers))) return headers
        return withFallbackUserAgent(headers)
    }

    internal fun isFallbackUserAgentHost(url: String): Boolean {
        val host = url.toHttpUrlOrNull()?.host?.lowercase(Locale.ROOT) ?: return false
        return host in fallbackUaHosts
    }

    internal fun rememberFallbackUserAgentHost(url: String) {
        val host = url.toHttpUrlOrNull()?.host?.lowercase(Locale.ROOT) ?: return
        rememberFallbackUserAgentHostName(host)
    }

    private fun rememberFallbackUserAgentHostName(host: String) {
        if (isLoopbackHost(host)) return
        if (fallbackUaHosts.size >= FALLBACK_UA_HOSTS_MAX) fallbackUaHosts.clear()
        fallbackUaHosts.add(host)
    }

    private fun isLoopbackHost(host: String): Boolean =
        host == "localhost" || host == "127.0.0.1" || host == "::1" || host == "[::1]"

    internal fun clearFallbackUserAgentHostsForTest() {
        fallbackUaHosts.clear()
    }

    private fun withFallbackUserAgent(request: Request): Request =
        request.newBuilder()
            .header("User-Agent", FALLBACK_USER_AGENT)
            .tag(FallbackUserAgentTag::class.java, FallbackUserAgentTag)
            .build()

    internal class UserAgentFallbackInterceptor : Interceptor {
        override fun intercept(chain: Interceptor.Chain): Response {
            val request = chain.request()
            val initialUa = request.header("User-Agent")
            val initialHost = request.url.host.lowercase(Locale.ROOT)
            if (isBrowserUserAgent(initialUa) && initialHost in fallbackUaHosts) {
                val cachedResponse = chain.proceed(withFallbackUserAgent(request))
                if (cachedResponse.code !in UA_REJECTION_CODES) {
                    return cachedResponse
                }
                fallbackUaHosts.remove(initialHost)
                cachedResponse.close()
                return chain.proceed(request)
            }

            val response = chain.proceed(request)
            val sentUa = initialUa ?: response.networkResponse?.request?.header("User-Agent")
            if (response.code !in UA_REJECTION_CODES || !isBrowserUserAgent(sentUa)) {
                return response
            }

            val rejectedHost = response.request.url.host.lowercase(Locale.ROOT)
            response.close()
            val retry = chain.proceed(withFallbackUserAgent(request))
            if (retry.isSuccessful) {
                rememberFallbackUserAgentHostName(rejectedHost)
            }
            return retry
        }
    }

    fun createHttpClient(
        defaultHeaders: Map<String, String> = emptyMap(),
        useLongReadTimeout: Boolean = false
    ): OkHttpClient {
        val builder = playbackHttpClient.newBuilder()
        if (useLongReadTimeout) {
            builder.readTimeout(LOOPBACK_READ_TIMEOUT_SECONDS, TimeUnit.SECONDS)
        }
        val proxyHeaders = defaultHeaders.filterKeys { key ->
            !key.equals("Range", ignoreCase = true)
        }
        if (proxyHeaders.isNotEmpty()) {
            builder.addNetworkInterceptor { chain ->
                val request = chain.request()
                val next = request.newBuilder()
                val usingFallbackUa = request.tag(FallbackUserAgentTag::class.java) != null
                for ((key, value) in proxyHeaders) {
                    if (usingFallbackUa && key.equals("User-Agent", ignoreCase = true)) continue
                    next.header(key, value)
                }
                chain.proceed(next.build())
            }
        }
        return builder
            .let { NuvioExoPlayerPerformanceHelper.applyNetworkOptimizations(it) }
            .build()
    }

    @UnstableApi
    fun createHttpDataSourceFactory(
        defaultHeaders: Map<String, String> = emptyMap(),
        useLongReadTimeout: Boolean = false
    ): DataSource.Factory {
        val requestHeaders = defaultHeaders.mapNotNull { (rawKey, rawValue) ->
            val key = rawKey.trim()
            val value = rawValue.trim()
            if (key.isEmpty() || value.isEmpty() || key.equals("Range", ignoreCase = true)) {
                null
            } else {
                key to value
            }
        }.toMap()
        val client = createHttpClient(requestHeaders, useLongReadTimeout)
        val httpFactory = OkHttpDataSource.Factory(client).apply {
            setDefaultRequestProperties(requestHeaders)
            if (requestHeaders.none { it.key.equals("User-Agent", ignoreCase = true) }) {
                setUserAgent(PlayerMediaSourceFactory.DEFAULT_USER_AGENT)
            }
        }
        return LoggingDataSourceFactory(httpFactory, "HTTP")
    }

    @UnstableApi
    fun createDataSourceFactory(
        context: android.content.Context,
        defaultHeaders: Map<String, String> = emptyMap()
    ): DataSource.Factory {
        return DefaultDataSource.Factory(context, createHttpDataSourceFactory(defaultHeaders))
    }

    fun openConnection(
        url: String,
        headers: Map<String, String>,
        method: String,
        connectTimeoutMs: Int,
        readTimeoutMs: Int,
        range: String? = null
    ): HttpURLConnection {
        return (URL(url).openConnection() as HttpURLConnection).apply {
            instanceFollowRedirects = true
            connectTimeout = connectTimeoutMs
            readTimeout = readTimeoutMs
            requestMethod = method
            setRequestProperty("User-Agent", headers["User-Agent"] ?: PlayerMediaSourceFactory.DEFAULT_USER_AGENT)
            headers.forEach { (key, value) ->
                if (key.equals("Range", ignoreCase = true)) return@forEach
                if (key.equals("User-Agent", ignoreCase = true)) return@forEach
                setRequestProperty(key, value)
            }
            range?.let { setRequestProperty("Range", it) }
        }
    }
}
