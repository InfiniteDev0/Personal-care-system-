package com.dewlane.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.dewlane.api.model.document.Product;
import com.dewlane.api.repository.mongo.ProductRepository;
import com.jayway.jsonpath.JsonPath;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;

/**
 * Product photos end to end: upload two, make the second the cover, remove one, and the shop serves the file.
 * Files go to target/test-photos; the product's photo list is put back afterwards.
 */
@SpringBootTest(properties = {TestSettings.AI_OFF, TestSettings.NO_SCHEDULED_SCORING, "app.photos.dir=target/test-photos"})
@AutoConfigureMockMvc
class ProductPhotoTests {

    private static final String CLEANSER = "6760d1000000000000000101";
    /** The smallest real PNG: a 1x1 pixel. */
    private static final byte[] PNG = java.util.Base64.getDecoder().decode(
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=");

    @Autowired MockMvc mvc;
    @Autowired ProductRepository products;

    private List<String> before;
    private String admin;

    @BeforeEach
    void remember() throws Exception {
        before = new ArrayList<>(products.findById(CLEANSER).orElseThrow().getImages());
        String body = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"admin@dewlane.local\",\"password\":\"DewAdmin#2026\"}"))
                .andReturn().getResponse().getContentAsString();
        admin = "Bearer " + JsonPath.read(body, "$.token");
    }

    @AfterEach
    void putBack() {
        Product p = products.findById(CLEANSER).orElseThrow();
        p.setImages(before);
        products.save(p);
    }

    @Test
    @DisplayName("upload, make cover, remove; the file is served to anyone at its /photos address")
    void photoLoop() throws Exception {
        String body = mvc.perform(multipart("/api/admin/products/" + CLEANSER + "/photos")
                        .file(new MockMultipartFile("files", "front.png", "image/png", PNG))
                        .file(new MockMultipartFile("files", "back.png", "image/png", PNG))
                        .header("Authorization", admin))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        List<String> images = JsonPath.read(body, "$.images");
        assertThat(images).hasSize(before.size() + 2).allMatch(u -> u.startsWith("/photos/products/" + CLEANSER));
        String second = images.get(images.size() - 1);

        mvc.perform(get(second)).andExpect(status().isOk());                  // no login needed to see a photo

        mvc.perform(put("/api/admin/products/" + CLEANSER + "/photos/cover").param("url", second).header("Authorization", admin))
                .andExpect(status().isOk()).andExpect(jsonPath("$.images[0]").value(second));

        mvc.perform(delete("/api/admin/products/" + CLEANSER + "/photos").param("url", second).header("Authorization", admin))
                .andExpect(status().isOk()).andExpect(jsonPath("$.images.length()").value(before.size() + 1));
        mvc.perform(get(second)).andExpect(status().isNotFound());             // the file is gone too
    }

    @Test
    @DisplayName("a file that isn't really a photo is refused, and customers can't upload")
    void onlyRealPhotosFromAdmins() throws Exception {
        mvc.perform(multipart("/api/admin/products/" + CLEANSER + "/photos")
                        .file(new MockMultipartFile("files", "photo.jpg", "image/jpeg", "not a picture".getBytes()))
                        .header("Authorization", admin))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("isn't a JPG, PNG or WebP")));
        mvc.perform(multipart("/api/admin/products/" + CLEANSER + "/photos")
                        .file(new MockMultipartFile("files", "front.png", "image/png", PNG)))
                .andExpect(status().isUnauthorized());
    }
}
