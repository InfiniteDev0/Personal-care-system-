package com.dewlane.api;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;

/** Starts the whole app and checks the "we're open" sign answers. */
@SpringBootTest(properties = {TestSettings.AI_OFF, TestSettings.NO_SCHEDULED_SCORING})
@AutoConfigureMockMvc
class HealthControllerTest {

	@Autowired
	private MockMvc mvc;

	@Test
	void healthSaysUp() throws Exception {
		mvc.perform(get("/api/health"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("UP"))
				.andExpect(jsonPath("$.service").value("dewlane-api"));
	}
}
