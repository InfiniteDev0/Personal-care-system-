package com.dewlane.api.ml;

import com.dewlane.api.config.MlProperties;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

/**
 * The kitchen's phone line to the smart waiter (the Python AI server in ml/api).
 *
 * Every question returns an Optional: the answer when Python replied, EMPTY when it didn't
 * (switched off, too slow, wrong key, models not trained). The caller then serves its fallback
 * (best sellers, "same department" items...), so the shop never breaks because of the AI.
 *
 *   quick line    shop pages: connect 1 s, answer 2 s. A slow answer counts as no answer.
 *   patient line  admin jobs (rescoring everyone): up to 90 s.
 *   break         after a failure, shop pages skip the AI for 30 s, so they don't all wait for the same
 *                 timeout ("the waiter is on a break: serve the best sellers"). Admin buttons still try.
 *   signature     every call carries X-Dewlane-Auth (MlSignature), made with ML_API_KEY; the key
 *                 itself is never sent.
 */
@Slf4j
@Service
public class MlClient {

    private static final ParameterizedTypeReference<Map<String, Object>> JSON = new ParameterizedTypeReference<>() {
    };

    private final MlProperties props;
    private final RestClient quick;
    private final RestClient patient;

    private volatile Instant onBreakUntil = Instant.EPOCH;
    private volatile String lastProblem;
    private volatile Instant lastProblemAt;

    public MlClient(MlProperties props) {
        this.props = props;
        this.quick = line(props.readTimeout());
        this.patient = line(props.batchTimeout());
        if (!props.configured()) {
            log.warn("ML_API_KEY is not set in .env: the shop will show best sellers instead of AI picks");
        }
    }

    private RestClient line(Duration answerWithin) {
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(props.connectTimeout());
        factory.setReadTimeout(answerWithin);
        return RestClient.builder()
                .baseUrl(props.baseUrl())
                .requestFactory(factory)
                .defaultHeader(HttpHeaders.ACCEPT, MediaType.APPLICATION_JSON_VALUE)
                .requestInterceptors(list -> {
                    if (props.configured()) list.add(new MlSignature(props.apiKey(), Clock.systemUTC()));
                })
                .build();
    }

    // ---- the questions the kitchen can ask ------------------------------------------------------

    /** "Recommended For You" for one customer (a shop page: quick line). */
    public Optional<MlDto.Recommendations> recommendations(long userId, int k) {
        return ask("recommendations for customer " + userId, false, quick, c -> c.post().uri("/get-recommendations")
                .contentType(MediaType.APPLICATION_JSON).body(Map.of("user_id", userId, "k", k))
                .retrieve().body(MlDto.Recommendations.class));
    }

    /** "You may also like" for one product (a shop page: quick line). */
    public Optional<MlDto.Similar> similar(String productId, int k) {
        return ask("similar items for " + productId, false, quick, c -> c.get()
                .uri(u -> u.path("/similar-items").queryParam("product_id", productId).queryParam("k", k).build())
                .retrieve().body(MlDto.Similar.class));
    }

    /** Churn risk for every customer with at least one order. */
    public Optional<MlDto.ChurnBatch> predictChurnForEveryone() {
        return ask("churn predictions", true, patient, c -> c.post().uri("/predict-churn")
                .contentType(MediaType.APPLICATION_JSON).body(Map.of())
                .retrieve().body(MlDto.ChurnBatch.class));
    }

    /** Ask Python to re-read the databases (new orders, new clicks) and reload its models. */
    public Optional<Map<String, Object>> refresh() {
        return ask("refresh", true, patient, c -> c.post().uri("/refresh").retrieve().body(JSON));
    }

    /** The scorecards written by `pnpm ml:train` (for Model Health). */
    public Optional<Map<String, Object>> modelMetrics() {
        return ask("model metrics", true, quick, c -> c.get().uri("/model-metrics").retrieve().body(JSON));
    }

    /** Start retraining both models on the AI server. Its answer is the job's state (also when one is already running). */
    public Optional<MlDto.TrainingStatus> startTraining() {
        return ask("start training", true, quick, c -> c.post().uri("/train").retrieve()
                .onStatus(s -> s.value() == 409, (req, res) -> { })      // already training: the body says so
                .body(MlDto.TrainingStatus.class));
    }

    public Optional<MlDto.TrainingStatus> trainingStatus() {
        return ask("training status", true, quick, c -> c.get().uri("/train/status").retrieve().body(MlDto.TrainingStatus.class));
    }

    /** Is the waiter there, and are his models loaded? (the open /health endpoint) */
    public Optional<Map<String, Object>> health() {
        return ask("health", true, quick, c -> c.get().uri("/health").retrieve().body(JSON));
    }

    /** For the admin: is the key set, is the line on a break, and what went wrong last. */
    public Status status() {
        return new Status(props.configured(), props.baseUrl(), Instant.now().isBefore(onBreakUntil), lastProblem, lastProblemAt);
    }

    public record Status(boolean configured, String url, boolean onBreak, String lastProblem, Instant lastProblemAt) {
    }

    // ---- the one place that makes every call safe ------------------------------------------------

    /**
     * Makes one call. Any failure becomes Optional.empty() plus ONE clear log line.
     * @param adminCall true when someone pressed a button on purpose: try even during a break.
     */
    private <T> Optional<T> ask(String what, boolean adminCall, RestClient line, Function<RestClient, T> call) {
        if (!props.configured()) return Optional.empty();
        if (!adminCall && Instant.now().isBefore(onBreakUntil)) return Optional.empty();
        long started = System.nanoTime();
        try {
            T answer = call.apply(line);
            if (lastProblem != null) {
                log.info("The AI server is answering again");
                lastProblem = null;
            }
            log.debug("AI {} answered in {} ms", what, (System.nanoTime() - started) / 1_000_000);
            return Optional.ofNullable(answer);
        } catch (RestClientResponseException e) {
            int code = e.getStatusCode().value();
            if (code == 401) {
                problem(what, "the AI server refused our signature: ML_API_KEY in .env must match the Python server's, and both clocks must be right");
            } else if (code == 404) {
                log.debug("The AI has no answer for {} (404)", what);   // e.g. a product added after training
            } else if (code == 503) {
                problem(what, "the AI server is up but its models aren't loaded (run pnpm ml:train): " + message(e));
            } else if (code >= 500) {
                problem(what, "the AI server failed with " + code);
            } else {
                log.warn("The AI server refused {} ({}): {}", what, code, message(e));
            }
        } catch (RestClientException e) {
            problem(what, "the AI server didn't answer at " + props.baseUrl() + " (is pnpm dev:ml running?)");
        }
        return Optional.empty();
    }

    private void problem(String what, String why) {
        boolean firstTime = !why.equals(lastProblem);
        lastProblem = why;
        lastProblemAt = Instant.now();
        onBreakUntil = Instant.now().plus(props.pauseAfterError());
        if (firstTime) {
            log.warn("No AI answer for {}: {}. Using fallbacks for {} s.", what, why, props.pauseAfterError().toSeconds());
        }
    }

    private static String message(RestClientResponseException e) {
        String body = e.getResponseBodyAsString();
        return body.length() > 200 ? body.substring(0, 200) : body;
    }
}
