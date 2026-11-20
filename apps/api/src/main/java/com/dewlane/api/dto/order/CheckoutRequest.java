package com.dewlane.api.dto.order;

import com.dewlane.api.model.entity.PaymentMethod;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Simulated checkout. MPESA needs mpesaPhone (e.g. 0712345678 or 254712345678), CARD needs cardLast4.
 * Nothing is really charged.
 */
public record CheckoutRequest(
        @NotBlank @Size(max = 120) String shippingName,
        @NotBlank @Pattern(regexp = "^\\+?[0-9 ]{9,15}$", message = "must be a phone number") String shippingPhone,
        @NotBlank @Size(max = 255) String shippingAddress,
        @NotBlank @Size(max = 80) String shippingCity,
        @Size(max = 60) String shippingCountry,
        @NotNull PaymentMethod paymentMethod,
        @Pattern(regexp = "^[0-9]{4}$", message = "must be 4 digits") String cardLast4,
        @Pattern(regexp = "^(\\+?254|0)7[0-9]{8}$|^(\\+?254|0)1[0-9]{8}$", message = "must be a Kenyan mobile number") String mpesaPhone,
        @Size(max = 32) String discountCode) {
}
