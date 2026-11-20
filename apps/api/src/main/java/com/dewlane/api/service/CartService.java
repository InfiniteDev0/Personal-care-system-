package com.dewlane.api.service;

import com.dewlane.api.dto.cart.AddToCartRequest;
import com.dewlane.api.dto.cart.CartResponse;
import com.dewlane.api.exception.ApiException;
import com.dewlane.api.model.document.EventType;
import com.dewlane.api.model.document.Product;
import com.dewlane.api.model.entity.CartItem;
import com.dewlane.api.repository.jpa.CartItemRepository;
import com.dewlane.api.repository.mongo.ProductRepository;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.StreamSupport;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

/**
 * The bag. Rows live in MySQL; prices and stock are read live from MongoDB every time,
 * so the bag never shows an old price. No cross-database foreign key exists, so we check
 * the product, size and stock here before saving.
 */
@Service
@RequiredArgsConstructor
public class CartService {

    public static final int MAX_PER_LINE = 20;

    private final CartItemRepository cart;
    private final ProductRepository products;
    private final CatalogService catalog;
    private final ClickstreamService clickstream;

    public CartResponse get(Long userId) {
        List<CartItem> rows = cart.findByUserIdOrderByCreatedAtAsc(userId);
        Map<String, Product> byId = StreamSupport
                .stream(products.findAllById(rows.stream().map(CartItem::getProductId).distinct().toList()).spliterator(), false)
                .collect(Collectors.toMap(Product::getId, Function.identity()));

        List<CartResponse.Line> lines = new ArrayList<>();
        BigDecimal subtotal = BigDecimal.ZERO;
        int count = 0;
        for (CartItem row : rows) {
            Product p = byId.get(row.getProductId());
            Product.Variant v = p == null ? null : p.variant(row.getSku());
            if (p == null || v == null) {
                lines.add(new CartResponse.Line(row.getId(), row.getProductId(), null, "No longer available", null, null,
                        row.getSku(), null, Pricing.money(BigDecimal.ZERO), row.getQuantity(), Pricing.money(BigDecimal.ZERO), 0, false));
                continue;
            }
            int stock = v.getStock() == null ? 0 : v.getStock();
            boolean available = "LIVE".equals(p.getStatus()) && stock >= row.getQuantity();
            BigDecimal unit = Pricing.unitPrice(p, v);
            BigDecimal lineTotal = Pricing.money(unit.multiply(BigDecimal.valueOf(row.getQuantity())));
            if (available) {
                subtotal = subtotal.add(lineTotal);
                count += row.getQuantity();
            }
            lines.add(new CartResponse.Line(row.getId(), p.getId(), p.getSlug(), p.getName(), p.getCategory(),
                    p.getImages().isEmpty() ? null : p.getImages().get(0), v.getSku(), v.getLabel(), unit, row.getQuantity(),
                    lineTotal, stock, available));
        }
        subtotal = Pricing.money(subtotal);
        BigDecimal shipping = Pricing.shippingFor(subtotal);
        BigDecimal toFree = subtotal.signum() == 0 ? Pricing.FREE_SHIPPING_FROM
                : Pricing.money(Pricing.FREE_SHIPPING_FROM.subtract(subtotal).max(BigDecimal.ZERO));
        return new CartResponse(lines, count, subtotal, shipping, Pricing.money(subtotal.add(shipping)),
                Pricing.FREE_SHIPPING_FROM, toFree, Pricing.CURRENCY);
    }

    public CartResponse add(Long userId, AddToCartRequest req, String sessionId, String userAgent) {
        Product p = catalog.requireBuyable(req.productId());
        Product.Variant v = p.variant(req.sku());
        if (v == null) {
            throw ApiException.badRequest("That size doesn't belong to " + p.getName());
        }
        CartItem row = cart.findByUserIdAndSku(userId, v.getSku()).orElseGet(() -> {
            CartItem c = new CartItem();
            c.setUserId(userId);
            c.setProductId(p.getId());
            c.setSku(v.getSku());
            c.setQuantity(0);
            return c;
        });
        int wanted = row.getQuantity() + req.quantityOrOne();
        checkQuantity(p, v, wanted);
        row.setQuantity(wanted);
        cart.save(row);
        clickstream.logServerEvent(userId, EventType.ADD_TO_CART, p.getId(), p.getCategory(), null, sessionId, userAgent);
        return get(userId);
    }

    public CartResponse updateQuantity(Long userId, Long itemId, int quantity) {
        CartItem row = cart.findByIdAndUserId(itemId, userId).orElseThrow(() -> ApiException.notFound("That item isn't in your bag"));
        Product p = catalog.requireBuyable(row.getProductId());
        Product.Variant v = p.variant(row.getSku());
        if (v == null) throw ApiException.conflict("That size is no longer available. Please remove it.");
        checkQuantity(p, v, quantity);
        row.setQuantity(quantity);
        cart.save(row);
        return get(userId);
    }

    public CartResponse remove(Long userId, Long itemId, String sessionId, String userAgent) {
        CartItem row = cart.findByIdAndUserId(itemId, userId).orElseThrow(() -> ApiException.notFound("That item isn't in your bag"));
        cart.delete(row);
        String category = products.findById(row.getProductId()).map(Product::getCategory).orElse(null);
        clickstream.logServerEvent(userId, EventType.REMOVE_FROM_CART, row.getProductId(), category, null, sessionId, userAgent);
        return get(userId);
    }

    public CartResponse clear(Long userId) {
        cart.deleteByUserId(userId);
        return get(userId);
    }

    private static void checkQuantity(Product p, Product.Variant v, int wanted) {
        if (wanted > MAX_PER_LINE) {
            throw ApiException.badRequest("You can add at most " + MAX_PER_LINE + " of one item");
        }
        int stock = v.getStock() == null ? 0 : v.getStock();
        if (wanted > stock) {
            throw ApiException.conflict(stock == 0 ? p.getName() + " (" + v.getLabel() + ") is sold out"
                    : "Only " + stock + " left of " + p.getName() + " (" + v.getLabel() + ")");
        }
    }
}
