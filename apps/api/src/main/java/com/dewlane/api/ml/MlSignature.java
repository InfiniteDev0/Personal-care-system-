package com.dewlane.api.ml;

import java.io.IOException;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.time.Clock;
import java.util.HexFormat;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.http.HttpRequest;
import org.springframework.http.client.ClientHttpRequestExecution;
import org.springframework.http.client.ClientHttpRequestInterceptor;
import org.springframework.http.client.ClientHttpResponse;

/**
 * Proves to the AI server that a call really comes from this API, without ever sending ML_API_KEY.
 *
 * Adds one header:   X-Dewlane-Auth: t=<unix seconds>,v1=<HMAC-SHA256 hex>
 * The HMAC (keyed with ML_API_KEY) covers "t.METHOD.path?query.sha256(body)", so an edited request
 * no longer matches and an old one is refused after 5 minutes. ml/api/security.py checks it the same
 * way: change one, change both.
 */
public final class MlSignature implements ClientHttpRequestInterceptor {

    public static final String HEADER = "X-Dewlane-Auth";

    private final byte[] key;
    private final Clock clock;

    public MlSignature(String apiKey, Clock clock) {
        this.key = apiKey.getBytes(StandardCharsets.UTF_8);
        this.clock = clock;
    }

    @Override
    public ClientHttpResponse intercept(HttpRequest request, byte[] body, ClientHttpRequestExecution execution) throws IOException {
        request.getHeaders().set(HEADER, header(request.getMethod().name(), request.getURI(), body));
        return execution.execute(request, body);
    }

    /** The full header value for one request. */
    String header(String method, URI uri, byte[] body) {
        String t = Long.toString(clock.instant().getEpochSecond());
        String target = uri.getRawPath() + (uri.getRawQuery() == null ? "" : "?" + uri.getRawQuery());
        return "t=" + t + ",v1=" + hmac(t + "." + method + "." + target + "." + sha256(body));
    }

    private String hmac(String message) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(key, "HmacSHA256"));
            return HexFormat.of().formatHex(mac.doFinal(message.getBytes(StandardCharsets.UTF_8)));
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("This Java has no HMAC-SHA256", e);
        }
    }

    private static String sha256(byte[] body) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(body));
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("This Java has no SHA-256", e);
        }
    }
}
