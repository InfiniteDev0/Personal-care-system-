package com.dewlane.api.service.admin;

import com.dewlane.api.dto.admin.AutoWinbackSettings;
import com.dewlane.api.dto.admin.OfferRow;
import com.dewlane.api.dto.admin.OfferStats;
import com.dewlane.api.dto.admin.SendOffersRequest;
import com.dewlane.api.dto.admin.SendOffersResult;
import com.dewlane.api.dto.common.PageResponse;
import com.dewlane.api.dto.user.MyOffer;
import com.dewlane.api.exception.ApiException;
import com.dewlane.api.model.entity.AutoWinback;
import com.dewlane.api.model.entity.ChurnPrediction;
import com.dewlane.api.model.entity.OfferStatus;
import com.dewlane.api.model.entity.RetentionOffer;
import com.dewlane.api.model.entity.RiskLevel;
import com.dewlane.api.model.entity.Role;
import com.dewlane.api.model.entity.User;
import com.dewlane.api.repository.jpa.AutoWinbackRepository;
import com.dewlane.api.repository.jpa.ChurnPredictionRepository;
import com.dewlane.api.repository.jpa.OrderRepository;
import com.dewlane.api.repository.jpa.RetentionOfferRepository;
import com.dewlane.api.repository.jpa.UserRepository;
import com.dewlane.api.service.Pricing;
import java.math.BigDecimal;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collection;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Retention discounts: the admin sends a CARE-XXXXXXXX code to customers at risk of leaving.
 * The customer sees it in the shop; checkout (CheckoutService) takes it off the subtotal and marks it REDEEMED.
 *
 * Rules: one waiting code per customer (no stacking), 5–50% off, valid 1–60 days, active customers only.
 *
 * Auto win-back: when switched on, every scoring run also sends a code to the customers who have
 * just become HIGH risk (high in this run, not in the one before). Someone who stays high isn't sent
 * a code again run after run; the admin decides about them. Those codes have no sender.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class RetentionService {

    /** No 0/O or 1/I/L: a code read out over the phone can't be misheard. */
    private static final String CODE_LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
    private static final SecureRandom RANDOM = new SecureRandom();

    private final RetentionOfferRepository offers;
    private final UserRepository users;
    private final ChurnPredictionRepository predictions;
    private final OrderRepository orders;
    private final AutoWinbackRepository autoSettings;

    // ---- sending --------------------------------------------------------------------------------

    @Transactional
    public SendOffersResult send(Long adminId, SendOffersRequest req) {
        List<Long> ids = new ArrayList<>(new LinkedHashSet<>(req.userIds()));    // the same customer twice = once
        Map<Long, User> byId = users.findAllById(ids).stream().collect(Collectors.toMap(User::getId, Function.identity()));
        Map<Long, RetentionOffer> waiting = new HashMap<>();
        usable(offers.findByUserIdInAndStatus(ids, OfferStatus.SENT)).forEach(o -> waiting.putIfAbsent(o.getUserId(), o));
        var latestRun = predictions.latestRun();
        Map<Long, ChurnPrediction> scores = latestRun.isEmpty() ? Map.of()
                : predictions.findByPredictedAtAndUserIdIn(latestRun.get(), ids).stream()
                        .collect(Collectors.toMap(ChurnPrediction::getUserId, Function.identity()));

        String message = req.message() == null || req.message().isBlank()
                ? "We miss you! Here's %d%% off your next order.".formatted(req.percentOff())
                : req.message().trim();
        Instant expires = Instant.now().plus(req.validDays(), ChronoUnit.DAYS);

        List<SendOffersResult.Sent> sent = new ArrayList<>();
        List<SendOffersResult.Skipped> skipped = new ArrayList<>();
        for (Long id : ids) {
            User u = byId.get(id);
            if (u == null || u.getRole() != Role.CUSTOMER) {
                skipped.add(new SendOffersResult.Skipped(id, "Not a customer"));
                continue;
            }
            if (!u.isActive()) {
                skipped.add(new SendOffersResult.Skipped(id, "Account is switched off"));
                continue;
            }
            RetentionOffer already = waiting.get(id);
            if (already != null) {
                skipped.add(new SendOffersResult.Skipped(id, "Already has " + already.getCode() + " waiting"));
                continue;
            }
            RetentionOffer o = new RetentionOffer();
            o.setUserId(id);
            o.setSentBy(adminId);
            o.setCode(newCode());
            o.setPercentOff(req.percentOff());
            o.setMessage(message);
            o.setExpiresAt(expires);
            ChurnPrediction score = scores.get(id);
            o.setChurnPredictionId(score == null ? null : score.getId());
            offers.save(o);
            sent.add(new SendOffersResult.Sent(id, u.getName(), o.getCode()));
        }
        log.info("{} sent {} retention offers ({}% off, {} days), skipped {}", adminId == null ? "Auto win-back" : "Admin " + adminId, sent.size(),
                req.percentOff(), req.validDays(), skipped.size());
        return new SendOffersResult(sent.size(), sent, skipped);
    }

    // ---- auto win-back ---------------------------------------------------------------------------

    private AutoWinback settings() {
        return autoSettings.findById(1).orElseGet(AutoWinback::new);
    }

    @Transactional(readOnly = true)
    public AutoWinbackSettings autoWinback() {
        AutoWinback s = settings();
        return new AutoWinbackSettings(s.isEnabled(), s.getPercentOff(), s.getValidDays(), s.getUpdatedAt());
    }

    @Transactional
    public AutoWinbackSettings saveAutoWinback(Long adminId, AutoWinbackSettings form) {
        AutoWinback s = settings();
        s.setEnabled(form.enabled());
        s.setPercentOff(form.percentOff());
        s.setValidDays(form.validDays());
        s.setUpdatedBy(adminId);
        autoSettings.saveAndFlush(s);
        log.info("Admin {} switched auto win-back {} ({}% off, {} days)", adminId, form.enabled() ? "on" : "off",
                form.percentOff(), form.validDays());
        return autoWinback();
    }

    /** After a scoring run: codes for the customers who just became high risk. Returns how many were sent. */
    @Transactional
    public int autoWinback(Instant run) {
        AutoWinback s = settings();
        if (!s.isEnabled()) return 0;
        Set<Long> before = predictions.runBefore(run)
                .map(prev -> Set.copyOf(predictions.userIdsAt(prev, RiskLevel.HIGH))).orElse(Set.of());
        List<Long> newlyHigh = predictions.userIdsAt(run, RiskLevel.HIGH).stream().filter(id -> !before.contains(id)).toList();
        if (newlyHigh.isEmpty()) return 0;
        String note = "Haven't seen you in a while. Here's %d%% off your next order.".formatted(s.getPercentOff());
        SendOffersResult r = send(null, new SendOffersRequest(newlyHigh, s.getPercentOff(), s.getValidDays(), note));
        log.info("Auto win-back: {} customers newly high risk, {} codes sent", newlyHigh.size(), r.sent());
        return r.sent();
    }

    private String newCode() {
        for (int attempt = 0; attempt < 10; attempt++) {
            StringBuilder code = new StringBuilder("CARE-");
            for (int i = 0; i < 8; i++) code.append(CODE_LETTERS.charAt(RANDOM.nextInt(CODE_LETTERS.length())));
            if (!offers.existsByCode(code.toString())) return code.toString();
        }
        throw new IllegalStateException("Could not make a unique discount code");   // ~850 billion codes: never in practice
    }

    @Transactional
    public OfferRow cancel(Long id) {
        RetentionOffer o = offers.findById(id).orElseThrow(() -> ApiException.notFound("Offer not found"));
        if (o.getStatus() != OfferStatus.SENT) {
            throw ApiException.conflict("Only a waiting offer can be cancelled (this one is " + o.getStatus() + ")");
        }
        o.setStatus(OfferStatus.CANCELLED);
        return row(offers.save(o), users.findById(o.getUserId()).orElse(null));
    }

    /** Codes past their end date become EXPIRED (every hour, at minute 5). */
    @Scheduled(cron = "0 5 * * * *")
    public void expireOld() {
        int n = offers.expire(OfferStatus.SENT, OfferStatus.EXPIRED, Instant.now());
        if (n > 0) log.info("Expired {} retention offers", n);
    }

    // ---- reading (admin) ------------------------------------------------------------------------

    @Transactional(readOnly = true)
    public PageResponse<OfferRow> list(String status, Integer page, Integer size) {
        int p = page == null || page < 0 ? 0 : page;
        int s = size == null || size < 1 ? 20 : Math.min(size, 100);
        var pageable = PageRequest.of(p, s, Sort.by(Sort.Order.desc("sentAt"), Sort.Order.desc("id")));
        var result = status == null || status.isBlank() || status.equalsIgnoreCase("ALL") ? offers.findAll(pageable)
                : offers.findByStatus(parseStatus(status), pageable);
        Map<Long, User> people = users.findAllById(result.getContent().stream().map(RetentionOffer::getUserId).distinct().toList())
                .stream().collect(Collectors.toMap(User::getId, Function.identity()));
        return PageResponse.of(result.map(o -> row(o, people.get(o.getUserId()))));
    }

    @Transactional(readOnly = true)
    public List<OfferRow> forCustomer(Long userId) {
        User u = users.findById(userId).orElse(null);
        return offers.findByUserIdOrderBySentAtDesc(userId).stream().map(o -> row(o, u)).toList();
    }

    @Transactional(readOnly = true)
    public OfferStats stats() {
        Map<OfferStatus, Long> n = new EnumMap<>(OfferStatus.class);
        offers.countByStatus().forEach(r -> n.put((OfferStatus) r[0], ((Number) r[1]).longValue()));
        long waiting = n.getOrDefault(OfferStatus.SENT, 0L), redeemed = n.getOrDefault(OfferStatus.REDEEMED, 0L),
                expired = n.getOrDefault(OfferStatus.EXPIRED, 0L), cancelled = n.getOrDefault(OfferStatus.CANCELLED, 0L);
        long decided = redeemed + expired;
        Object[] sales = orders.salesWithOffer(OrderRepository.SALE_STATUSES).get(0);
        return new OfferStats(waiting + redeemed + expired + cancelled, waiting, redeemed, expired, cancelled,
                decided == 0 ? null : redeemed / (double) decided,
                ((Number) sales[0]).longValue(), Pricing.money(new BigDecimal(sales[1].toString())));
    }

    // ---- the customer's side --------------------------------------------------------------------

    @Transactional(readOnly = true)
    public List<MyOffer> mine(Long userId) {
        return usable(offers.findByUserIdAndStatusOrderBySentAtDesc(userId, OfferStatus.SENT)).stream()
                .map(o -> new MyOffer(o.getId(), o.getCode(), o.getPercentOff(), o.getMessage(), o.getExpiresAt(), o.getSeenAt() != null))
                .toList();
    }

    /** The customer closed the banner: don't show it again (the code still works at checkout). */
    @Transactional
    public void markSeen(Long userId, Long offerId) {
        RetentionOffer o = offers.findByIdAndUserId(offerId, userId).orElseThrow(() -> ApiException.notFound("Offer not found"));
        if (o.getSeenAt() == null) {
            o.setSeenAt(Instant.now());
            offers.save(o);
        }
    }

    // ---- helpers --------------------------------------------------------------------------------

    /** SENT offers that haven't run out yet (the hourly job may not have caught up). */
    static List<RetentionOffer> usable(Collection<RetentionOffer> list) {
        Instant now = Instant.now();
        return list.stream().filter(o -> o.getStatus() == OfferStatus.SENT
                && (o.getExpiresAt() == null || o.getExpiresAt().isAfter(now))).toList();
    }

    private static OfferRow row(RetentionOffer o, User u) {
        boolean ranOut = o.getStatus() == OfferStatus.SENT && o.getExpiresAt() != null && o.getExpiresAt().isBefore(Instant.now());
        return new OfferRow(o.getId(), o.getCode(), o.getUserId(), u == null ? null : u.getName(), u == null ? null : u.getEmail(),
                o.getPercentOff(), ranOut ? OfferStatus.EXPIRED.name() : o.getStatus().name(), o.getMessage(),
                o.getSentAt(), o.getExpiresAt(), o.getRedeemedAt(), o.getSentBy() == null);
    }

    private static OfferStatus parseStatus(String s) {
        try {
            return OfferStatus.valueOf(s.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            throw ApiException.badRequest("status must be SENT, REDEEMED, EXPIRED, CANCELLED or ALL");
        }
    }
}
