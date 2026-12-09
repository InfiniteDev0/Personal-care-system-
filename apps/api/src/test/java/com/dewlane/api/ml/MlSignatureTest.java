package com.dewlane.api.ml;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** The Java signature must be byte-for-byte what ml/api/security.py expects. */
class MlSignatureTest {

    private final MlSignature signer = new MlSignature("test-key",
            Clock.fixed(Instant.ofEpochSecond(1_700_000_000L), ZoneOffset.UTC));
    private final URI uri = URI.create("http://127.0.0.1:8002/similar-items?product_id=abc&k=4");
    private final byte[] body = "{\"user_id\":5}".getBytes(StandardCharsets.UTF_8);

    @Test
    @DisplayName("same answer as Python's sign() for the same request (worked out once with api.security.sign)")
    void matchesPython() {
        assertThat(signer.header("POST", uri, body))
                .isEqualTo("t=1700000000,v1=06e71a2b6876e585a126f5bdd4419344b022df49555ef885aad85f0be0de6d53");
    }

    @Test
    @DisplayName("any change to the request changes the signature, and the key is never in the header")
    void coversTheWholeRequest() {
        String original = signer.header("POST", uri, body);
        assertThat(signer.header("GET", uri, body)).isNotEqualTo(original);
        assertThat(signer.header("POST", URI.create("http://127.0.0.1:8002/similar-items?product_id=abc&k=5"), body)).isNotEqualTo(original);
        assertThat(signer.header("POST", uri, "{\"user_id\":6}".getBytes(StandardCharsets.UTF_8))).isNotEqualTo(original);
        assertThat(original).doesNotContain("test-key");
    }
}
