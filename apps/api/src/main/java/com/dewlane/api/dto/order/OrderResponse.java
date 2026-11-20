package com.dewlane.api.dto.order;

import com.dewlane.api.model.entity.Order;
import com.dewlane.api.model.entity.OrderStatus;
import com.dewlane.api.model.entity.Payment;
import com.dewlane.api.model.entity.PaymentMethod;
import com.dewlane.api.model.entity.PaymentStatus;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

/** One receipt with its lines and payment. */
public record OrderResponse(
        Long id, String orderNumber, Long userId, OrderStatus status, BigDecimal subtotal, BigDecimal discountAmount,
        BigDecimal shippingFee, BigDecimal total, String currency, String shippingName, String shippingPhone,
        String shippingAddress, String shippingCity, String shippingCountry, Instant createdAt, Instant updatedAt,
        List<Item> items, PaymentInfo payment) {

    public record Item(String productId, String sku, String productName, String category, String variantLabel,
            BigDecimal unitPrice, int quantity, BigDecimal lineTotal) {
    }

    public record PaymentInfo(PaymentMethod method, PaymentStatus status, String reference, String cardLast4,
            String mpesaPhone, Instant paidAt) {
    }

    public static OrderResponse from(Order o, Payment p) {
        List<Item> items = o.getItems().stream()
                .map(i -> new Item(i.getProductId(), i.getSku(), i.getProductName(), i.getCategory(), i.getVariantLabel(),
                        i.getUnitPrice(), i.getQuantity(),
                        i.getLineTotal() != null ? i.getLineTotal() : i.getUnitPrice().multiply(BigDecimal.valueOf(i.getQuantity()))))
                .toList();
        PaymentInfo pay = p == null ? null
                : new PaymentInfo(p.getMethod(), p.getStatus(), p.getReference(), p.getCardLast4(), p.getMpesaPhone(), p.getPaidAt());
        return new OrderResponse(o.getId(), o.getOrderNumber(), o.getUserId(), o.getStatus(), o.getSubtotal(),
                o.getDiscountAmount(), o.getShippingFee(), o.getTotal(), o.getCurrency(), o.getShippingName(),
                o.getShippingPhone(), o.getShippingAddress(), o.getShippingCity(), o.getShippingCountry(),
                o.getCreatedAt(), o.getUpdatedAt(), items, pay);
    }
}
