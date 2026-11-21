package com.dewlane.api.service.admin;

import com.dewlane.api.dto.common.PageResponse;
import com.dewlane.api.dto.order.OrderResponse;
import com.dewlane.api.dto.order.OrderSummary;
import com.dewlane.api.exception.ApiException;
import com.dewlane.api.model.entity.Order;
import com.dewlane.api.model.entity.OrderStatus;
import com.dewlane.api.model.entity.PaymentMethod;
import com.dewlane.api.model.entity.PaymentStatus;
import com.dewlane.api.repository.jpa.OrderRepository;
import com.dewlane.api.repository.jpa.PaymentRepository;
import com.dewlane.api.service.StockService;
import java.time.Instant;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/**
 * Orders for the admin, and moving them along: PAID → PROCESSING → SHIPPED → DELIVERED.
 * CANCELLED and REFUNDED put the stock back in MongoDB, but only AFTER MySQL has saved the change.
 */
@Service
@RequiredArgsConstructor
public class AdminOrderService {

    /** Which status may follow which. Anything else is refused. */
    private static final Map<OrderStatus, Set<OrderStatus>> NEXT = Map.of(
            OrderStatus.PENDING, EnumSet.of(OrderStatus.PAID, OrderStatus.CANCELLED),
            OrderStatus.PAID, EnumSet.of(OrderStatus.PROCESSING, OrderStatus.CANCELLED, OrderStatus.REFUNDED),
            OrderStatus.PROCESSING, EnumSet.of(OrderStatus.SHIPPED, OrderStatus.CANCELLED, OrderStatus.REFUNDED),
            OrderStatus.SHIPPED, EnumSet.of(OrderStatus.DELIVERED, OrderStatus.REFUNDED),
            OrderStatus.DELIVERED, EnumSet.of(OrderStatus.REFUNDED),
            OrderStatus.CANCELLED, EnumSet.noneOf(OrderStatus.class),
            OrderStatus.REFUNDED, EnumSet.noneOf(OrderStatus.class));

    private final OrderRepository orders;
    private final PaymentRepository payments;
    private final StockService stock;

    @Transactional(readOnly = true)
    public PageResponse<OrderSummary> list(OrderStatus status, String q, Integer page, Integer size) {
        int p = page == null || page < 0 ? 0 : page;
        int s = size == null || size < 1 ? 20 : Math.min(size, 100);
        String search = q == null || q.isBlank() ? null : q.trim();
        var result = orders.search(status, search, PageRequest.of(p, s, Sort.by(Sort.Order.desc("createdAt"))));
        return PageResponse.of(result.map(OrderSummary::from));
    }

    @Transactional(readOnly = true)
    public OrderResponse get(Long id) {
        Order o = orders.findWithItemsById(id).orElseThrow(() -> ApiException.notFound("Order not found"));
        return OrderResponse.from(o, payments.findFirstByOrderIdOrderByIdDesc(id).orElse(null));
    }

    @Transactional
    public OrderResponse updateStatus(Long id, OrderStatus to) {
        Order o = orders.findWithItemsById(id).orElseThrow(() -> ApiException.notFound("Order not found"));
        OrderStatus from = o.getStatus();
        if (from == to) return OrderResponse.from(o, payments.findFirstByOrderIdOrderByIdDesc(id).orElse(null));
        if (!NEXT.get(from).contains(to)) {
            throw ApiException.conflict("An order can't go from " + from + " to " + to);
        }
        o.setStatus(to);
        var payment = payments.findFirstByOrderIdOrderByIdDesc(id).orElse(null);
        if (payment != null) {
            if (to == OrderStatus.REFUNDED) payment.setStatus(PaymentStatus.REFUNDED);
            if (to == OrderStatus.CANCELLED) {
                // Money already taken goes back; money never collected (COD) simply never happens
                if (payment.getStatus() == PaymentStatus.SUCCEEDED) payment.setStatus(PaymentStatus.REFUNDED);
                else if (payment.getStatus() == PaymentStatus.PENDING) payment.setStatus(PaymentStatus.FAILED);
            }
            if (to == OrderStatus.DELIVERED && payment.getMethod() == PaymentMethod.CASH_ON_DELIVERY
                    && payment.getStatus() == PaymentStatus.PENDING) {
                payment.setStatus(PaymentStatus.SUCCEEDED); // the courier collected the cash
                payment.setPaidAt(Instant.now());
            }
            payments.save(payment);
        }
        orders.save(o);

        if (to == OrderStatus.CANCELLED || to == OrderStatus.REFUNDED) {
            List<StockService.StockLine> back = o.getItems().stream()
                    .map(i -> new StockService.StockLine(i.getProductId(), i.getSku(), i.getQuantity(), i.getProductName()))
                    .toList();
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    stock.release(back);
                }
            });
        }
        return OrderResponse.from(o, payment);
    }
}
