package com.dewlane.api.service.admin;

import com.dewlane.api.config.MlProperties;
import com.dewlane.api.dto.admin.ChurnRow;
import com.dewlane.api.dto.admin.ChurnSummary;
import com.dewlane.api.dto.admin.CustomerChurn;
import com.dewlane.api.dto.common.PageResponse;
import com.dewlane.api.exception.ApiException;
import com.dewlane.api.ml.MlClient;
import com.dewlane.api.ml.MlDto;
import com.dewlane.api.model.entity.ChurnPrediction;
import com.dewlane.api.model.entity.OfferStatus;
import com.dewlane.api.model.entity.RetentionOffer;
import com.dewlane.api.model.entity.RiskLevel;
import com.dewlane.api.model.entity.User;
import com.dewlane.api.repository.jpa.ChurnPredictionRepository;
import com.dewlane.api.repository.jpa.OrderRepository;
import com.dewlane.api.repository.jpa.RetentionOfferRepository;
import com.dewlane.api.repository.jpa.UserRepository;
import com.dewlane.api.service.Pricing;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Churn risk for the admin.
 *
 * A "scoring run" asks Python to re-read the shop, then to score every customer who has ordered,
 * and saves the answers in churn_predictions with one shared timestamp. The admin pages then read
 * MySQL only: fast, and still working when the AI server is switched off.
 *
 * Runs: automatically when the latest run is older than 6 hours (checked hourly, first 40 s after
 * start-up), or when the admin presses "Rescore now". Each finished run then hands over to auto
 * win-back (RetentionService), which does nothing while it is switched off.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ChurnService {

    /** Runs older than this are deleted (the latest run is what matters; a month shows the trend). */
    static final int KEEP_DAYS = 30;

    private final MlClient ml;
    private final MlProperties props;
    private final ChurnPredictionRepository predictions;
    private final UserRepository users;
    private final OrderRepository orders;
    private final RetentionOfferRepository offers;
    private final RetentionService retention;

    private final AtomicBoolean running = new AtomicBoolean();

    public record RunResult(boolean ok, String message, ChurnSummary summary) {
    }

    // ---- scoring ------------------------------------------------------------------------------

    @Scheduled(initialDelayString = "${app.ml.scoring-first-check:PT40S}", fixedDelayString = "${app.ml.scoring-check:PT1H}")
    public void scoreWhenStale() {
        if (!props.scoringEnabled() || !props.configured()) return;
        Optional<Instant> latest = predictions.latestRun();
        if (latest.isPresent() && latest.get().isAfter(Instant.now().minus(props.scoringMaxAge()))) return;
        RunResult r = runScoring();
        log.info("Scheduled churn scoring: {}", r.message());
    }

    /** One scoring run. Only one at a time; a second click while it runs just says so. */
    public RunResult runScoring() {
        if (!running.compareAndSet(false, true)) {
            return new RunResult(false, "A scoring run is already going. Give it a few seconds.", summary());
        }
        try {
            long started = System.nanoTime();
            if (ml.refresh().isEmpty()) return failed();
            MlDto.ChurnBatch batch = ml.predictChurnForEveryone().orElse(null);
            if (batch == null) return failed();

            Instant at = Instant.now().truncatedTo(ChronoUnit.MILLIS);
            Set<Long> known = users.findAllById(batch.predictions().stream().map(MlDto.Prediction::userId).toList())
                    .stream().map(User::getId).collect(Collectors.toSet());
            List<ChurnPrediction> rows = batch.predictions().stream()
                    .filter(p -> p.probability() != null && p.riskLevel() != null && known.contains(p.userId()))
                    .map(p -> toRow(p, batch.modelVersion(), at))
                    .toList();
            predictions.saveAll(rows);
            int removed = predictions.deleteOlderThan(at.minus(KEEP_DAYS, ChronoUnit.DAYS));
            ChurnSummary now = summary();
            ChurnSummary s = new ChurnSummary(now.scoredAt(), now.modelVersion(), now.scored(), now.high(), now.medium(),
                    now.low(), false);                                     // this run is finished
            log.info("Scored {} customers ({} HIGH) in {} ms; removed {} old rows", rows.size(), s.high(),
                    (System.nanoTime() - started) / 1_000_000, removed);
            int auto = retention.autoWinback(at);
            String extra = auto == 0 ? "" : " Auto win-back sent %d %s.".formatted(auto, auto == 1 ? "code" : "codes");
            return new RunResult(true, "Scored %d customers: %d high, %d medium, %d low risk."
                    .formatted(rows.size(), s.high(), s.medium(), s.low()) + extra, s);
        } finally {
            running.set(false);
        }
    }

    private RunResult failed() {
        String why = Optional.ofNullable(ml.status().lastProblem()).orElse("the AI server didn't answer");
        return new RunResult(false, "Couldn't score customers: " + why + ".", summary());
    }

    private static ChurnPrediction toRow(MlDto.Prediction p, String version, Instant at) {
        ChurnPrediction row = new ChurnPrediction();
        row.setUserId(p.userId());
        row.setProbability(BigDecimal.valueOf(p.probability()).setScale(4, RoundingMode.HALF_UP));
        row.setRiskLevel(RiskLevel.valueOf(p.riskLevel()));
        row.setTopFactors(p.reasons() == null ? List.of() : p.reasons().stream().map(ChurnService::sentence).toList());
        row.setModelVersion(version);
        row.setPredictedAt(at);
        return row;
    }

    /** Python's reason -> what the admin reads, e.g. "Days since last visit: 154 (typical 12)". */
    static String sentence(MlDto.Reason r) {
        return "%s: %s (typical %s)".formatted(r.label(), number(r.feature(), r.value()), number(r.feature(), r.typical()));
    }

    static String number(String feature, double v) {
        if (feature.endsWith("_rate") || feature.endsWith("_share")) return Math.round(v * 100) + "%";
        if (feature.equals("avg_order_value")) return String.format(Locale.ROOT, "KES %,d", Math.round(v));
        if (feature.contains("days") || Math.abs(v - Math.rint(v)) < 0.05) return String.valueOf(Math.round(v));
        return String.format(Locale.ROOT, "%.1f", v);
    }

    // ---- reading --------------------------------------------------------------------------------

    public ChurnSummary summary() {
        Optional<Instant> at = predictions.latestRun();
        if (at.isEmpty()) return new ChurnSummary(null, null, 0, 0, 0, 0, running.get());
        Map<RiskLevel, Long> counts = new EnumMap<>(RiskLevel.class);
        predictions.countByLevel(at.get()).forEach(r -> counts.put((RiskLevel) r[0], ((Number) r[1]).longValue()));
        long high = counts.getOrDefault(RiskLevel.HIGH, 0L), medium = counts.getOrDefault(RiskLevel.MEDIUM, 0L),
                low = counts.getOrDefault(RiskLevel.LOW, 0L);
        String version = predictions.findFirstByPredictedAt(at.get()).map(ChurnPrediction::getModelVersion).orElse(null);
        return new ChurnSummary(at.get(), version, high + medium + low, high, medium, low, running.get());
    }

    @Transactional(readOnly = true)
    public PageResponse<ChurnRow> list(String risk, String q, Integer page, Integer size) {
        int p = page == null || page < 0 ? 0 : page;
        int s = size == null || size < 1 ? 20 : Math.min(size, 100);
        RiskLevel level = parseLevel(risk);
        Optional<Instant> at = predictions.latestRun();
        if (at.isEmpty()) return PageResponse.of(List.of(), p, s, 0);

        var result = predictions.search(at.get(), level, q == null || q.isBlank() ? null : q.trim(), PageRequest.of(p, s));
        List<Long> ids = result.getContent().stream().map(r -> ((ChurnPrediction) r[0]).getUserId()).toList();
        Map<Long, Object[]> totals = new HashMap<>();
        Map<Long, RetentionOffer> waiting = new HashMap<>();
        if (!ids.isEmpty()) {
            orders.customerTotals(OrderRepository.SALE_STATUSES, ids).forEach(t -> totals.put((Long) t[0], t));
            RetentionService.usable(offers.findByUserIdInAndStatus(ids, OfferStatus.SENT))
                    .forEach(o -> waiting.putIfAbsent(o.getUserId(), o));
        }
        return PageResponse.of(result.map(r -> {
            ChurnPrediction cp = (ChurnPrediction) r[0];
            User u = (User) r[1];
            Object[] t = totals.get(u.getId());
            RetentionOffer offer = waiting.get(u.getId());
            return new ChurnRow(u.getId(), u.getName(), u.getEmail(), u.getCity(),
                    cp.getProbability().doubleValue(), cp.getRiskLevel().name(), cp.getTopFactors(),
                    t == null ? 0 : ((Number) t[1]).longValue(),
                    t == null ? Pricing.money(BigDecimal.ZERO) : Pricing.money((BigDecimal) t[2]),
                    t == null ? null : (Instant) t[3],
                    offer == null ? null : offer.getCode(), offer == null ? null : offer.getPercentOff());
        }));
    }

    /** The latest score of one customer (empty if they've never been scored, e.g. no orders yet). */
    public Optional<CustomerChurn> forCustomer(Long userId) {
        return predictions.findFirstByUserIdOrderByPredictedAtDesc(userId)
                .map(p -> new CustomerChurn(p.getProbability().doubleValue(), p.getRiskLevel().name(), p.getTopFactors(),
                        p.getModelVersion(), p.getPredictedAt()));
    }

    /** Risk levels from the latest run for some customers (the admin customer list). */
    public Map<Long, ChurnPrediction> latestFor(List<Long> userIds) {
        Optional<Instant> at = predictions.latestRun();
        if (at.isEmpty() || userIds.isEmpty()) return Map.of();
        return predictions.findByPredictedAtAndUserIdIn(at.get(), userIds).stream()
                .collect(Collectors.toMap(ChurnPrediction::getUserId, p -> p));
    }

    static RiskLevel parseLevel(String risk) {
        if (risk == null || risk.isBlank() || risk.equalsIgnoreCase("ALL")) return null;
        try {
            return RiskLevel.valueOf(risk.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "risk must be HIGH, MEDIUM, LOW or ALL");
        }
    }
}
