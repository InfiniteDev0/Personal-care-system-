package com.dewlane.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.dewlane.api.model.entity.OfferStatus;
import com.dewlane.api.repository.jpa.RetentionOfferRepository;
import com.dewlane.api.repository.jpa.UserDeviceRepository;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

/**
 * Phase 7 with the AI server SWITCHED OFF (TestSettings points it at a port where nobody listens).
 * The shop must keep working: best sellers instead of AI picks, same-type "similar" items,
 * a clear 503 for "Rescore now", and retention offers still work (they don't need the AI).
 *
 * Uses the local dewlane databases and removes every offer it creates.
 */
@SpringBootTest(properties = {TestSettings.AI_OFF, TestSettings.NO_SCHEDULED_SCORING})
@AutoConfigureMockMvc
class AiFlowTests {

    private static final String TEST_TAG = "test-mockmvc";
    private static final long WANJIRU = 2L;

    @Autowired MockMvc mvc;
    @Autowired RetentionOfferRepository offers;
    @Autowired UserDeviceRepository devices;

    @AfterEach
    void putEverythingBack() {
        offers.deleteAll(offers.findByUserIdOrderBySentAtDesc(WANJIRU));
        devices.deleteByDeviceId(TEST_TAG);
    }

    @Test
    @DisplayName("AI off: Recommended For You falls back to buyable best sellers (personal = false)")
    void recommendationsFallBack() throws Exception {
        String wanjiru = tokenFor("wanjiru@dewlane.local", "Wanjiru#Dew26");
        mvc.perform(get("/api/recommendations").param("k", "4").header("Authorization", "Bearer " + wanjiru))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.personal").value(false))
                .andExpect(jsonPath("$.items.length()").value(4))
                .andExpect(jsonPath("$.items[*].product.inStock").value(org.hamcrest.Matchers.everyItem(org.hamcrest.Matchers.is(true))));
        mvc.perform(get("/api/recommendations")).andExpect(status().isUnauthorized());     // personal: login needed
    }

    @Test
    @DisplayName("AI off: similar items still come back (same department rule), never the product itself")
    void similarFallsBack() throws Exception {
        String serum = "6760d1000000000000000103";
        String body = mvc.perform(get("/api/store/products/" + serum + "/similar").param("k", "4"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(4))
                .andReturn().getResponse().getContentAsString();
        assertThat(body).doesNotContain("\"id\":\"" + serum + "\"");
    }

    @Test
    @DisplayName("AI off: Rescore now answers 503 with a clear reason; Model Health still loads")
    void rescoreExplainsWhenAiIsOff() throws Exception {
        String admin = tokenFor("admin@dewlane.local", "DewAdmin#2026");
        mvc.perform(post("/api/admin/churn/run").header("Authorization", "Bearer " + admin))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.ok").value(false))
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("didn't answer")));
        mvc.perform(get("/api/admin/models").header("Authorization", "Bearer " + admin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.server.reachable").value(false))
                .andExpect(jsonPath("$.server.problem").isNotEmpty())
                .andExpect(jsonPath("$.offers.sent").isNumber());
    }

    @Test
    @DisplayName("Retention offer: admin sends one, the customer sees it, no second code, bad input is refused")
    void retentionOfferLoop() throws Exception {
        String admin = tokenFor("admin@dewlane.local", "DewAdmin#2026");
        String wanjiru = tokenFor("wanjiru@dewlane.local", "Wanjiru#Dew26");
        String send = "{\"userIds\":[2,2,1],\"percentOff\":15,\"validDays\":7}";

        String body = mvc.perform(post("/api/admin/offers").header("Authorization", "Bearer " + admin)
                        .contentType(MediaType.APPLICATION_JSON).content(send))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.sent").value(1))                                // Wanjiru once, not twice
                .andExpect(jsonPath("$.skipped[0].reason").value("Not a customer"))  // the admin (id 1)
                .andReturn().getResponse().getContentAsString();
        String code = JsonPath.read(body, "$.offers[0].code");
        assertThat(code).matches("CARE-[A-HJ-NP-Z2-9]{8}");

        mvc.perform(get("/api/user/offers").header("Authorization", "Bearer " + wanjiru))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].code").value(code))
                .andExpect(jsonPath("$[0].percentOff").value(15));

        mvc.perform(post("/api/admin/offers").header("Authorization", "Bearer " + admin)
                        .contentType(MediaType.APPLICATION_JSON).content(send))
                .andExpect(jsonPath("$.sent").value(0))
                .andExpect(jsonPath("$.skipped[0].reason").value("Already has " + code + " waiting"));

        mvc.perform(post("/api/admin/offers").header("Authorization", "Bearer " + admin)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"userIds\":[2],\"percentOff\":80,\"validDays\":7}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("5–50%")));

        mvc.perform(post("/api/admin/offers").header("Authorization", "Bearer " + wanjiru)       // customers can't send
                        .contentType(MediaType.APPLICATION_JSON).content(send))
                .andExpect(status().isForbidden());

        Long id = offers.findByCode(code).orElseThrow().getId();
        mvc.perform(post("/api/admin/offers/" + id + "/cancel").header("Authorization", "Bearer " + admin))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("CANCELLED"));
        assertThat(offers.findByCode(code).orElseThrow().getStatus()).isEqualTo(OfferStatus.CANCELLED);
        mvc.perform(get("/api/user/offers").header("Authorization", "Bearer " + wanjiru))
                .andExpect(jsonPath("$.length()").value(0));                                 // a cancelled code is gone
    }

    private String tokenFor(String email, String password) throws Exception {
        String body = mvc.perform(post("/api/auth/login").header("X-Device-Id", TEST_TAG).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return JsonPath.read(body, "$.token");
    }
}
