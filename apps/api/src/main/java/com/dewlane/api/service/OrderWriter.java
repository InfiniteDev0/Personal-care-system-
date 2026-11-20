package com.dewlane.api.service;

import com.dewlane.api.model.entity.CartItem;
import com.dewlane.api.model.entity.DeviceType;
import com.dewlane.api.model.entity.OfferStatus;
import com.dewlane.api.model.entity.Order;
import com.dewlane.api.model.entity.OrderItem;
import com.dewlane.api.model.entity.OrderStatus;
import com.dewlane.api.model.entity.Payment;
import com.dewlane.api.model.entity.PaymentMethod;
import com.dewlane.api.model.entity.PaymentStatus;
import com.dewlane.api.model.entity.RetentionOffer;
import com.dewlane.api.repository.jpa.CartItemRepository;
import com.dewlane.api.repository.jpa.OrderRepository;
import com.dewlane.api.repository.jpa.PaymentRepository;
import com.dewlane.api.repository.jpa.RetentionOfferRepository;
import java.math.BigDecimal;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.HexFormat;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Writes a checkout into the MySQL receipt book.
 *
 * @Transactional = ALL OR NOTHING. The order, its lines, the payment, the redeemed discount and
 * the emptied bag are saved together. If anything fails half-way, MySQL rolls everything back:
 * never an order without lines, or a bag emptied for an order that doesn't exist.
 *
 * It lives in its own class on purpose: Spring wraps the transaction around calls coming in from
 * OUTSIDE the bean (CheckoutService calling this), not around a class calling itself.
 */
@Service
@RequiredArgsConstructor
public class OrderWriter {

    private static final SecureRandom RANDOM = new SecureRandom();

    private final OrderRepository orders;
    private final PaymentRepository payments;
    private final CartItemRepository cart;
    private final RetentionOfferRepository offers;

    /** One priced line, worked out by CheckoutService from the bag and the catalogue. */
    public record Line(CartItem cartItem, String productName, String category, String subCategory, String variantLabel,
            BigDecimal unitPrice) {
    }

    public record Totals(BigDecimal subtotal, BigDecimal discount, BigDecimal shipping, BigDecimal total) {
    }

    public record Shipping(String name, String phone, String address, String city, String country) {
    }

    public record PaymentDetails(PaymentMethod method, String cardLast4, String mpesaPhone) {
    }

    public record Placed(Order order, Payment payment) {
    }

    @Transactional
    public Placed place(Long userId, List<Line> lines, Totals totals, RetentionOffer offer, Shipping ship,
            PaymentDetails pay, DeviceType device) {
        Order order = new Order();
        order.setUserId(userId);
        order.setOrderNumber("TMP-" + randomHex(8)); // real number below, once MySQL has given us the id
        order.setStatus(OrderStatus.PAID);
        order.setSubtotal(totals.subtotal());
        order.setDiscountAmount(totals.discount());
        order.setShippingFee(totals.shipping());
        order.setTotal(totals.total());
        order.setCurrency(Pricing.CURRENCY);
        order.setRetentionOfferId(offer == null ? null : offer.getId());
        order.setShippingName(ship.name());
        order.setShippingPhone(ship.phone());
        order.setShippingAddress(ship.address());
        order.setShippingCity(ship.city());
        order.setShippingCountry(ship.country());
        order.setDeviceType(device);
        orders.save(order); // INSERT now: AUTO_INCREMENT hands back the id
        order.setOrderNumber(String.format("DW-%d-%06d", LocalDate.now(ZoneOffset.UTC).getYear(), order.getId()));

        for (Line line : lines) {
            CartItem c = line.cartItem();
            OrderItem item = new OrderItem();
            item.setProductId(c.getProductId());
            item.setSku(c.getSku());
            item.setProductName(line.productName()); // the snapshot: copied, not linked
            item.setCategory(line.category());
            item.setSubCategory(line.subCategory());
            item.setVariantLabel(line.variantLabel());
            item.setUnitPrice(line.unitPrice());
            item.setQuantity(c.getQuantity());
            order.addItem(item);
        }

        Payment payment = new Payment();
        payment.setOrderId(order.getId());
        payment.setAmount(totals.total());
        payment.setCurrency(Pricing.CURRENCY);
        payment.setMethod(pay.method());
        boolean cod = pay.method() == PaymentMethod.CASH_ON_DELIVERY;
        payment.setStatus(cod ? PaymentStatus.PENDING : PaymentStatus.SUCCEEDED); // simulated: always approved
        payment.setReference(reference(pay.method()));
        payment.setCardLast4(pay.method() == PaymentMethod.CARD ? pay.cardLast4() : null);
        payment.setMpesaPhone(pay.method() == PaymentMethod.MPESA ? maskPhone(pay.mpesaPhone()) : null);
        payment.setPaidAt(cod ? null : Instant.now());
        payments.save(payment);

        if (offer != null) {
            offer.setStatus(OfferStatus.REDEEMED);
            offer.setRedeemedAt(Instant.now());
            offers.save(offer);
        }

        cart.deleteByUserId(userId);
        return new Placed(order, payment);
    }

    /** M-Pesa receipts look like "SIM7K2Q9XA4B"; cards get "SIM-CARD-..." (clearly simulated). */
    private static String reference(PaymentMethod method) {
        String rnd = randomHex(5).toUpperCase();
        return switch (method) {
            case MPESA -> "SIM" + rnd;
            case CARD -> "SIM-CARD-" + rnd;
            case CASH_ON_DELIVERY -> "SIM-COD-" + rnd;
        };
    }

    /** 0712345678 → 2547****5678 (we never keep the full number on the payment). */
    static String maskPhone(String phone) {
        if (phone == null) return null;
        String digits = phone.replaceAll("\\D", "");
        if (digits.startsWith("0")) digits = "254" + digits.substring(1);
        if (digits.length() < 8) return null;
        return digits.substring(0, 4) + "****" + digits.substring(digits.length() - 4);
    }

    private static String randomHex(int bytes) {
        byte[] b = new byte[bytes];
        RANDOM.nextBytes(b);
        return HexFormat.of().formatHex(b);
    }
}
