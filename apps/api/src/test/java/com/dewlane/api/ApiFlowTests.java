package com.dewlane.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.dewlane.api.model.document.Product;
import com.dewlane.api.repository.jpa.CartItemRepository;
import com.dewlane.api.repository.jpa.OrderRepository;
import com.dewlane.api.repository.jpa.UserDeviceRepository;
import com.dewlane.api.repository.jpa.UserRepository;
import com.dewlane.api.repository.mongo.ProductRepository;
import com.dewlane.api.service.StockService;
import com.jayway.jsonpath.JsonPath;
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.RequestBuilder;

/**
 * End-to-end checks with MockMvc: a pretend browser that sends real requests through the whole kitchen
 * (security, controllers, services, MySQL and MongoDB) without starting a web server.
 *
 * Uses the local dewlane databases with their seed data and puts back everything it changes.
 * Run: pnpm test:api   (MySQL and MongoDB must be running)
 */
@SpringBootTest(properties = {TestSettings.AI_OFF, TestSettings.NO_SCHEDULED_SCORING})
@AutoConfigureMockMvc
class ApiFlowTests {

    /** Marks this test's device rows and clicks so cleanup removes exactly those. */
    private static final String TEST_TAG = "test-mockmvc";
    private static final String SERUM_ID = "6760d1000000000000000103"; // Niacinamide 10% Clarity Serum
    private static final String SERUM_SKU = "DW-SKN-103-30ML";           // 30 ml, KES 1,900
    private static final String TEST_EMAIL = "test-signup@example.test";

    @Autowired MockMvc mvc;
    @Autowired ProductRepository products;
    @Autowired OrderRepository orders;
    @Autowired CartItemRepository cart;
    @Autowired UserDeviceRepository devices;
    @Autowired UserRepository users;
    @Autowired StockService stock;
    @Autowired MongoTemplate mongo;

    private Long createdOrderId;
    private boolean stockTaken;

    @AfterEach
    void putEverythingBack() {
        if (createdOrderId != null) orders.deleteById(createdOrderId); // its lines and payment go with it
        if (stockTaken) stock.release(List.of(new StockService.StockLine(SERUM_ID, SERUM_SKU, 1, "test")));
        cart.findByUserIdAndSku(2L, SERUM_SKU).ifPresent(cart::delete);
        devices.deleteByDeviceId(TEST_TAG);
        users.findByEmail(TEST_EMAIL).ifPresent(users::delete);
        mongo.remove(Query.query(Criteria.where("sessionId").is(TEST_TAG)), "clickstream_events");
    }

