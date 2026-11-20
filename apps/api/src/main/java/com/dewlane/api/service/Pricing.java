package com.dewlane.api.service;

import com.dewlane.api.model.document.Product;
import java.math.BigDecimal;
import java.math.RoundingMode;

/**
 * The price rules in one place, so the bag, checkout and product cards always agree.
 * Money is BigDecimal (exact): 0.1 + 0.2 is 0.3, not 0.30000000000000004 like a double.
 * All prices are in Kenyan shillings (KES).
 */
public final class Pricing {

    public static final String CURRENCY = "KES";
    /** Orders from this subtotal ship free ("Free delivery on orders over KES 3,000"). */
    public static final BigDecimal FREE_SHIPPING_FROM = new BigDecimal("3000.00");
    public static final BigDecimal SHIPPING_FEE = new BigDecimal("250.00");

    private Pricing() {
    }

    /** One piece's price in this size, after any product discount. */
    public static BigDecimal unitPrice(Product product, Product.Variant variant) {
        BigDecimal price = variant != null && variant.getPrice() != null ? variant.getPrice() : product.getBasePrice();
        return discounted(price, product.getDiscountPercent());
    }

    public static BigDecimal discounted(BigDecimal price, Integer discountPercent) {
        if (price == null) return null;
        int discount = discountPercent == null ? 0 : discountPercent;
        if (discount > 0) {
            price = price.multiply(BigDecimal.valueOf(100 - discount)).divide(BigDecimal.valueOf(100));
        }
        return money(price);
    }

    public static BigDecimal shippingFor(BigDecimal subtotal) {
        if (subtotal.signum() == 0 || subtotal.compareTo(FREE_SHIPPING_FROM) >= 0) {
            return money(BigDecimal.ZERO);
        }
        return SHIPPING_FEE;
    }

    public static BigDecimal money(BigDecimal value) {
        return value.setScale(2, RoundingMode.HALF_UP);
    }
}