    @Test
    @DisplayName("Login works: the seeded admin gets a token and the ADMIN role, never the password hash")
    void loginWorks() throws Exception {
        mvc.perform(login("admin@dewlane.local", "DewAdmin#2026"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.tokenType").value("Bearer"))
                .andExpect(jsonPath("$.user.role").value("ADMIN"))
                .andExpect(jsonPath("$.user.passwordHash").doesNotExist());
    }

    @Test
    @DisplayName("A wrong password fails with 401 and the standard error shape")
    void wrongPasswordFails() throws Exception {
        mvc.perform(login("wanjiru@dewlane.local", "not-her-password1"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error").value("Unauthorized"))
                .andExpect(jsonPath("$.message").value("Invalid email or password"))
                .andExpect(jsonPath("$.status").value(401));
    }

    @Test
    @DisplayName("RBAC: a guest gets 401 and a customer 403 on admin routes; the admin gets in")
    void customerBlockedFromAdmin() throws Exception {
        String wanjiru = tokenFor("wanjiru@dewlane.local", "Wanjiru#Dew26");
        String admin = tokenFor("admin@dewlane.local", "DewAdmin#2026");

        mvc.perform(get("/api/admin/dashboard/stats")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/admin/dashboard/stats").header("Authorization", "Bearer " + wanjiru))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403));
        mvc.perform(get("/api/admin/dashboard/stats").header("Authorization", "Bearer " + admin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.currency").value("KES"))
                .andExpect(jsonPath("$.totalSales").exists());
    }

    @Test
    @DisplayName("Browsing filters by skin type and concern; every result matches both")
    void browseBySkinTypeAndConcern() throws Exception {
        String body = mvc.perform(get("/api/store/products").param("category", "skincare").param("skinType", "oily").param("concern", "acne"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        List<List<String>> skin = JsonPath.read(body, "$.items[*].skinTypes");
        List<List<String>> concerns = JsonPath.read(body, "$.items[*].concerns");
        assertThat(skin).isNotEmpty().allSatisfy(s -> assertThat(s).contains("oily"));
        assertThat(concerns).allSatisfy(c -> assertThat(c).contains("acne"));
    }

    @Test
    @DisplayName("M-Pesa checkout lowers stock, saves a DW- order with a masked phone, empties the bag; cancelling returns the stock")
    void checkoutThenCancel() throws Exception {
        String wanjiru = tokenFor("wanjiru@dewlane.local", "Wanjiru#Dew26");
        String admin = tokenFor("admin@dewlane.local", "DewAdmin#2026");
        int before = serumStock();

        mvc.perform(post("/api/cart/items").header("Authorization", "Bearer " + wanjiru).header("X-Session-Id", TEST_TAG)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"productId\":\"" + SERUM_ID + "\",\"sku\":\"" + SERUM_SKU + "\",\"quantity\":1}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.itemCount").value(1))
                .andExpect(jsonPath("$.subtotal").value(1900.00))
                .andExpect(jsonPath("$.shippingFee").value(250.00)); // under KES 3,000: delivery is charged

        String receipt = mvc.perform(post("/api/orders/checkout").header("Authorization", "Bearer " + wanjiru)
                        .header("X-Session-Id", TEST_TAG).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"shippingName":"Wanjiru Kamau","shippingPhone":"0712345678","shippingAddress":"Ngong Road, Apt 4",
                                 "shippingCity":"Nairobi","paymentMethod":"MPESA","mpesaPhone":"0712345678"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("PAID"))
                .andExpect(jsonPath("$.orderNumber").value(org.hamcrest.Matchers.startsWith("DW-")))
                .andExpect(jsonPath("$.total").value(2150.00))
                .andExpect(jsonPath("$.currency").value("KES"))
                .andExpect(jsonPath("$.payment.method").value("MPESA"))
                .andExpect(jsonPath("$.payment.status").value("SUCCEEDED"))
                .andExpect(jsonPath("$.payment.mpesaPhone").value("2547****5678"))
                .andExpect(jsonPath("$.items[0].variantLabel").value("30 ml"))
                .andReturn().getResponse().getContentAsString();
        createdOrderId = ((Number) JsonPath.read(receipt, "$.id")).longValue();
        stockTaken = true;

        assertThat(serumStock()).as("stock after checkout").isEqualTo(before - 1);
        assertThat(cart.findByUserIdAndSku(2L, SERUM_SKU)).as("bag after checkout").isEmpty();

        // The customer sees it in their history; the admin cancels it and the stock comes back
        mvc.perform(get("/api/orders").header("Authorization", "Bearer " + wanjiru))
                .andExpect(jsonPath("$[0].id").value(createdOrderId));
        mvc.perform(patch("/api/admin/orders/" + createdOrderId + "/status").header("Authorization", "Bearer " + admin)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"CANCELLED\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CANCELLED"))
                .andExpect(jsonPath("$.payment.status").value("REFUNDED"));
        stockTaken = false;
        assertThat(serumStock()).as("stock after cancelling").isEqualTo(before);

        // A cancelled order can't be shipped
        mvc.perform(patch("/api/admin/orders/" + createdOrderId + "/status").header("Authorization", "Bearer " + admin)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"SHIPPED\"}"))
                .andExpect(status().isConflict());
    }

    @Test
    @DisplayName("You can't put more in the bag than is in stock (409)")
    void cannotExceedStock() throws Exception {
        String wanjiru = tokenFor("wanjiru@dewlane.local", "Wanjiru#Dew26");
        int stockNow = serumStock();
        if (stockNow >= 20) {
            // the per-line limit is 20, so ask for 20 when there are more: that must work
            mvc.perform(post("/api/cart/items").header("Authorization", "Bearer " + wanjiru).header("X-Session-Id", TEST_TAG)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"productId\":\"" + SERUM_ID + "\",\"sku\":\"" + SERUM_SKU + "\",\"quantity\":20}"))
                    .andExpect(status().isOk());
            mvc.perform(post("/api/cart/items").header("Authorization", "Bearer " + wanjiru).header("X-Session-Id", TEST_TAG)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"productId\":\"" + SERUM_ID + "\",\"sku\":\"" + SERUM_SKU + "\",\"quantity\":1}"))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.message").value("You can add at most 20 of one item"));
        }
        // The 100 ml fragrance has 10 in stock
        mvc.perform(post("/api/cart/items").header("Authorization", "Bearer " + wanjiru).header("X-Session-Id", TEST_TAG)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"productId\":\"6760d1000000000000000401\",\"sku\":\"DW-FRG-401-100ML\",\"quantity\":11}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.startsWith("Only ")));
    }

    @Test
    @DisplayName("Sign-up rejects a weak password, then creates a CUSTOMER with a beauty profile")
    void registerRules() throws Exception {
        mvc.perform(post("/api/auth/register").header("X-Device-Id", TEST_TAG).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Test Person\",\"email\":\"" + TEST_EMAIL + "\",\"password\":\"short\"}"))
                .andExpect(status().isBadRequest());

        String body = mvc.perform(post("/api/auth/register").header("X-Device-Id", TEST_TAG).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Test Person","email":"%s","password":"Sunny#Day42",
                                 "skinType":"OILY","hairType":"COILY","concerns":["acne"],"preferredCategories":["skincare"]}
                                """.formatted(TEST_EMAIL)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.user.role").value("CUSTOMER"))
                .andReturn().getResponse().getContentAsString();
        String token = JsonPath.read(body, "$.token");

        mvc.perform(get("/api/user/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.skinType").value("OILY"))
                .andExpect(jsonPath("$.devicesRegistered").value(1))
                .andExpect(jsonPath("$.country").value("Kenya"));

        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Again\",\"email\":\"" + TEST_EMAIL + "\",\"password\":\"Sunny#Day42\"}"))
                .andExpect(status().isConflict());
    }

    // --- helpers -------------------------------------------------------------------

    private RequestBuilder login(String email, String password) {
        return post("/api/auth/login").header("X-Device-Id", TEST_TAG).contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}");
    }

    private String tokenFor(String email, String password) throws Exception {
        String body = mvc.perform(login(email, password)).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return JsonPath.read(body, "$.token");
    }

    private int serumStock() {
        Product p = products.findById(SERUM_ID).orElseThrow();
        return p.variant(SERUM_SKU).getStock();
    }
}
